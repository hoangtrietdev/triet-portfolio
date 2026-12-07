import Head from 'next/head'
import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Fretboard, { pluckString } from '@/components/stage/Fretboard'
import RiffRun from '@/components/stage/RiffRun'
import { rig as amp, CHANNELS, type Genre } from '@/lib/audio'
import { badges, highScores, intro, languages, profile, records, rig, school, setlist, tour } from '@/lib/content'
import s from '@/styles/stage.module.css'

const GENRES: Genre[] = ['rock', 'jazz', 'funk']
const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a']
const gauge = (i: number) => ({ ['--gauge' as string]: `${1.2 + i * 0.55}px` }) as CSSProperties

function Heading({ i, children }: { i: number; children: ReactNode }) {
  return (
    <h2 className={s.h2} style={gauge(i)}>
      {children}
    </h2>
  )
}

export default function Home() {
  const [genre, setGenre] = useState<Genre>('rock')
  const [sound, setSound] = useState(false)
  const [jam, setJam] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [active, setActive] = useState<string>('')
  const [stomped, setStomped] = useState<Set<number>>(new Set())
  const [toast, setToast] = useState('')
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const g = localStorage.getItem('stage:genre') as Genre | null
      if (g && GENRES.includes(g)) {
        setGenre(g)
        amp.setGenre(g)
      }
    } catch {}
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onMq = () => setReduced(mq.matches)
    mq.addEventListener('change', onMq)
    const off = amp.onChange((on) => {
      setSound(on)
      setJam(amp.jamming)
    })

    // scroll progress, one write per frame at most
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight
        if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`
        ticking = false
      })
    }
    addEventListener('scroll', onScroll, { passive: true })

    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)), {
      rootMargin: '-45% 0px -50% 0px',
    })
    setlist.forEach((x) => {
      const el = document.getElementById(x.id)
      if (el) io.observe(el)
    })

    let k = 0
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      k = key === KONAMI[k] ? k + 1 : key === KONAMI[0] ? 1 : 0
      if (k === KONAMI.length) {
        k = 0
        amp.shred()
        setToast('Shred mode unlocked')
        setTimeout(() => setToast(''), 2600)
      }
    }
    addEventListener('keydown', onKey)
    const onHide = () => document.hidden && amp.stopJam()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      off()
      mq.removeEventListener('change', onMq)
      removeEventListener('scroll', onScroll)
      removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onHide)
      io.disconnect()
      amp.stopJam()
    }
  }, [])

  const pickChannel = (g: Genre) => {
    setGenre(g)
    amp.setGenre(g)
    try {
      localStorage.setItem('stage:genre', g)
    } catch {}
    if (amp.jamming) amp.startJam()
    else amp.lick()
  }
  const toggleJam = () => (amp.jamming ? amp.stopJam() : amp.startJam())
  const toggleSound = () => amp.setEnabled(!amp.enabled)
  const stomp = (i: number) => {
    amp.ensure()
    const lanes = CHANNELS[genre].lanes
    amp.strum([lanes[(i + 3) % 6] / 2, lanes[i % 6] / 2, lanes[(i + 1) % 6]], 0.6, 0, 0.01, genre === 'funk')
    setStomped((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  const groups = Array.from(new Set(rig.map((p) => p.group)))

  return (
    <div className={s.stage} data-genre={genre} id="top">
      <Head>
        <title>Triet Ngo — software engineer, technical architect, guitar player</title>
        <meta name="description" content="Triet Ngo's portfolio as a playable guitar: strum the strings, play Riff Run, read the CV." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#F4CCDF" />
        <meta property="og:title" content="Triet Live — a CV you can play" />
        <meta
          property="og:description"
          content="Software engineer and technical architect. Ex Riot Games tooling. Plays rock, jazz and funk."
        />
        <link rel="preload" href="/fonts/bungee.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/instrument-sans.woff2" as="font" type="font/woff2" crossOrigin="" />
      </Head>
      <div className={s.sky} aria-hidden />
      <a className={s.skip} href="#intro">
        Skip to the CV
      </a>

      <header className={s.hud}>
        <a className={s.brand} href="#top">
          Triet Live
        </a>
        <div className={s.channels} role="group" aria-label="Amp channel">
          {GENRES.map((g) => (
            <button key={g} aria-pressed={genre === g} onClick={() => pickChannel(g)}>
              {g[0].toUpperCase() + g.slice(1)}
            </button>
          ))}
        </div>
        <button className={s.toggle} aria-pressed={jam} onClick={toggleJam}>
          <span className={s.led} aria-hidden /> Jam
        </button>
        <button className={s.toggle} aria-pressed={sound} onClick={toggleSound}>
          <span className={s.led} aria-hidden /> Sound
        </button>
        <nav className={s.mini} aria-label="Setlist">
          {setlist.map((x, i) => (
            <a
              key={x.id}
              href={`#${x.id}`}
              aria-current={active === x.id ? 'true' : undefined}
              onClick={() => pluckString(i)}
              style={gauge(i)}
            >
              {x.label}
            </a>
          ))}
        </nav>
        <div className={s.progress} ref={bar} aria-hidden />
      </header>

      <main>
        <section className={s.hero}>
          <div className={s.heroText}>
            <h1 className={s.name}>
              <span>Triet</span> <span>Ngo</span>
            </h1>
            <div className={s.heroCopy}>
              <p className={s.role}>{profile.role}. Former tool and game engineer for Legends of Runeterra. Guitar player.</p>
              <p className={s.lede}>{profile.pitch}</p>
              <div className={s.actions}>
                <a className={s.btnPrimary} href={profile.cv} download="TrietNgoCV.pdf">
                  Download CV
                </a>
                <a className={s.btn} href="#riff-run">
                  Play Riff Run
                </a>
              </div>
            </div>
          </div>
          <Fretboard genre={genre} reduced={reduced} />
          <p className={s.hint}>
            {sound
              ? 'Drag across the strings to strum. Further up the neck, higher the note.'
              : 'Click the strings to plug in, then drag across them to strum.'}{' '}
            Each label jumps to a part of the CV.
          </p>
        </section>

        <section id="intro" className={s.section}>
          <Heading i={0}>Intro</Heading>
          <div className={s.introGrid}>
            <div className={s.prose}>
              {intro.map((p) => (
                <p key={p.slice(0, 12)}>{p}</p>
              ))}
              <p className={s.muted}>{languages}</p>
            </div>
            <div>
              <h3 className={s.h3}>The rig</h3>
              <p className={s.small}>Stomp a pedal to hear it.</p>
              {groups.map((grp) => (
                <div key={grp} className={s.pedalRow}>
                  <span className={s.pedalGroup}>{grp}</span>
                  <div className={s.pedals}>
                    {rig.map((p, i) =>
                      p.group === grp ? (
                        <button
                          key={p.name}
                          className={s.pedal}
                          aria-pressed={stomped.has(i)}
                          onClick={() => stomp(i)}
                          style={{ ['--hue' as string]: `${(i * 47) % 360}` } as CSSProperties}
                        >
                          <span className={s.knob} aria-hidden />
                          {p.name}
                        </button>
                      ) : null,
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="tour" className={s.section}>
          <Heading i={1}>Tour</Heading>
          <ol className={s.timeline}>
            {tour.map((gig) => (
              <li key={gig.company}>
                <div className={s.when}>
                  <span>
                    {gig.from} — {gig.to}
                  </span>
                  <span>{gig.city}</span>
                </div>
                <div>
                  <h3 className={s.venue}>{gig.company}</h3>
                  <p className={s.gigRole}>{gig.role}</p>
                  <ul className={s.notes}>
                    {gig.notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                  <p className={s.stack}>{gig.stack.join(', ')}</p>
                </div>
              </li>
            ))}
          </ol>

          <h3 className={s.h3}>High scores</h3>
          <ol className={s.scores}>
            {highScores.map((h, i) => (
              <li key={h.what}>
                <span className={s.rank}>{i + 1}</span>
                <span className={s.pts}>{h.score}</span>
                <span>{h.what}</span>
                <span className={s.muted}>{h.where}</span>
              </li>
            ))}
          </ol>
        </section>

        <section id="riff-run" className={s.section}>
          <Heading i={2}>Riff Run</Heading>
          <p className={s.lead}>A rhythm game about the stack. Best score per channel stays in this browser.</p>
          <RiffRun genre={genre} onPlugged={() => setSound(true)} />
        </section>

        <section id="records" className={s.section}>
          <Heading i={3}>Records</Heading>
          <p className={s.lead}>Side projects, mostly AI tools, a few games, one guitar app.</p>
          <ul className={s.records}>
            {records.map((r) => (
              <li key={r.title} className={s.record}>
                <span className={s.vinyl} style={{ ['--hue' as string]: `${r.hue}` } as CSSProperties} aria-hidden />
                <div>
                  <h3 className={s.recTitle}>
                    <a href={r.url} target="_blank" rel="noreferrer">
                      {r.title}
                    </a>
                  </h3>
                  <p>{r.blurb}</p>
                  <p className={s.small}>
                    {r.kind === 'live' ? 'Live site' : 'Source on GitHub'}, {r.year}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="school" className={s.section}>
          <Heading i={4}>School</Heading>
          <div className={s.schoolGrid}>
            <ol className={s.degrees}>
              {school.map((d) => (
                <li key={d.degree}>
                  <p className={s.when}>
                    <span>{d.when}</span>
                    {d.grade && <span>{d.grade}</span>}
                  </p>
                  <h3 className={s.degree}>{d.degree}</h3>
                  <p className={s.muted}>{d.place}</p>
                  {d.notes.map((n) => (
                    <p key={n} className={s.small}>
                      {n}
                    </p>
                  ))}
                </li>
              ))}
            </ol>
            <div>
              <h3 className={s.h3}>Badges unlocked</h3>
              <ul className={s.badges}>
                {badges.map((b) => (
                  <li key={b.title}>
                    <span className={s.badgeIcon} data-by={b.by.startsWith('AWS') ? 'aws' : 'ms'} aria-hidden>
                      {b.by.startsWith('AWS') ? 'A' : 'M'}
                    </span>
                    <div>
                      <p className={s.badgeTitle}>
                        {b.url ? (
                          <a href={b.url} target="_blank" rel="noreferrer">
                            {b.title}
                          </a>
                        ) : (
                          b.title
                        )}
                      </p>
                      <p className={s.small}>{b.by}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="encore" className={s.section}>
          <Heading i={5}>Encore</Heading>
          <p className={s.lead}>Hiring, collaborating, or want to jam? Write to me.</p>
          <a className={s.mail} href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
          <ul className={s.links}>
            <li>
              <a href={profile.linkedin} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
            </li>
            <li>
              <a href={profile.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
            </li>
            <li>
              <a href={profile.cv} download="TrietNgoCV.pdf">
                CV as PDF
              </a>
            </li>
            <li>
              <Link href="/classic">Plain version of this page</Link>
            </li>
          </ul>
          <p className={s.small}>{profile.location}.</p>
        </section>
      </main>

      <footer className={s.footer}>
        <p>© {new Date().getFullYear()} Triet Ngo Phu Hoang. Every sound on this page is synthesised in your browser.</p>
      </footer>
      {toast && (
        <div className={s.toast} role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
