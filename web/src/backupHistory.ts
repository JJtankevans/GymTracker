// Histórico de um backup JSON do GymTracker (#538) no formato da planilha, para usar o mesmo importador (importApply.ts).
// Aceita o arquivo da web (`workout_id` e o nome em `exercise`) e o do app Android (`workouts.id` embutido e `exercise_id`).
// Mesmas regras de shared/.../presentation/importcsv/BackupHistory.kt.
import type { CsvFile, CsvSet, CsvWorkout } from './importCsv'

type Obj = Record<string, unknown>
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter((x): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x)) : [])
const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : typeof v === 'number' ? String(v) : undefined)
const ms = (v: unknown) => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isNaN(t) ? null : t }
const names = (rows: unknown) => new Map(list(rows).filter((r) => text(r.id) && text(r.name)).map((r) => [text(r.id)!, text(r.name)!]))

export function historyFromBackup(source: string): CsvFile {
  let root: Obj
  try { root = JSON.parse(source) as Obj } catch { throw new Error('O arquivo não é um JSON válido.') }
  if (!root || root.app !== 'GymTracker') throw new Error('Este arquivo não é um backup do GymTracker.')
  if (typeof root.version !== 'number' || root.version > 1) throw new Error('Versão de backup desconhecida. Atualize o app.')

  const exercises = names(root.exercises)
  const groups = names(root.groups)
  let skipped = 0
  const sets = new Map<string, { order: number; number: number; set: CsvSet }[]>()
  for (const s of list(root.sets)) {
    const workout = text(s.workout_id) ?? text((s.workouts as Obj | undefined)?.id)
    const name = (text(s.exercise) ?? exercises.get(text(s.exercise_id) ?? ''))?.replace(/\s+/g, ' ').trim()
    const reps = Math.round(Number(s.reps))
    const kg = Number(s.weight_kg ?? 0)
    if (!workout || !name || !(reps > 0) || reps > 10000 || !(kg >= 0) || kg > 9999) { skipped++; continue }
    if (!sets.has(workout)) sets.set(workout, [])
    sets.get(workout)!.push({ order: ms(s.completed_at) ?? 0, number: Number(s.set_number) || 0, set: { exercise: name.slice(0, 80), reps, kg, warmup: false } })
  }

  const workouts: CsvWorkout[] = []
  for (const w of list(root.workouts)) {
    const start = ms(w.started_at)
    const rows = sets.get(text(w.id) ?? '')
    if (start === null || !rows) continue // treino sem série não entra
    const end = ms(w.finished_at)
    // sem fim (treino que ficou aberto): estima 3 min por série
    const finish = end !== null && end > start ? end : start + rows.length * 180_000
    workouts.push({
      startedAt: new Date(start).toISOString(), finishedAt: new Date(finish).toISOString(), title: (text(w.notes) ?? '').slice(0, 500),
      sets: rows.sort((a, b) => a.order - b.order || a.number - b.number).map((r) => r.set),
      group: text(w.muscle_group_name) ?? groups.get(text(w.muscle_group_id) ?? ''),
    })
  }
  if (!workouts.length) throw new Error('O backup não tem treinos com séries.')
  workouts.sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))
  return { source: 'GymTracker', unit: 'kg', workouts, skipped }
}
