import { useCallback, useEffect, useRef, useState } from 'react'
import { rig, CHANNELS, type Genre } from '@/lib/audio'
import { rig as pedals, profile } from '@/lib/content'
import s from '@/styles/stage.module.css'

const INK = '#26163F'
const PICK = '#FF4F9A'
const TUBE = '#FFB23E'
const LAGOON = '#45B8D6'
const KEYS = ['A', 'S', 'D', 'J', 'K', 'L']
const KEYMAP: Record<string, number> = { a: 0, s: 1, d: 2, j: 3, k: 4, l: 5, '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5 }
const BARS = 12
const LEAD = 1.7
const TOP = 34
const WINDOWS = [
  { name: 'Perfect', t: 0.05, pts: 300, w: 1, color: TUBE },
  { name: 'Great', t: 0.09, pts: 150, w: 0.7, color: PICK },
  { name: 'Good', t: 0.12, pts: 60, w: 0.4, color: LAGOON },
]

const RHYTHM: Record<Genre, number[][]> = {
  rock: [
    [0, 4, 8, 12],
    [0, 2, 4, 8, 10, 12],
    [0, 2, 4, 6, 8, 10, 12, 14],
    [0, 2, 3, 4, 6, 8, 10, 11, 12, 14],
  ],
  jazz: [
    [0, 4, 8, 12],
    [0, 6, 8, 12],
    [0, 4, 6, 8, 12, 14],
    [0, 2, 4, 6, 8, 10, 12, 14],
  ],
  funk: [
    [0, 6, 10],
    [0, 3, 6, 10, 12],
    [0, 2, 3, 6, 8, 10, 11, 14],
    [0, 2, 3, 5, 6, 8, 10, 11, 13, 14],
  ],
}

type Note = { k: number; t: number; lane: number; skill: string; done: boolean; hit: boolean; w: number }
type Fx = { kind: 'ring' | 'text'; lane: number; t0: number; text?: string; color: string }
type Phase = 'idle' | 'play' | 'done'
type Result = { score: number; acc: number; combo: number; grade: string; best: number; skills: string[]; total: number }

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeChart(genre: Genre): Note[] {
  const rand = rng(genre.length * 7919 + (Date.now() % 997))
  const notes: Note[] = []
  let lane = 3
  let n = 0
  for (let bar = 0; bar < BARS; bar++) {
    const level = bar < 3 ? 0 : bar < 6 ? 1 : bar < 9 ? 2 : 3
    for (const step of RHYTHM[genre][level]) {
      const moves = [-2, -1, -1, 0, 1, 1, 2]
      lane = Math.min(5, Math.max(0, lane + moves[Math.floor(rand() * moves.length)]))
      notes.push({ k: 16 + bar * 16 + step, t: 0, lane, skill: pedals[n++ % pedals.length].name, done: false, hit: false, w: 0 })
    }
  }
  return notes
}

const gradeOf = (acc: number) => (acc >= 0.92 ? 'S' : acc >= 0.8 ? 'A' : acc >= 0.65 ? 'B' : acc >= 0.45 ? 'C' : 'D')

export default function RiffRun({ genre, onPlugged }: { genre: Genre; onPlugged: () => void }) {
  const cvs = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [result, setResult] = useState<Result | null>(null)
  const [note, setNote] = useState('')
  const g = useRef({
    notes: [] as Note[],
    fx: [] as Fx[],
    lanesHot: new Array(6).fill(-10) as number[],
    score: 0,
    combo: 0,
    maxCombo: 0,
    end: 0,
    phase: 'idle' as Phase,
    w: 0,
    h: 0,
    dpr: 1,
    raf: 0,
    genre,
  })

  const finish = useCallback((aborted?: string) => {
    const st = g.current
    rig.stopJam()
    st.phase = aborted ? 'idle' : 'done'
    setPhase(st.phase)
    if (aborted) {
      setNote(aborted)
      return
    }
    const total = st.notes.length
    const acc = st.notes.reduce((a, n) => a + n.w, 0) / total
    const key = `riffrun:best:${st.genre}`
    let best = 0
    try {
      best = Number(localStorage.getItem(key) || 0)
      if (st.score > best) localStorage.setItem(key, String(st.score))
    } catch {}
    const skills = Array.from(new Set(st.notes.filter((n) => n.hit).map((n) => n.skill)))
    setResult({
      score: st.score,
      acc,
      combo: st.maxCombo,
      grade: gradeOf(acc),
      best: Math.max(best, st.score),
      skills,
      total: new Set(pedals.map((p) => p.name)).size,
    })
  }, [])

  // Drawing and game loop
  useEffect(() => {
    const canvas = cvs.current!
    const ctx = canvas.getContext('2d')!
    const st = g.current
    const hitX = () => Math.min(96, st.w * 0.2)
    const laneY = (i: number) => TOP + (i + 0.5) * ((st.h - TOP) / 6)

    const draw = () => {
      const { w, h } = st
      const now = rig.now()
      ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const hx = hitX()
      const speed = (w - hx) / LEAD
      const lh = (h - TOP) / 6
      // lanes
      for (let i = 0; i < 6; i++) {
        const y = laneY(i)
        const hot = now - st.lanesHot[i]
        if (hot < 0.18) {
          ctx.fillStyle = `rgba(255,79,154,${0.22 * (1 - hot / 0.18)})`
          ctx.fillRect(0, y - lh / 2, w, lh)
        }
        ctx.strokeStyle = hot < 0.25 ? PICK : INK
        ctx.lineWidth = 1.2 + i * 0.55
        ctx.beginPath()
        ctx.moveTo(hx, y)
        ctx.lineTo(w, y)
        ctx.stroke()
        // keycap
        const kw = Math.min(30, lh * 0.62)
        const kx = hx / 2 - kw / 2
        ctx.fillStyle = hot < 0.12 ? PICK : '#fff'
        ctx.strokeStyle = INK
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.roundRect(kx, y - kw / 2, kw, kw, 6)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = INK
        ctx.font = `600 ${Math.round(kw * 0.5)}px "Instrument Sans", system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(KEYS[i], hx / 2, y + 1)
      }
      // top strip
      ctx.fillStyle = 'rgba(38,22,63,0.08)'
      ctx.fillRect(0, 0, w, TOP)
      ctx.fillStyle = INK
      ctx.fillRect(0, TOP - 2, w, 2)
      ctx.font = '600 14px "Instrument Sans", system-ui'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const chName = st.genre[0].toUpperCase() + st.genre.slice(1)
      ctx.fillText(`${chName}, ${CHANNELS[st.genre].bpm} bpm`, hx + 14, TOP / 2 + 1)
      // nut / hit line
      ctx.fillStyle = INK
      ctx.fillRect(hx - 3, TOP, 6, h - TOP)

      if (st.phase === 'play') {
        // count-in
        const firstNote = rig.stepTime(16)
        if (now < firstNote) {
          const beatsLeft = Math.ceil((firstNote - now) / (rig.stepDur * 4))
          ctx.fillStyle = INK
          ctx.font = `${Math.round(h * 0.32)}px Bungee, system-ui`
          ctx.textAlign = 'center'
          ctx.fillText(beatsLeft > 0 && beatsLeft <= 4 ? String(beatsLeft) : '', (hx + w) / 2, (h + TOP) / 2)
        }
        // notes
        const r = Math.min(lh * 0.3, 15)
        for (const n of st.notes) {
          if (n.done && n.hit) continue
          const x = hx + (n.t - now) * speed
          if (x > w + r) break
          if (x < -r) continue
          if (!n.done && now > n.t + WINDOWS[2].t) {
            n.done = true
            st.combo = 0
            st.fx.push({ kind: 'text', lane: n.lane, t0: now, text: 'Miss', color: INK })
          }
          const y = laneY(n.lane)
          ctx.globalAlpha = n.done ? 0.3 : 1
          ctx.fillStyle = PICK
          ctx.strokeStyle = INK
          ctx.lineWidth = 2.5
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
          ctx.fillStyle = '#fff'
          ctx.beginPath()
          ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.25, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = 1
        }
        // score strip
        ctx.fillStyle = INK
        ctx.textBaseline = 'middle'
        ctx.textAlign = 'right'
        ctx.font = '20px Bungee, system-ui'
        const score = String(st.score).padStart(6, '0')
        ctx.fillText(score, w - 12, TOP / 2 + 1)
        if (st.combo > 1) {
          const sw = ctx.measureText(score).width
          ctx.font = '600 15px "Instrument Sans", system-ui'
          ctx.fillText(`${st.combo} combo ×${Math.min(4, 1 + Math.floor(st.combo / 10))}`, w - 24 - sw, TOP / 2 + 1)
        }
        if (now > st.end) finish()
      }

      // effects
      st.fx = st.fx.filter((f) => now - f.t0 < 0.5)
      for (const f of st.fx) {
        const age = now - f.t0
        const y = laneY(f.lane)
        if (f.kind === 'ring') {
          ctx.strokeStyle = f.color
          ctx.globalAlpha = 1 - age / 0.5
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.arc(hx, y, 12 + age * 90, 0, Math.PI * 2)
          ctx.stroke()
        } else {
          ctx.globalAlpha = 1 - age / 0.5
          ctx.fillStyle = f.color === INK ? INK : f.color
          ctx.font = `700 ${Math.round(Math.min(15, lh * 0.36))}px "Instrument Sans", system-ui`
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText(f.text!, hx + 18, y - lh * 0.32 - age * 30)
        }
        ctx.globalAlpha = 1
      }
      return st.phase === 'play' || st.fx.length > 0
    }

    const loop = () => {
      st.raf = draw() ? requestAnimationFrame(loop) : 0
    }
    const wake = () => {
      if (!st.raf) st.raf = requestAnimationFrame(loop)
    }
    ;(st as unknown as { wake: () => void }).wake = wake

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      st.dpr = Math.min(2, window.devicePixelRatio || 1)
      st.w = r.width
      st.h = r.height
      canvas.width = Math.round(r.width * st.dpr)
      canvas.height = Math.round(r.height * st.dpr)
      draw()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const press = (lane: number) => {
      const now = rig.now()
      st.lanesHot[lane] = now
      let best: Note | null = null
      for (const n of st.notes) {
        if (n.done || n.lane !== lane) continue
        if (Math.abs(n.t - now) <= WINDOWS[2].t) {
          best = n
          break
        }
        if (n.t > now + WINDOWS[2].t) break
      }
      if (best) {
        const dt = Math.abs(best.t - now)
        const win = WINDOWS.find((x) => dt <= x.t)!
        best.done = true
        best.hit = true
        best.w = win.w
        st.combo++
        st.maxCombo = Math.max(st.maxCombo, st.combo)
        st.score += win.pts * Math.min(4, 1 + Math.floor(st.combo / 10))
        rig.pluck(CHANNELS[st.genre].lanes[lane], 0.85)
        st.fx.push({ kind: 'ring', lane, t0: now, color: win.color })
        st.fx.push({ kind: 'text', lane, t0: now, text: `${win.name}: ${best.skill}`, color: INK })
      } else {
        rig.dead(0.35)
      }
      wake()
    }

    const onKey = (e: KeyboardEvent) => {
      if (st.phase !== 'play' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const lane = KEYMAP[e.key.toLowerCase()]
      if (lane === undefined) return
      e.preventDefault()
      press(lane)
    }
    const onDown = (e: PointerEvent) => {
      if (st.phase !== 'play') return
      const r = canvas.getBoundingClientRect()
      press(Math.min(5, Math.max(0, Math.floor(((e.clientY - r.top - TOP) / (r.height - TOP)) * 6))))
    }
    const onHide = () => {
      if (document.hidden && st.phase === 'play') finish('Run stopped because the tab was hidden. Start again when you are back.')
    }
    window.addEventListener('keydown', onKey)
    canvas.addEventListener('pointerdown', onDown)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(st.raf)
      window.removeEventListener('keydown', onKey)
      canvas.removeEventListener('pointerdown', onDown)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [finish])

  // Changing channel mid-run ends the run
  useEffect(() => {
    const st = g.current
    if (st.phase === 'play' && st.genre !== genre) finish('Channel changed, so the run stopped. Start again on the new channel.')
    st.genre = genre
  }, [genre, finish])

  const start = () => {
    const st = g.current
    if (!rig.ensure()) {
      setNote('Your browser blocked audio. Allow sound for this site and try again.')
      return
    }
    onPlugged()
    rig.setGenre(genre)
    st.genre = genre
    st.notes = makeChart(genre)
    st.fx = []
    st.score = 0
    st.combo = 0
    st.maxCombo = 0
    rig.startJam(0.35)
    for (const n of st.notes) n.t = rig.stepTime(n.k)
    st.end = rig.stepTime(16 * (BARS + 1)) + 0.4
    st.phase = 'play'
    setPhase('play')
    setResult(null)
    setNote('')
    ;(st as unknown as { wake: () => void }).wake()
    cvs.current?.focus({ preventScroll: true })
  }

  const ch = genre[0].toUpperCase() + genre.slice(1)
  return (
    <div className={s.run} data-phase={phase}>
      <canvas
        ref={cvs}
        className={s.runBoard}
        tabIndex={-1}
        aria-label={`Riff Run, ${ch} channel. Hit keys A S D J K L as notes reach the nut.`}
      />
      {phase !== 'play' && (
        <div className={s.runCard}>
          {phase === 'done' && result ? (
            <div aria-live="polite">
              <p className={s.grade}>{result.grade}</p>
              <p className={s.runScore}>{result.score.toLocaleString('en')}</p>
              <dl className={s.stats}>
                <div>
                  <dt>Accuracy</dt>
                  <dd>{Math.round(result.acc * 100)}%</dd>
                </div>
                <div>
                  <dt>Best combo</dt>
                  <dd>{result.combo}</dd>
                </div>
                <div>
                  <dt>Best on {ch}</dt>
                  <dd>{result.best.toLocaleString('en')}</dd>
                </div>
              </dl>
              <p className={s.collected}>
                Skills collected: {result.skills.length} of {result.total}
                {result.skills.length > 0 && <span> — {result.skills.join(', ')}</span>}
              </p>
              <div className={s.actions}>
                <button className={s.btnPrimary} onClick={start}>
                  Play again
                </button>
                <a className={s.btn} href={profile.cv} download>
                  Download CV
                </a>
              </div>
            </div>
          ) : (
            <div>
              <p className={s.runTitle}>Riff Run</p>
              <p>
                Thirty seconds on the {ch} channel. Notes ride the strings toward the nut; hit <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>{' '}
                <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd> (or tap the string) as they arrive. Every note is a skill from the CV.
              </p>
              {note && (
                <p className={s.runNote} role="status">
                  {note}
                </p>
              )}
              <div className={s.actions}>
                <button className={s.btnPrimary} onClick={start}>
                  Start a run
                </button>
              </div>
              <p className={s.small}>Turns sound on. Switch channels in the top bar for a different groove.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
