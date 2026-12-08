import { MOCK, supabase } from './supabase'
import { countsForStats, loadFlags } from './training'
import type { GroupLite, WorkoutLite } from './rules'
import { mockStore } from './mock'
import { createQueue, isNetworkError } from './offline'

export interface Group extends GroupLite { color_hex: string }
export interface Workout extends WorkoutLite {}

export interface HomeData { groups: Group[]; workouts: Workout[]; goal: number }

async function must<T>(p: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data as T
}

export async function loadHome(): Promise<HomeData> {
  if (MOCK) return mockStore.home()
  const [groups, workouts, profile] = await Promise.all([
    must<Group[]>(supabase.from('muscle_groups').select('id,name,color_hex').order('name')),
    must<Workout[]>(
      supabase.from('workouts').select('id,muscle_group_id,muscle_group_name,started_at,finished_at').order('started_at', { ascending: false }).limit(600),
    ),
    supabase.from('profiles').select('weekly_goal').maybeSingle(),
  ])
  return { groups: groups ?? [], workouts: workouts ?? [], goal: (profile.data as { weekly_goal?: number } | null)?.weekly_goal ?? 3 }
}

// ───────────── treino ativo ─────────────
export interface Exercise { id: string; name: string; default_sets: number; default_reps: number }
export interface SetRow { id: string; workout_id: string; exercise_id: string; set_number: number; reps: number; weight_kg: number; rest_seconds: number | null; completed_at: string }
export interface LastPerf { reps: number; weight_kg: number }

async function uid(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  const id = data.session?.user.id
  if (!id) throw new Error('Sessão expirada. Entre de novo.')
  return id
}

export async function groupExercises(groupId: string): Promise<Exercise[]> {
  if (MOCK) return mockStore.groupExercises(groupId)
  const rows = await must<{ exercise: Exercise | null }[]>(
    supabase.from('group_exercises').select('exercise:exercises(id,name,default_sets,default_reps)').eq('group_id', groupId),
  )
  return rows.map((r) => r.exercise).filter((e): e is Exercise => !!e).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
}

/** Última série registrada de cada exercício (para pré-preencher carga e reps). */
export async function lastPerformance(exerciseIds: string[]): Promise<Record<string, LastPerf>> {
  if (MOCK) return mockStore.lastPerformance(exerciseIds)
  if (exerciseIds.length === 0) return {}
  const rows = await must<{ exercise_id: string; reps: number; weight_kg: number }[]>(
    supabase.from('workout_sets').select('exercise_id,reps,weight_kg').in('exercise_id', exerciseIds).order('completed_at', { ascending: false }).limit(400),
  )
  const out: Record<string, LastPerf> = {}
  for (const r of rows) if (!out[r.exercise_id]) out[r.exercise_id] = { reps: r.reps, weight_kg: Number(r.weight_kg) }
  return out
}

export async function activeWorkout(): Promise<Workout | null> {
  if (MOCK) return mockStore.active()
  const rows = await must<Workout[]>(
    supabase.from('workouts').select('id,muscle_group_id,muscle_group_name,started_at,finished_at').is('finished_at', null).order('started_at', { ascending: false }).limit(1),
  )
  return rows[0] ?? null
}

export async function startWorkout(groupId: string | null): Promise<Workout> {
  if (MOCK) return mockStore.start(groupId)
  return must<Workout>(
    supabase.from('workouts').insert({ profile_id: await uid(), muscle_group_id: groupId }).select('id,muscle_group_id,muscle_group_name,started_at,finished_at').single(),
  )
}

// ───────────── séries sem internet (#596) ─────────────
export const PENDING_EVENT = 'gt-pending'
export const setQueue = createQueue(
  { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) },
  () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event(PENDING_EVENT)) },
)
// insert que ignora id repetido: reenviar uma série que já tinha chegado não duplica
const sendSet = async (row: SetRow): Promise<string | null> => {
  const { error } = await supabase.from('workout_sets').upsert(row, { onConflict: 'id', ignoreDuplicates: true })
  return error ? error.message : null
}
const undoSet = async (id: string) => { await supabase.from('workout_sets').delete().eq('id', id).select('id') }
const rewriteSet = async (row: SetRow): Promise<string | null> => {
  const { error } = await supabase.from('workout_sets').update({ reps: row.reps, weight_kg: row.weight_kg }).eq('id', row.id).select('id')
  return error ? error.message : null
}
export const flushSets = (): Promise<void> => (MOCK || !setQueue.all().length ? Promise.resolve() : setQueue.flush(sendSet, undoSet, rewriteSet))

/** Corrige reps e carga de uma série já registrada (a que ainda está na fila é corrigida na fila). */
export async function updateSet(id: string, reps: number, weightKg: number): Promise<void> {
  if (MOCK) return mockStore.updateSet(id, reps, weightKg)
  if (setQueue.edit(id, reps, weightKg)) { void flushSets(); return }
  const { data, error } = await supabase.from('workout_sets').update({ reps, weight_kg: weightKg }).eq('id', id).select('id')
  if (error) throw new Error(isNetworkError(error.message) ? 'Sem internet: esta série já está no servidor, corrija quando a rede voltar.' : error.message)
  if (!data?.length) throw new Error('A série não foi encontrada no servidor.')
}

export async function workoutSets(workoutId: string): Promise<SetRow[]> {
  if (MOCK) return mockStore.sets(workoutId)
  await flushSets()
  return setQueue.merge(workoutId, await must<SetRow[]>(supabase.from('workout_sets').select('*').eq('workout_id', workoutId).order('completed_at')))
}

export async function addSet(workoutId: string, exerciseId: string, setNumber: number, reps: number, weightKg: number): Promise<SetRow> {
  if (MOCK) return mockStore.addSet(workoutId, exerciseId, setNumber, reps, weightKg)
  const row: SetRow = { id: crypto.randomUUID(), workout_id: workoutId, exercise_id: exerciseId, set_number: setNumber, reps, weight_kg: weightKg, rest_seconds: null, completed_at: new Date().toISOString() }
  // sem sinal nem tenta (na academia o pedido ficaria pendurado); com a fila ocupada, entra no fim para manter a ordem
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || setQueue.of(workoutId).length) { setQueue.add(row); void flushSets(); return row }
  const { data, error } = await supabase.from('workout_sets').insert({ id: row.id, workout_id: workoutId, exercise_id: exerciseId, set_number: setNumber, reps, weight_kg: weightKg }).select('*').single()
  if (!error) return data as SetRow
  if (!isNetworkError(error.message)) throw new Error(error.message)
  setQueue.add(row)
  return row
}

export async function deleteSet(id: string): Promise<void> {
  if (MOCK) return mockStore.deleteSet(id)
  const queued = setQueue.remove(id)
  const { error } = await supabase.from('workout_sets').delete().eq('id', id).select('id')
  // uma série que só estava na fila some mesmo sem rede
  if (error && !(queued && isNetworkError(error.message))) throw new Error(error.message)
}

export async function finishWorkout(id: string, atIso?: string): Promise<void> {
  if (MOCK) return mockStore.finish(id)
  await flushSets()
  const waiting = setQueue.of(id)
  if (waiting.length) {
    const refused = waiting.find((q) => q.error)
    throw new Error(refused ? `O servidor recusou uma série guardada (${refused.error}). Apague-a ou tente de novo.`
      : `Sem internet: ${waiting.length} ${waiting.length === 1 ? 'série está guardada' : 'séries estão guardadas'} neste aparelho. Finalize quando a rede voltar.`)
  }
  await must(supabase.from('workouts').update({ finished_at: atIso ?? new Date().toISOString() }).eq('id', id).select('id'))
}

export async function deleteWorkout(id: string): Promise<void> {
  if (MOCK) return mockStore.deleteWorkout(id)
  await must(supabase.from('workouts').delete().eq('id', id).select('id'))
  setQueue.dropWorkout(id)
}

// ───────────── histórico e grupos ─────────────
export interface HistSet { id: string; reps: number; weight_kg: number; set_number: number; completed_at: string; exercise: { name: string } | null }
export interface HistItem extends Workout { sets: HistSet[] }

/** Histórico de treinos. Séries marcadas como aquecimento ficam de fora (não contam em volume, recordes nem análises), a não ser com [keepWarmups]. */
export async function loadHistory(opts: { keepWarmups?: boolean } = {}): Promise<HistItem[]> {
  const items = await loadHistoryRaw()
  if (opts.keepWarmups) return items
  const flags = loadFlags()
  if (Object.keys(flags).length === 0) return items
  return items.map((w) => ({ ...w, sets: w.sets.filter((s) => countsForStats(s.id, flags)) }))
}

async function loadHistoryRaw(): Promise<HistItem[]> {
  if (MOCK) return mockStore.history()
  const rows = await must<(Workout & { workout_sets: (Omit<HistSet, 'exercise'> & { exercise: { name: string } | null })[] })[]>(
    supabase
      .from('workouts')
      .select('id,muscle_group_id,muscle_group_name,started_at,finished_at,workout_sets(id,reps,weight_kg,set_number,completed_at,exercise:exercises(name))')
      .not('finished_at', 'is', null)
      .order('started_at', { ascending: false })
      .limit(300),
  )
  return rows.map(({ workout_sets, ...w }) => ({ ...w, sets: workout_sets ?? [] }))
}

/** Quantos exercícios há em cada grupo. */
export async function groupCounts(): Promise<Record<string, number>> {
  if (MOCK) return mockStore.counts()
  const rows = await must<{ group_id: string }[]>(supabase.from('group_exercises').select('group_id'))
  const out: Record<string, number> = {}
  for (const r of rows) out[r.group_id] = (out[r.group_id] ?? 0) + 1
  return out
}

export async function createGroup(name: string, color: string): Promise<Group> {
  if (MOCK) return mockStore.createGroup(name, color)
  // O id nasce no cliente: INSERT ... RETURNING pode ser barrado pela RLS (mesma regra do app Android).
  const id = crypto.randomUUID()
  await must(supabase.from('muscle_groups').insert({ id, profile_id: await uid(), name: name.trim(), color_hex: color }))
  return { id, name: name.trim(), color_hex: color }
}

export async function deleteGroup(id: string): Promise<void> {
  if (MOCK) return mockStore.deleteGroup(id)
  await must(supabase.from('muscle_groups').delete().eq('id', id).select('id'))
}

/** Liga um exercício ao grupo; reaproveita o que já existe com o mesmo nome (nome é único por usuário). */
export async function addExerciseToGroup(groupId: string, name: string, sets: number, reps: number): Promise<void> {
  if (MOCK) return mockStore.addExercise(groupId, name, sets, reps)
  const profile_id = await uid()
  const clean = name.trim()
  const found = await must<{ id: string }[]>(supabase.from('exercises').select('id').eq('name', clean).limit(1))
  let exerciseId = found[0]?.id
  if (!exerciseId) {
    exerciseId = crypto.randomUUID()
    await must(supabase.from('exercises').insert({ id: exerciseId, profile_id, name: clean, default_sets: sets, default_reps: reps }))
  }
  await must(supabase.from('group_exercises').upsert({ group_id: groupId, exercise_id: exerciseId, profile_id }, { onConflict: 'group_id,exercise_id', ignoreDuplicates: true }))
}

export async function removeFromGroup(groupId: string, exerciseId: string): Promise<void> {
  if (MOCK) return mockStore.removeFromGroup(groupId, exerciseId)
  await must(supabase.from('group_exercises').delete().eq('group_id', groupId).eq('exercise_id', exerciseId).select('group_id'))
}

export const GOAL_MIN = 1
export const GOAL_MAX = 7
export const clampGoal = (n: number) => Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(n)))

/** Meta semanal de treinos (1 a 7), a mesma do app Android (profiles.weekly_goal). */
export async function setWeeklyGoal(goal: number): Promise<number> {
  const g = clampGoal(goal)
  if (MOCK) { mockStore.setGoal(g); return g }
  await must(supabase.from('profiles').update({ weekly_goal: g }).eq("id", await uid()).select("id"))
  return g
}

// ───────────── anotação do treino (workouts.notes, a mesma do Android) ─────────────
export const NOTES_MAX = 500
const mockNotes = new Map<string, string>()

/** Lida à parte da lista (sob demanda), para um problema nesta coluna nunca derrubar o Histórico. */
export async function loadWorkoutNote(id: string): Promise<string> {
  if (MOCK) return mockNotes.get(id) ?? ''
  const rows = await must<{ notes: string | null }[]>(supabase.from('workouts').select('notes').eq('id', id).limit(1))
  return rows[0]?.notes ?? ''
}

export async function saveWorkoutNote(id: string, note: string): Promise<void> {
  const text = note.trim().slice(0, NOTES_MAX)
  if (MOCK) { mockNotes.set(id, text); return }
  await must(supabase.from('workouts').update({ notes: text === '' ? null : text }).eq('id', id).select('id'))
}
