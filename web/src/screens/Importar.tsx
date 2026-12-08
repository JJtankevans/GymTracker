// Importar o histórico de outro app (#589): escolher o CSV, conferir o que vai entrar, gravar, e poder desfazer.
import { useRef, useState } from 'react'
import { autoMatch, exerciseNames, importWorkouts, lastImport, myExercises, undoImport, type Existing } from '../importApply'
import { historyFromBackup } from '../backupHistory'
import { inPounds, parseWorkoutCsv, type CsvFile } from '../importCsv'

const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const field = { padding: 10, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface-2)', color: 'var(--text)', width: '100%' } as const

export function Importar() {
  const [file, setFile] = useState<CsvFile | null>(null)
  const [mine, setMine] = useState<Existing[]>([])
  const [match, setMatch] = useState<Record<string, string>>({})
  const [pounds, setPounds] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [undoable, setUndoable] = useState(() => lastImport().length)

  const input = useRef<HTMLInputElement>(null)
  const [chosen, setChosen] = useState('')

  const pick = async (el: HTMLInputElement) => {
    const f = el.files?.[0]
    el.value = '' // escolher o mesmo arquivo de novo também vale
    if (!f) return
    setChosen(f.name)
    setError(''); setMsg(''); setFile(null); setPounds(false)
    try {
      if (f.size > 15_000_000) throw new Error('Arquivo grande demais (máximo 15 MB).')
      const raw = await f.text()
      // JSON = backup do próprio app; o resto é planilha de outro app
      const parsed = raw.trimStart().startsWith('{') ? historyFromBackup(raw) : parseWorkoutCsv(raw)
      const ex = await myExercises()
      setMine(ex); setMatch(autoMatch(parsed, ex)); setFile(parsed)
    } catch (e) { setError((e as Error).message) }
  }

  const run = async () => {
    if (!file) return
    setBusy(true); setError(''); setMsg('Gravando…')
    try {
      const r = await importWorkouts(pounds ? inPounds(file) : file, match, (done, total) => setMsg(`Gravando ${done} de ${total} treinos…`))
      const parts = [`${plural(r.workouts, 'treino importado', 'treinos importados')} (${plural(r.sets, 'série', 'séries')})`]
      if (r.exercises) parts.push(plural(r.exercises, 'exercício novo', 'exercícios novos'))
      if (r.repeated) parts.push(`${plural(r.repeated, 'já estava', 'já estavam')} no histórico`)
      setMsg(parts.join(' · ') + '.')
      if (r.error) setError(`A importação parou: ${r.error}. Depois, escolha o arquivo de novo para continuar de onde parou.`)
      setFile(null)
    } catch (e) { setMsg(''); setError((e as Error).message) }
    setUndoable(lastImport().length); setBusy(false)
  }

  const undo = async () => {
    if (!window.confirm(`Apagar do histórico os ${undoable} treinos da última importação?`)) return
    setBusy(true); setError('')
    try { const n = await undoImport(); setMsg(`${plural(n, 'treino apagado', 'treinos apagados')}.`) } catch (e) { setError((e as Error).message) }
    setUndoable(lastImport().length); setBusy(false)
  }

  const names = file ? exerciseNames(file) : []
  const fresh = names.filter((n) => !match[n]).length
  const sets = file ? file.workouts.reduce((n, w) => n + w.sets.length, 0) : 0

  return (
    <>
      <div className="title">Importar histórico</div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span className="muted">CSV do Hevy ou do Strong, ou o backup JSON do GymTracker. Nada do que já existe é alterado.</span>
        <button className="btn" disabled={busy} onClick={() => input.current?.click()}>Escolher arquivo</button>
        {chosen && <span className="muted" style={{ overflowWrap: 'anywhere' }}>{chosen}</span>}
        <input id="csv" ref={input} type="file" accept=".csv,text/csv,.json,application/json" hidden onChange={(e) => void pick(e.target)} />
      </div>

      {error && <div className="card error" role="alert">{error}</div>}
      {msg && <div className="card" role="status">{msg}</div>}

      {file && (
        <>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="label">{file.source === 'GymTracker' ? 'Backup do GymTracker' : `Planilha do ${file.source}`}</div>
            <b>{plural(file.workouts.length, 'treino', 'treinos')} · {plural(sets, 'série', 'séries')}</b>
            <span className="muted">De {day(file.workouts[0].startedAt)} a {day(file.workouts[file.workouts.length - 1].startedAt)}
              {file.skipped > 0 && ` · ${plural(file.skipped, 'linha ficou', 'linhas ficaram')} de fora (cardio, descanso ou sem repetições)`}</span>
            {file.unit === null ? (
              <>
                <div className="label">A planilha não diz a unidade da carga</div>
                <div className="chips" aria-label="Unidade da carga">
                  <button className={'chip' + (pounds ? '' : ' on')} aria-pressed={!pounds} onClick={() => setPounds(false)}>quilos</button>
                  <button className={'chip' + (pounds ? ' on' : '')} aria-pressed={pounds} onClick={() => setPounds(true)}>libras</button>
                </div>
              </>
            ) : file.unit === 'lb' && <span className="muted">Cargas em libras, convertidas para kg.</span>}
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="label">Exercícios · {fresh === 0 ? 'todos já existem' : plural(fresh, 'será criado', 'serão criados')}</div>
            {names.map((n, i) => (
              <div key={n} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label htmlFor={`ex${i}`}>{n}</label>
                <select id={`ex${i}`} style={field} value={match[n] ?? ''} onChange={(e) => setMatch((m) => ({ ...m, [n]: e.target.value }))}>
                  <option value="">Criar exercício com este nome</option>
                  {mine.map((x) => <option key={x.id} value={x.id}>Juntar com: {x.name}</option>)}
                </select>
              </div>
            ))}
          </div>

          <button className="btn primary" disabled={busy} onClick={() => void run()}>Importar {plural(file.workouts.length, 'treino', 'treinos')}</button>
        </>
      )}

      {undoable > 0 && !file && <button className="btn" disabled={busy} onClick={() => void undo()}>Desfazer a última importação ({undoable})</button>}
    </>
  )
}
