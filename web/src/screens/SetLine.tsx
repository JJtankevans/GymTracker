import { useState, type FormEvent } from 'react'
import { formatKg } from '../rules'

/** Uma série registrada; tocar nos números abre a correção de reps e carga. */
export function SetLine({ number, reps, kg, before = '', after = '', onSave, onRemove }: {
  number: number; reps: number; kg: number; before?: string; after?: string
  onSave: (reps: number, kg: number) => Promise<void>; onRemove?: () => void
}) {
  const [draft, setDraft] = useState<{ reps: string; kg: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const r = Number(draft?.reps), w = Number(draft?.kg.replace(',', '.'))
  const valid = !!draft && Number.isInteger(r) && r >= 1 && r <= 999 && draft.kg.trim() !== '' && Number.isFinite(w) && w >= 0 && w <= 2000

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!valid || busy) return
    if (r === reps && w === kg) { setDraft(null); return }
    setBusy(true); setErr('')
    try { await onSave(r, w); setDraft(null) } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }

  if (!draft) return (
    <div className="row">
      <span className="muted grow">Série {number}</span>
      <button type="button" className="num set-edit" aria-label={`Corrigir série ${number}: ${reps} repetições com ${formatKg(kg)} kg`} onClick={() => { setErr(''); setDraft({ reps: String(reps), kg: formatKg(kg) }) }}>{before}{reps} reps × {formatKg(kg)} kg{after}</button>
      {onRemove && <button className="icon" aria-label={`Apagar série ${number}`} onClick={onRemove}>×</button>}
    </div>
  )
  return (
    <form onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null) }}>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="field grow"><span className="label">Reps</span><input autoFocus inputMode="numeric" value={draft.reps} onChange={(e) => setDraft({ ...draft, reps: e.target.value.replace(/\D/g, '').slice(0, 3) })} /></label>
        <label className="field grow"><span className="label">Peso (kg)</span><input inputMode="decimal" value={draft.kg} onChange={(e) => setDraft({ ...draft, kg: e.target.value.replace(/[^0-9,.]/g, '').slice(0, 6) })} /></label>
        <button className="btn primary" disabled={!valid || busy}>{busy ? '…' : 'Salvar'}</button>
        <button type="button" className="btn" onClick={() => setDraft(null)}>Cancelar</button>
      </div>
      {err && <div className="error">{err}</div>}
    </form>
  )
}
