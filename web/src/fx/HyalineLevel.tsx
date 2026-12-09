// PORTE do "Hyaline Level" (OriginKit, catálogo funcional; original em Runtime/docs/originkit-cache/hyaline-level.txt).
// Mantém as medidas e a mecânica do original: trilha 160×20 pt (raio 3), pino de 12 pt com 2 pt de folga, uma marca por passo,
// preenchimento de vidro (tinta + faixa de luz no alto + pé escuro + aro) que acaba 2 pt depois do pino, nome do passo que rola
// em cima do pino durante o arrasto (1,2 altura de caixa-alta, 1,5 pt de desfoque, easeOutCubic 0,18 s), legendas dos extremos
// que dão lugar ao nome enquanto se segura, pino que segue o ponteiro com suavização contínua e assenta na marca mais próxima,
// slider ARIA com setas/Home/End. Casca: sem framer-motion (laço de quadro próprio), cores pelos tokens do app (claro e escuro),
// pontinhos por gradiente CSS, movimento reduzido sem rolagem/seguir. Não há trabalho do React durante o arrasto.
import { useEffect, useRef, useState } from 'react'

const PT = 3.5 / 3.5 // 1 pt = k px; k vem da largura real
const TRACK_W = 160, TRACK_H = 20, INSET = 2, THUMB_W = 12
const TEXT_PT = 10.5, NAME_GAP = 8.6, TICK_H = 4, TICK_W = 0.7
const CAP = 0.727, ROLL = 1.2, BLUR = 1.5, FOLLOW = 16
const NAME_FADE = 0.07, KEY_SHOW = 900, MIN_ROLL = 0.6
const ease = (t: number) => 1 - Math.pow(1 - t, 3) // easeOutCubic (0.33,1,0.68,1)

export interface HyalineLevelProps {
  items: string[]
  value: number // índice, de 0
  onChange: (index: number) => void
  ends?: [string, string]
  label?: string
  width?: number
}

export function HyalineLevel({ items, value, onChange, ends, label = 'Nível', width = 280 }: HyalineLevelProps) {
  const n = items.length
  const k = (width / TRACK_W) * PT // px por pt
  const th = TRACK_H * k, tw = width, inset = INSET * k, thumbW = THUMB_W * k, thumbH = th - 2 * inset
  const cMin = inset + thumbW / 2, cMax = tw - inset - thumbW / 2
  const stepX = (i: number) => cMin + (i * (cMax - cMin)) / Math.max(1, n - 1)
  const nearest = (c: number) => Math.min(n - 1, Math.max(0, Math.round(((c - cMin) / (cMax - cMin)) * (n - 1))))
  const capH = CAP * TEXT_PT * k
  const above = capH + NAME_GAP * k
  const spacing = Math.max(MIN_ROLL, ROLL) * capH
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

  const track = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLDivElement>(null)
  const bead = useRef<HTMLDivElement>(null)
  const nameBox = useRef<HTMLDivElement>(null)
  const endsBox = useRef<HTMLDivElement>(null)
  const names = useRef<(HTMLDivElement | null)[]>([])
  const st = useRef({ c: stepX(value), target: stepX(value), pos: value, from: value, to: value, t0: 0, step: value, down: false, raf: 0, last: 0, hide: 0 })
  const [sr, setSr] = useState(value)

  const paint = () => {
    const s = st.current
    const left = s.c - thumbW / 2
    if (bead.current) bead.current.style.transform = `translateX(${left - inset}px)`
    if (fill.current) fill.current.style.width = `${s.c + thumbW / 2 + INSET * k}px`
    if (nameBox.current) nameBox.current.style.transform = `translateX(${s.c}px)`
    names.current.forEach((el, i) => {
      if (!el) return
      const d = i - s.pos
      const a = Math.max(0, 1 - Math.abs(d))
      el.style.opacity = String(a)
      el.style.transform = `translate(-50%, ${d * spacing}px)`
      el.style.filter = reduced ? 'none' : `blur(${(1 - a) * BLUR * k}px)`
    })
  }

  const loop = (now: number) => {
    const s = st.current
    const dt = Math.min(0.05, (now - (s.last || now)) / 1000)
    s.last = now
    let busy = false
    // pino: um seguir contínuo por quadro (não um tween por movimento do ponteiro)
    const diff = s.target - s.c
    if (Math.abs(diff) > 0.05) {
      s.c = reduced || !s.down ? s.target : s.c + diff * (1 - Math.exp(-FOLLOW * dt))
      busy = true
    } else s.c = s.target
    // roda dos nomes: easeOutCubic 0,18 s até o passo novo
    if (s.pos !== s.to) {
      const u = reduced ? 1 : Math.min(1, (now - s.t0) / 180)
      s.pos = s.from + (s.to - s.from) * ease(u)
      if (u >= 1) s.pos = s.to
      busy = true
    }
    paint()
    s.raf = busy || s.down ? requestAnimationFrame(loop) : 0
  }
  const kick = () => { const s = st.current; if (!s.raf) { s.last = 0; s.raf = requestAnimationFrame(loop) } }

  const setActive = (on: boolean) => {
    const f = (el: HTMLElement | null, show: boolean, delay: number) => {
      if (!el) return
      el.style.transition = reduced ? 'none' : `opacity ${NAME_FADE}s linear ${show ? delay : 0}s`
      el.style.opacity = show ? '1' : '0.001'
    }
    f(nameBox.current, on, 0)
    f(endsBox.current, !on, NAME_FADE)
    if (track.current) track.current.style.cursor = on ? 'grabbing' : 'grab'
  }
  const toStep = (i: number) => {
    const s = st.current
    if (i === s.step) return
    s.step = i; s.from = s.pos; s.to = i; s.t0 = performance.now()
    setSr(i)
    onChange(i)
    kick()
  }
  const fromX = (clientX: number) => {
    const r = track.current!.getBoundingClientRect()
    const c = Math.max(cMin, Math.min(cMax, ((clientX - r.left) / r.width) * tw))
    st.current.target = c
    toStep(nearest(c))
    kick()
  }
  const down = (e: React.PointerEvent) => {
    st.current.down = true; e.currentTarget.setPointerCapture?.(e.pointerId)
    window.clearTimeout(st.current.hide); setActive(true); fromX(e.clientX)
  }
  const move = (e: React.PointerEvent) => { if (st.current.down) fromX(e.clientX) }
  const up = (e: React.PointerEvent) => {
    const s = st.current
    if (!s.down) return
    s.down = false; e.currentTarget.releasePointerCapture?.(e.pointerId)
    s.target = stepX(s.step) // assenta exatamente na marca
    setActive(false); kick()
  }
  const key = (e: React.KeyboardEvent) => {
    const s = st.current
    let i = s.step
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') i--
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') i++
    else if (e.key === 'Home') i = 0
    else if (e.key === 'End') i = n - 1
    else return
    e.preventDefault()
    i = Math.min(n - 1, Math.max(0, i))
    s.target = stepX(i); setActive(true); toStep(i); kick()
    window.clearTimeout(s.hide); s.hide = window.setTimeout(() => { setActive(false) }, KEY_SHOW)
  }

  // valor vindo de fora (ex.: carregar a série): assenta sem mexer no resto
  useEffect(() => {
    const s = st.current
    if (value === s.step) return
    s.step = value; s.from = s.pos; s.to = value; s.t0 = performance.now(); s.target = stepX(value); setSr(value); kick()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  useEffect(() => { paint(); if (nameBox.current) nameBox.current.style.opacity = '0.001'; return () => cancelAnimationFrame(st.current.raf) /* eslint-disable-next-line */ }, [])

  const dots = `radial-gradient(circle, var(--hl-dots, color-mix(in srgb, var(--text, #fff) 14%, transparent)) ${0.3 * k}px, transparent ${0.3 * k + 0.4}px)`
  const ticks = Array.from({ length: n }, (_, i) => stepX(i))
  const fontPx = TEXT_PT * k
  return (
    <div style={{ width, paddingTop: above, position: 'relative', userSelect: 'none', touchAction: 'pan-y' }}>
      <div ref={nameBox} aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: 0, height: capH + 0, pointerEvents: 'none', willChange: 'transform' }}>
        {items.map((t, i) => (
          <div key={t} ref={(el) => { names.current[i] = el }} style={{ position: 'absolute', left: 0, top: 0, whiteSpace: 'nowrap', fontSize: fontPx, fontWeight: 500, lineHeight: `${capH}px`, color: 'var(--text)' }}>{t}</div>
        ))}
      </div>
      <div
        ref={track} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={sr} aria-valuetext={items[sr]}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
        style={{ position: 'relative', width: tw, height: th, borderRadius: 3 * k, background: 'color-mix(in srgb, var(--text, #fff) 8%, var(--bg, #000))', boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--text, #fff) 12%, transparent)', cursor: 'grab', overflow: 'hidden', outlineOffset: 3 }}
      >
        <div style={{ position: 'absolute', inset: 0, backgroundImage: dots, backgroundSize: `${2 * k}px ${2 * k}px`, backgroundPosition: `${k}px ${k}px` }} />
        {ticks.map((x, i) => (ends && (i === 0 || i === n - 1)) ? null : <div key={i} style={{ position: 'absolute', left: x - (TICK_W * k) / 2, top: (th - TICK_H * k) / 2, width: Math.max(1, TICK_W * k), height: TICK_H * k, background: 'color-mix(in srgb, var(--text, #fff) 26%, transparent)' }} />)}
        <div ref={fill} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 * k, background: 'linear-gradient(180deg, color-mix(in srgb, var(--text, #fff) 30%, transparent), color-mix(in srgb, var(--text, #fff) 12%, transparent) 55%, color-mix(in srgb, var(--text, #fff) 6%, transparent))', boxShadow: 'inset 0 0.5px 0 color-mix(in srgb, var(--text, #fff) 55%, transparent), inset 0 -2px 3px color-mix(in srgb, var(--bg, #000) 35%, transparent)' }}>
          {ticks.map((x, i) => (ends && (i === 0 || i === n - 1)) ? null : <div key={i} style={{ position: 'absolute', left: x - (TICK_W * k) / 2, top: (th - TICK_H * k) / 2, width: Math.max(1, TICK_W * k), height: TICK_H * k, background: 'color-mix(in srgb, var(--text, #fff) 45%, transparent)' }} />)}
        </div>
        <div ref={bead} style={{ position: 'absolute', left: inset, top: inset, width: thumbW, height: thumbH, borderRadius: Math.max(0, 3 * k - inset), background: 'linear-gradient(180deg, color-mix(in srgb, var(--text, #fff) 88%, transparent), color-mix(in srgb, var(--text, #fff) 58%, transparent))', boxShadow: `0 ${0.6 * k}px ${1 * k}px color-mix(in srgb, #000 35%, transparent), inset 0 0.5px 0 color-mix(in srgb, var(--text, #fff) 70%, transparent)`, willChange: 'transform' }} />
        <div ref={endsBox} style={{ position: 'absolute', inset: 0, display: ends ? 'flex' : 'none', justifyContent: 'space-between', alignItems: 'center', padding: `0 ${inset + 1.5 * k}px`, fontSize: fontPx * 0.78, color: 'var(--muted, #8E8E93)', pointerEvents: 'none' }}>
          <span>{ends?.[0]}</span><span>{ends?.[1]}</span>
        </div>
      </div>
    </div>
  )
}
