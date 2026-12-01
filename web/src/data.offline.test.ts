// A camada de dados com a rede caindo: a série é guardada, aparece no treino, impede finalizar e sobe uma vez só.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const server = { online: true, sets: [] as Record<string, unknown>[], finished: false }
const down = { data: null, error: { message: 'TypeError: Failed to fetch' } }
function table(name: string) {
  let pending: (() => { data: unknown; error: { message: string } | null }) | null = null
  const api: Record<string, unknown> = {}
  const chain = (fn?: () => void) => { fn?.(); return api }
  api.insert = (row: Record<string, unknown>) => chain(() => { pending = () => { server.sets.push(row); return { data: row, error: null } } })
  api.upsert = (row: Record<string, unknown>) => chain(() => { pending = () => { if (!server.sets.some((s) => s.id === row.id)) server.sets.push(row); return { data: null, error: null } } })
  api.update = () => chain(() => { pending = () => { server.finished = true; return { data: [], error: null } } })
  api.delete = () => chain(() => { pending = () => ({ data: [], error: null }) })
  api.select = () => chain(() => { pending ??= () => ({ data: name === 'workout_sets' ? [...server.sets] : [], error: null }) })
  api.eq = () => api; api.order = () => api; api.single = () => api
  api.then = (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(server.online ? pending!() : down).then(ok, no)
  return api
}
vi.mock('./supabase', () => ({ MOCK: false, supabase: { from: table } }))

describe('séries com a rede caindo', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) })
    server.online = true; server.sets = []; server.finished = false
  })

  it('guarda sem rede, mostra no treino, segura o fim e envia uma vez', async () => {
    const data = await import('./data')
    const a = await data.addSet('w1', 'e1', 1, 10, 50)
    server.online = false
    const b = await data.addSet('w1', 'e1', 2, 8, 55)
    expect(server.sets.map((s) => s.id)).toEqual([a.id])
    expect(data.setQueue.of('w1').map((s) => s.id)).toEqual([b.id])
    await expect(data.finishWorkout('w1')).rejects.toThrow(/Sem internet: 1 série/)
    expect(server.finished).toBe(false)
    server.online = true
    const seen = await data.workoutSets('w1') // abrir o treino tenta enviar antes
    expect(seen.map((s) => s.id)).toEqual([a.id, b.id])
    expect(server.sets).toHaveLength(2)
    expect(data.setQueue.all()).toEqual([])
    await data.finishWorkout('w1')
    expect(server.finished).toBe(true)
  })

  it('apaga sem rede uma série que só estava na fila', async () => {
    const data = await import('./data')
    server.online = false
    const s = await data.addSet('w2', 'e1', 1, 10, 20)
    await data.deleteSet(s.id)
    expect(data.setQueue.all()).toEqual([])
    await expect(data.deleteSet('veio-do-servidor')).rejects.toThrow(/Failed to fetch/)
  })
})
