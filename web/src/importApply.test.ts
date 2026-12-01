// Gravação da planilha com um banco falso: não repete, não deixa treino pela metade e desfaz.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseWorkoutCsv } from './importCsv'

type Row = Record<string, unknown>
const db = { exercises: [] as Row[], workouts: [] as Row[], workout_sets: [] as Row[], failSets: false, failDelete: false }
function table(name: 'exercises' | 'workouts' | 'workout_sets') {
  let run: () => { data: unknown; error: { message: string } | null } = () => ({ data: db[name], error: null })
  const api: Record<string, unknown> = {}
  api.insert = (rows: Row[]) => { run = () => { if (name === 'workout_sets' && db.failSets) return { data: null, error: { message: 'recusado' } }; db[name].push(...rows); return { data: null, error: null } }; return api }
  api.delete = () => { run = () => ({ data: [], error: null }); return { ...api, in: (_: string, ids: string[]) => { run = () => { if (db.failDelete) return { data: null, error: { message: 'sem rede' } }; db.workouts = db.workouts.filter((w) => !ids.includes(w.id as string)); db.workout_sets = db.workout_sets.filter((s) => !ids.includes(s.workout_id as string)); return { data: [], error: null } }; return api } } }
  for (const m of ['select', 'gte', 'lte', 'order', 'range', 'limit']) api[m] = () => api
  api.then = (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, no)
  return api
}
vi.mock('./supabase', () => ({ MOCK: false, supabase: { from: table, auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) } } }))

const csv = [
  'title,start_time,end_time,exercise_title,set_type,weight_kg,reps',
  'A,"1 Jan 2025, 10:00","1 Jan 2025, 11:00",Supino Reto,warmup,20,12',
  'A,"1 Jan 2025, 10:00","1 Jan 2025, 11:00",Supino Reto,normal,60,8',
  'A,"1 Jan 2025, 10:00","1 Jan 2025, 11:00",Remada,normal,40,10',
  'B,"2 Jan 2025, 10:00","2 Jan 2025, 11:00",remada,normal,42,10',
].join('\n')

describe('gravar a planilha', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) })
    db.exercises = [{ id: 'e1', name: 'Supino reto' }]; db.workouts = []; db.workout_sets = []; db.failSets = false; db.failDelete = false
  })

  it('junta com o que existe, cria um só para o mesmo nome, numera as séries e não repete', async () => {
    const { autoMatch, importWorkouts, lastImport, undoImport } = await import('./importApply')
    const file = parseWorkoutCsv(csv)
    const match = autoMatch(file, db.exercises as { id: string; name: string }[])
    expect(match['Supino Reto']).toBe('e1')
    const r = await importWorkouts(file, match)
    expect(r).toMatchObject({ workouts: 2, sets: 4, exercises: 1, repeated: 0, error: null })
    expect(db.workout_sets.filter((s) => s.exercise_id === 'e1').map((s) => s.set_number)).toEqual([1, 2])
    for (const s of db.workout_sets) {
      const w = db.workouts.find((x) => x.id === s.workout_id)!
      expect(Date.parse(s.completed_at as string)).toBeGreaterThan(Date.parse(w.started_at as string))
      expect(Date.parse(s.completed_at as string)).toBeLessThan(Date.parse(w.finished_at as string))
    }
    expect(await importWorkouts(file, match)).toMatchObject({ workouts: 0, repeated: 2 })
    expect(db.workouts).toHaveLength(2)
    expect(lastImport()).toHaveLength(2)
    expect(await undoImport()).toBe(2)
    expect(db.workouts).toHaveLength(0)
    expect(lastImport()).toEqual([])
  })

  it('se as séries forem recusadas, não sobra treino vazio', async () => {
    const { importWorkouts } = await import('./importApply')
    db.failSets = true
    const r = await importWorkouts(parseWorkoutCsv(csv), {})
    expect(r).toMatchObject({ workouts: 0, error: 'recusado' })
    expect(db.workouts).toHaveLength(0)
  })

  it('se nem a limpeza passar, os treinos pela metade continuam podendo ser desfeitos', async () => {
    const { importWorkouts, lastImport, undoImport } = await import('./importApply')
    db.failSets = true; db.failDelete = true
    const r = await importWorkouts(parseWorkoutCsv(csv), {})
    expect(r.error).toMatch(/incompletos/)
    expect(lastImport()).toHaveLength(2)
    db.failDelete = false
    await undoImport()
    expect(db.workouts).toHaveLength(0)
  })
})
