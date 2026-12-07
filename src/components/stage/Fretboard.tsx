import { useEffect, useRef } from 'react'
import { rig, OPEN_STRINGS, type Genre } from '@/lib/audio'
import { setlist } from '@/lib/content'
import s from '@/styles/stage.module.css'

const INK = '#26163F'
const PICK = '#FF4F9A'
const FRETS = 12
const DECAY: Record<Genre, number> = { rock: 0.9, jazz: 0.7, funk: 0.28 }

type Str = { amp: number; t0: number; px: number }

export const pluckString = (i: number) => window.dispatchEvent(new CustomEvent('stage:pluck', { detail: i }))

export default function Fretboard({ genre, reduced }: { genre: Genre; reduced: boolean }) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const state = useRef({
    w: 0,
    h: 0,
    dpr: 1,
    strings: OPEN_STRINGS.map<Str>(() => ({ amp: 0, t0: 0, px: 0.5 })),
    raf: 0,
    lastY: null as number | null,
    lastPluck: new Array(6).fill(0) as number[],
  })
  const genreRef = useRef(genre)
  genreRef.current = genre
  const reducedRef = useRef(reduced)
  reducedRef.current = reduced

  useEffect(() => {
    const canvas = cvs.current!
    const ctx = canvas.getContext('2d')!
    const st = state.current

    const fretX = (n: number) => (st.w * 0.97 * (1 - Math.pow(2, -n / 12))) / 0.5
    const rowY = (i: number) => (i + 0.5) * (st.h / 6)

    const draw = (now: number) => {
      const { w, h } = st
      ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      // frets
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(38,22,63,0.35)'
      for (let n = 1; n <= FRETS; n++) {
        const x = Math.round(fretX(n)) + 0.5
        ctx.beginPath()
        ctx.moveTo(x, 4)
        ctx.lineTo(x, h - 4)
        ctx.stroke()
      }
      // inlays
      ctx.fillStyle = 'rgba(38,22,63,0.16)'
      for (const n of [3, 5, 7, 9, 12]) {
        const x = (fretX(n - 1) + fretX(n)) / 2
        const ys = n === 12 ? [h * 0.3, h * 0.7] : [h / 2]
        for (const y of ys) {
          ctx.beginPath()
          ctx.arc(x, y, Math.min(7, h / 30), 0, Math.PI * 2)
          ctx.fill()
        }
      }
      // strings
      let busy = false
      st.strings.forEach((str, i) => {
        const y = rowY(i)
        const age = (now - str.t0) / 1000
        const a = str.amp * Math.exp(-age / DECAY[genreRef.current])
        const live = a > 0.25
        if (live) busy = true
        const d = reducedRef.current ? 0 : a * Math.sin(age * (70 + i * 9))
        const px = str.px * w
        const gauge = 1.2 + i * 0.55
        if (live && !reducedRef.current) {
          ctx.strokeStyle = 'rgba(255,79,154,0.28)'
          ctx.lineWidth = gauge + 2
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(px, y - d)
          ctx.lineTo(w, y)
          ctx.stroke()
        }
        ctx.strokeStyle = live ? PICK : INK
        ctx.lineWidth = gauge
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(px, y + d)
        ctx.lineTo(w, y)
        ctx.stroke()
      })
      return busy
    }

    const loop = (now: number) => {
      st.raf = draw(now) ? requestAnimationFrame(loop) : 0
    }
    const wake = () => {
      if (!st.raf) st.raf = requestAnimationFrame(loop)
    }

    const pluck = (i: number, x: number, vel: number, sound = true) => {
      const now = performance.now()
      if (now - st.lastPluck[i] < 45) return
      st.lastPluck[i] = now
      const fx = Math.min(Math.max(x, 0), st.w)
      let fret = 0
      while (fret < FRETS && fx > fretX(fret + 1)) fret++
      const str = st.strings[i]
      str.amp = Math.min(12, 4 + vel * 8)
      str.t0 = now
      str.px = st.w ? Math.min(0.92, Math.max(0.08, fx / st.w)) : 0.5
      if (sound) rig.pluck(OPEN_STRINGS[i] * Math.pow(2, fret / 12), 0.35 + vel * 0.5)
      wake()
    }

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      st.dpr = Math.min(2, window.devicePixelRatio || 1)
      st.w = r.width
      st.h = r.height
      canvas.width = Math.round(r.width * st.dpr)
      canvas.height = Math.round(r.height * st.dpr)
      draw(performance.now())
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const cross = (y0: number, y1: number, x: number, speed: number) => {
      const lo = Math.min(y0, y1)
      const hi = Math.max(y0, y1)
      const order = y1 >= y0 ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0]
      for (const i of order) {
        const sy = rowY(i)
        if (sy > lo && sy <= hi) pluck(i, x, speed)
      }
    }
    const onMove = (e: PointerEvent) => {
      const { x, y } = local(e)
      if (e.pointerType !== 'mouse' && e.buttons === 0) return
      if (st.lastY !== null) {
        const dy = Math.abs(y - st.lastY)
        cross(st.lastY, y, x, Math.min(1, dy / 40))
      }
      st.lastY = y
    }
    const onDown = (e: PointerEvent) => {
      rig.ensure()
      const { x, y } = local(e)
      const i = Math.min(5, Math.max(0, Math.floor(y / (st.h / 6))))
      pluck(i, x, 0.7)
      st.lastY = y
      if (e.pointerType !== 'mouse') canvas.setPointerCapture(e.pointerId)
    }
    const onLeave = () => {
      st.lastY = null
    }
    const onBus = (e: Event) => pluck((e as CustomEvent<number>).detail, st.w * 0.04, 0.6)

    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && onLeave())
    window.addEventListener('stage:pluck', onBus)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(st.raf)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('stage:pluck', onBus)
    }
  }, [])

  return (
    <div className={s.neck} ref={wrap}>
      <nav className={s.nut} aria-label="Sections">
        {setlist.map((item, i) => (
          <a key={item.id} href={`#${item.id}`} onClick={() => pluckString(i)} style={{ ['--gauge' as string]: `${1.2 + i * 0.55}px` }}>
            {item.label}
          </a>
        ))}
      </nav>
      <div className={s.boardWrap}>
        <canvas
          ref={cvs}
          className={s.board}
          aria-label="Guitar neck. Drag across the strings to strum; further up the neck plays higher notes."
          role="img"
        />
      </div>
    </div>
  )
}
