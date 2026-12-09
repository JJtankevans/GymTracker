// PORTE PARCIAL do "Holo Flip Badge" (OriginKit, catálogo funcional; original em Runtime/docs/originkit-cache/holo-flip-badge.txt).
// Mantém do original: carta pendurada num fio que inclina em direção ao ponteiro (tiltMax 12°, mola 170/22, perspectiva 1000),
// vira com mola (60/16) para o verso holográfico ao tocar/Enter, balanço do fio ao virar (swingKick 70, mola 48/20), balanço leve
// em repouso (idleSway 25, restAngle 1), as quatro cores holográficas (menta, azul, rosa, amarelo), brilho que acompanha o ponteiro
// (glare 35 / sheen 45), raio 14 e as barras de dados que se enchem a cada virada. Não portado: o grão e a vinheta (valores 0 no
// original), o céu com fotografia da frente (aqui a frente é o selo da conquista) e o ciclo automático de demonstração.
// Movimento reduzido: sem inclinação nem balanço, vira por troca direta.
import { useEffect, useRef, useState } from 'react'

const TILT_MAX = 12, TILT_K = 170, TILT_C = 22
const FLIP_K = 60, FLIP_C = 16
const SWING_K = 48, SWING_C = 20, SWING_KICK = 70, IDLE_SWAY = 25, REST_ANGLE = 1
const PERSPECTIVE = 1000, RADIUS = 14
const HOLO = ['#CFF1E3', '#C6DDF6', '#EFC6E9', '#F1EEC0']

export interface HoloStat { label: string; value: number }
export interface HoloFlipBadgeProps {
  icon: string // path d, viewBox 24
  title: string
  kicker: string
  description: string
  rarity: string
  stats: HoloStat[]
  width?: number
}

export function HoloFlipBadge({ icon, title, kicker, description, rarity, stats, width = 260 }: HoloFlipBadgeProps) {
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const card = useRef<HTMLDivElement>(null)
  const glare = useRef<HTMLDivElement>(null)
  const bars = useRef<(HTMLElement | null)[]>([])
  const s = useRef({ tx: 0, ty: 0, vx: 0, vy: 0, tgx: 0, tgy: 0, flip: 0, fv: 0, ft: 0, sw: 0, sv: 0, t: 0, raf: 0, last: 0, px: 0.5, py: 0.5 })
  const [flipped, setFlipped] = useState(false)
  const flippedRef = useRef(false)

  const frame = (now: number) => {
    const q = s.current
    const dt = Math.min(0.033, (now - (q.last || now)) / 1000)
    q.last = now; q.t += dt
    // molas semi-implícitas
    q.vx += (-TILT_K * (q.tx - q.tgx) - TILT_C * q.vx) * dt; q.tx += q.vx * dt
    q.vy += (-TILT_K * (q.ty - q.tgy) - TILT_C * q.vy) * dt; q.ty += q.vy * dt
    q.fv += (-FLIP_K * (q.flip - q.ft) - FLIP_C * q.fv) * dt; q.flip += q.fv * dt
    q.sv += (-SWING_K * q.sw - SWING_C * q.sv) * dt; q.sw += q.sv * dt
    const sway = Math.sin(q.t * 0.9) * (IDLE_SWAY / 25) * 1.2 + REST_ANGLE
    const el = card.current
    if (el) el.style.transform = `rotateZ(${(q.sw + sway).toFixed(3)}deg) rotateX(${q.tx.toFixed(3)}deg) rotateY(${(q.ty + q.flip).toFixed(3)}deg)`
    if (glare.current) glare.current.style.background = `radial-gradient(circle at ${q.px * 100}% ${q.py * 100}%, rgba(255,255,255,0.35), transparent 55%)`
    q.raf = requestAnimationFrame(frame)
  }
  useEffect(() => {
    if (reduced) return
    s.current.raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(s.current.raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fillBars = () => bars.current.forEach((b, i) => {
    if (!b) return
    b.style.transition = 'none'; b.style.width = '0%'
    void b.offsetWidth
    b.style.transition = reduced ? 'none' : `width .7s cubic-bezier(.33,1,.68,1) ${0.25 + i * 0.1}s`
    b.style.width = `${Math.max(0, Math.min(100, stats[i]?.value ?? 0))}%`
  })
  const toggle = () => {
    const q = s.current
    const next = !flippedRef.current
    flippedRef.current = next; setFlipped(next)
    if (reduced) { if (card.current) card.current.style.transform = `rotateY(${next ? 180 : 0}deg)` }
    q.ft = next ? 180 : 0
    q.sv += SWING_KICK * (next ? 1 : -1)
    if (next) setTimeout(fillBars, 150)
  }
  const move = (e: React.PointerEvent) => {
    const q = s.current
    const r = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height
    q.px = nx; q.py = ny
    q.tgy = (nx - 0.5) * 2 * TILT_MAX
    q.tgx = -(ny - 0.5) * 2 * TILT_MAX
  }
  const leave = () => { const q = s.current; q.tgx = 0; q.tgy = 0; q.px = 0.5; q.py = 0.5 }

  const h = Math.round(width * 1.4)
  const face: React.CSSProperties = { position: 'absolute', inset: 0, borderRadius: RADIUS, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', overflow: 'hidden', boxShadow: '0 0 0 2px rgba(255,255,255,0.14), 0 14px 30px rgba(0,0,0,0.35)' }
  const holo = `linear-gradient(125deg, ${HOLO[2]}, ${HOLO[1]} 30%, ${HOLO[0]} 50%, #fff 60%, ${HOLO[3]} 75%, #d8cbf3)`
  return (
    <div style={{ width, display: 'grid', justifyItems: 'center', perspective: PERSPECTIVE }} onPointerMove={move} onPointerLeave={leave}>
      <div aria-hidden style={{ width: 2, height: 36, background: '#9A9DA0', borderRadius: 1 }} />
      <div
        ref={card} role="button" tabIndex={0} aria-pressed={flipped} aria-label={flipped ? 'Ver frente da conquista' : 'Virar a conquista'}
        onClick={toggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } }}
        style={{ position: 'relative', width, height: h, transformStyle: 'preserve-3d', transformOrigin: '50% 0', cursor: 'pointer', outlineOffset: 6, touchAction: 'manipulation' }}
      >
        <div style={{ ...face, background: 'linear-gradient(170deg, #0B1230, #2E4A6E)', color: '#fff', display: 'grid', placeItems: 'center', alignContent: 'center', gap: 14, padding: 20, textAlign: 'center' }}>
          <svg viewBox="0 0 24 24" width={width * 0.36} height={width * 0.36} fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icon} /></svg>
          <div style={{ fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.7 }}>{kicker}</div>
          <div style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.2 }}>{title}</div>
          <div ref={glare} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', mixBlendMode: 'screen' }} />
        </div>
        <div style={{ ...face, transform: 'rotateY(180deg)', background: holo, color: '#1E1B22', padding: 20, display: 'grid', alignContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#6A6670' }}>{rarity}</div>
            <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>{title}</div>
            <p style={{ fontSize: 13, lineHeight: 1.45, color: '#1E1B22', margin: '10px 0 0' }}>{description}</p>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {stats.map((st, i) => (
              <div key={st.label} style={{ display: 'grid', gridTemplateColumns: '64px 1fr', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <span style={{ color: '#6A6670' }}>{st.label}</span>
                <span style={{ height: 6, borderRadius: 3, background: 'rgba(30,27,34,0.14)', overflow: 'hidden' }}>
                  <i ref={(el) => { bars.current[i] = el }} style={{ display: 'block', height: '100%', width: reduced ? `${st.value}%` : '0%', background: '#1E1B22', borderRadius: 3 }} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
