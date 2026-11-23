// PORTE FIEL de Compare Slider (OriginKit, catálogo funcional; original em Runtime/docs/originkit-cache/compare-slider.txt).
// Mesmo miolo: as duas imagens ficam empilhadas em tamanho cheio e a de cima é recortada por `clip-path` (nunca redimensionada, para a emenda não aparecer),
// captura de ponteiro ao pressionar, alça que também é slider de teclado (setas, Shift = 10, Home/End). Só trocou a casca: sem o controle de fonte do Framer
// (rótulos usam a fonte do app) e o `aria-label` em português.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'

export interface CompareProps {
  before: string
  after: string
  start?: number
  beforeLabel?: string
  afterLabel?: string
  showLabels?: boolean
  rounded?: number
  label?: string
  style?: CSSProperties
}

const D = { handleColor: '#FFFFFF', arrowColor: 'rgba(0,0,0,0.55)', lineWidth: 4, handleSize: 50, labelColor: '#FFFFFF', labelFill: 'rgba(0,0,0,0.55)' }

export function CompareSlider({ before, after, start = 50, beforeLabel = 'Antes', afterLabel = 'Depois', showLabels = true, rounded = 0, label = 'Comparar antes e depois', style }: CompareProps) {
  const host = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState(start)
  const dragging = useRef(false)
  useEffect(() => setPos(start), [start])

  const setFromClientX = (clientX: number) => {
    const el = host.current; if (!el) return
    const r = el.getBoundingClientRect(); if (!r.width) return
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)))
  }
  const onDown = (e: PointerEvent) => { dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); setFromClientX(e.clientX) }
  const onMove = (e: PointerEvent) => { if (dragging.current) setFromClientX(e.clientX) }
  const onUp = (e: PointerEvent) => { dragging.current = false; (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId) }
  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2
    if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - step))
    else if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + step))
    else if (e.key === 'Home') setPos(0)
    else if (e.key === 'End') setPos(100)
    else return
    e.preventDefault()
  }

  const img: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', userSelect: 'none', pointerEvents: 'none' }
  const tag: CSSProperties = { position: 'absolute', bottom: 14, padding: '6px 10px', borderRadius: 999, background: D.labelFill, color: D.labelColor, pointerEvents: 'none', fontSize: 13, fontWeight: 600 }

  return (
    <div ref={host} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      style={{ position: 'relative', width: '100%', height: '100%', minWidth: 120, minHeight: 120, overflow: 'hidden', borderRadius: rounded, touchAction: 'none', cursor: 'ew-resize', ...style }}>
      <img src={before} alt="" style={img} draggable={false} />
      <img src={after} alt="" draggable={false} style={{ ...img, clipPath: 'inset(0 0 0 ' + pos + '%)' }} />
      {showLabels && (<>
        <div style={{ ...tag, left: 14, opacity: pos > 12 ? 1 : 0 }}>{beforeLabel}</div>
        <div style={{ ...tag, right: 14, opacity: pos < 88 ? 1 : 0 }}>{afterLabel}</div>
      </>)}
      <div aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: 'calc(' + pos + '% - ' + D.lineWidth / 2 + 'px)', width: D.lineWidth, background: D.handleColor, pointerEvents: 'none' }} />
      <div role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)} onKeyDown={onKey}
        style={{ position: 'absolute', top: '50%', left: pos + '%', width: D.handleSize, height: D.handleSize, marginLeft: -D.handleSize / 2, marginTop: -D.handleSize / 2, borderRadius: '50%', background: D.handleColor, boxShadow: '0 2px 10px rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, cursor: 'ew-resize', outlineOffset: 3 }}>
        <Arrow dir={-1} color={D.arrowColor} /><Arrow dir={1} color={D.arrowColor} />
      </div>
    </div>
  )
}

function Arrow({ dir, color }: { dir: number; color: string }) {
  return (
    <svg width="7" height="10" viewBox="0 0 7 10" fill="none" aria-hidden="true">
      <path d={dir < 0 ? 'M5.5 1L1.5 5l4 4' : 'M1.5 1l4 4-4 4'} stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
