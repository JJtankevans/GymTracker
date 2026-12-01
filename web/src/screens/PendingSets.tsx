// Aviso das séries guardadas sem internet: tenta enviar quando a rede volta, a cada 20 s e a pedido.
import { useEffect, useState } from 'react'
import { flushSets, PENDING_EVENT, setQueue } from '../data'

export function PendingSets({ workoutId }: { workoutId: string }) {
  const [, tick] = useState(0)
  const list = setQueue.of(workoutId)
  useEffect(() => {
    const redraw = () => tick((n) => n + 1)
    const send = () => { void flushSets() }
    window.addEventListener(PENDING_EVENT, redraw); window.addEventListener('online', send)
    send()
    return () => { window.removeEventListener(PENDING_EVENT, redraw); window.removeEventListener('online', send) }
  }, [])
  useEffect(() => {
    if (!list.length) return
    const t = window.setInterval(() => { void flushSets() }, 20000)
    return () => window.clearInterval(t)
  }, [list.length > 0])
  if (!list.length) return null
  const refused = list.filter((q) => q.error).length
  return (
    <div className="card row" role="status">
      <div className="grow">
        <b>{list.length === 1 ? '1 série guardada neste aparelho' : `${list.length} séries guardadas neste aparelho`}</b>
        <div className="muted">{refused ? 'O servidor recusou o envio. Apague a série ou tente de novo.' : 'Sobem sozinhas quando a internet voltar.'}</div>
      </div>
      <button className="btn" onClick={() => { void flushSets() }}>Enviar agora</button>
    </div>
  )
}
