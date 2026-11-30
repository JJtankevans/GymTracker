// Comemoração de recorde: casca do Gold Confetti Burst (GoldConfetti.tsx). Uma onda só, cai por cima da tela sem
// bloquear toques e some. Com movimento reduzido não aparece (o aviso escrito continua).
import { useEffect, useState } from 'react'
import GoldConfetti from './GoldConfetti'

const LIFE_MS = 3800

export default function Celebration({ onDone }: { onDone: () => void }) {
  const [calm] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => { const t = setTimeout(onDone, calm ? 0 : LIFE_MS); return () => clearTimeout(t) }, [])
  if (calm) return null
  return (
    <div className="celebration" aria-hidden="true">
      <GoldConfetti background="transparent" angle={90} count={380} speed={62} scale={90} mode="cycle" burst={{ cycleMs: 60000, holdMs: 1900, fadeMs: 600 }} />
    </div>
  )
}
