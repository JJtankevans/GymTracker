// Grava no banco o que veio da planilha (#589). Regras: só acrescenta; treino que já existe no mesmo minuto não entra de novo;
// um lote que falha é apagado inteiro (nada de treino pela metade); o que entrou pode ser desfeito.
import { normName, type CsvFile, type CsvWorkout } from './importCsv'
import { MOCK, supabase } from './supabase'
import { setFlag } from './training'

export interface Existing { id: string; name: string }
type Result = { data: unknown; error: { message: string } | null }
async function must<T>(p: PromiseLike<Result>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data as T
}

const KEY = 'gt-import-last'
const BATCH = 20
const PAGE = 1000

export async function myExercises(): Promise<Existing[]> {
  if (MOCK) return [{ id: 'demo-supino', name: 'Supino reto' }, { id: 'demo-agachamento', name: 'Agachamento' }]
  return must<Existing[]>(supabase.from('exercises').select('id,name').order('name').limit(PAGE))
}

/** Nome da planilha → id do exercício que já existe, quando o nome bate (sem acento e sem diferenciar maiúsculas). */
export function autoMatch(file: CsvFile, mine: Existing[]): Record<string, string> {
  const byName = new Map(mine.map((e) => [normName(e.name), e.id]))
  const out: Record<string, string> = {}
  for (const name of exerciseNames(file)) out[name] = byName.get(normName(name)) ?? ''
  return out
}

export const exerciseNames = (file: CsvFile): string[] =>
  [...new Set(file.workouts.flatMap((w) => w.sets.map((s) => s.exercise)))].sort((a, b) => a.localeCompare(b, 'pt-BR'))

const minute = (iso: string) => Math.floor(Date.parse(iso) / 60000)

/** Treinos da planilha que ainda não estão no histórico (comparados pelo minuto em que começaram). */
export function newOnes(workouts: CsvWorkout[], startedAts: string[]): CsvWorkout[] {
  const have = new Set(startedAts.map(minute))
  return workouts.filter((w) => !have.has(minute(w.startedAt)))
}

async function existingStarts(from: string, to: string): Promise<string[]> {
  const all: string[] = []
  for (let page = 0; ; page++) {
    const rows = await must<{ started_at: string }[]>(
      supabase.from('workouts').select('started_at').gte('started_at', new Date(Date.parse(from) - 60000).toISOString())
        .lte('started_at', new Date(Date.parse(to) + 60000).toISOString()).order('started_at').range(page * PAGE, page * PAGE + PAGE - 1))
    all.push(...rows.map((r) => r.started_at))
    if (rows.length < PAGE) return all
  }
}

export interface Imported { workouts: number; sets: number; exercises: number; repeated: number; error: string | null }

/** [match]: nome da planilha → id existente, ou '' para criar um exercício com esse nome. */
export async function importWorkouts(file: CsvFile, match: Record<string, string>, onProgress: (done: number, total: number) => void = () => {}): Promise<Imported> {
  if (MOCK) throw new Error('No modo demonstração nada é gravado.')
  const { data } = await supabase.auth.getSession()
  const profile_id = data.session?.user.id
  if (!profile_id) throw new Error('Sessão expirada. Entre de novo.')

  const list = newOnes(file.workouts, await existingStarts(file.workouts[0].startedAt, file.workouts[file.workouts.length - 1].startedAt))
  const out: Imported = { workouts: 0, sets: 0, exercises: 0, repeated: file.workouts.length - list.length, error: null }
  if (!list.length) return out

  // exercícios que faltam (um por nome, mesmo que a planilha escreva de dois jeitos)
  const ids = new Map<string, string>()
  const created = new Map<string, { id: string; profile_id: string; name: string; default_sets: number; default_reps: number }>()
  for (const name of [...new Set(list.flatMap((w) => w.sets.map((s) => s.exercise)))]) {
    if (match[name]) { ids.set(name, match[name]); continue }
    const key = normName(name)
    if (!created.has(key)) created.set(key, { id: crypto.randomUUID(), profile_id, name, default_sets: 3, default_reps: 10 })
    ids.set(name, created.get(key)!.id)
  }
  if (created.size) await must(supabase.from('exercises').insert([...created.values()]))
  out.exercises = created.size

  // grupo do treino (backup do próprio app): volta no grupo de mesmo nome, se existir
  const groups = new Map<string, string>()
  if (list.some((w) => w.group)) for (const g of await must<Existing[]>(supabase.from('muscle_groups').select('id,name').limit(PAGE))) groups.set(normName(g.name), g.id)

  const done: string[] = []
  for (let i = 0; i < list.length; i += BATCH) {
    const batch = list.slice(i, i + BATCH).map((w) => ({ w, id: crypto.randomUUID() }))
    const rows = batch.flatMap(({ w, id }) => {
      const count = new Map<string, number>()
      const step = (Date.parse(w.finishedAt) - Date.parse(w.startedAt)) / (w.sets.length + 1)
      return w.sets.map((s, k) => {
        const exercise_id = ids.get(s.exercise)!
        const n = (count.get(exercise_id) ?? 0) + 1
        count.set(exercise_id, n)
        return { warmup: s.warmup, row: { id: crypto.randomUUID(), workout_id: id, exercise_id, set_number: n, reps: s.reps, weight_kg: s.kg, completed_at: new Date(Date.parse(w.startedAt) + step * (k + 1)).toISOString() } }
      })
    })
    const batchIds = batch.map((b) => b.id)
    remember([...done, ...batchIds]) // antes de gravar: o que ficar pela metade ainda pode ser desfeito
    try {
      // já nasce finalizado: o feed só publica quando um treino é finalizado por atualização, então nada vai para lá
      await must(supabase.from('workouts').insert(batch.map(({ w, id }) => ({ id, profile_id, started_at: w.startedAt, finished_at: w.finishedAt, notes: w.title || null, muscle_group_id: (w.group && groups.get(normName(w.group))) || null }))))
      await must(supabase.from('workout_sets').insert(rows.map((r) => r.row)))
    } catch (e) {
      const cleanup = await supabase.from('workouts').delete().in('id', batchIds).select('id')
      out.error = (e as Error).message
      if (cleanup.error) out.error += '. Podem ter ficado treinos incompletos: use "Desfazer a última importação" antes de tentar de novo'
      else remember(done)
      break
    }
    done.push(...batchIds)
    for (const r of rows) if (r.warmup) setFlag(r.row.id, 'warmup')
    out.workouts += batch.length
    out.sets += rows.length
    onProgress(out.workouts, list.length)
  }
  return out
}

function remember(ids: string[]) { try { localStorage.setItem(KEY, JSON.stringify(ids)) } catch { /* sem espaço: só não dá para desfazer */ } }
export function lastImport(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}

/** Apaga os treinos da última importação (as séries vão junto). Os exercícios criados ficam. */
export async function undoImport(): Promise<number> {
  const ids = lastImport()
  for (let i = 0; i < ids.length; i += BATCH * 5) await must(supabase.from('workouts').delete().in('id', ids.slice(i, i + BATCH * 5)).select('id'))
  localStorage.removeItem(KEY)
  return ids.length
}
