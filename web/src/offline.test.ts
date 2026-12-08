import { describe, expect, it } from 'vitest'
import { createQueue, isNetworkError, type Store } from './offline'
import type { SetRow } from './data'

const mem = (): Store => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) } }
const row = (id: string, workout = 'w1', at = `2026-11-30T10:0${id.slice(-1)}:00Z`): SetRow =>
  ({ id, workout_id: workout, exercise_id: 'e1', set_number: 1, reps: 10, weight_kg: 50, rest_seconds: null, completed_at: at })

describe('fila de séries sem internet', () => {
  it('reconhece erro de rede nos navegadores', () => {
    for (const m of ['TypeError: Failed to fetch', 'TypeError: Load failed', 'NetworkError when attempting to fetch resource.']) expect(isNetworkError(m)).toBe(true)
    expect(isNetworkError('new row violates row-level security policy')).toBe(false)
  })

  it('envia em ordem e esvazia', async () => {
    const q = createQueue(mem()); q.add(row('s1')); q.add(row('s2'))
    const sent: string[] = []
    await q.flush(async (r) => { sent.push(r.id); return null })
    expect(sent).toEqual(['s1', 's2']); expect(q.all()).toEqual([])
  })

  it('sem rede para na primeira e não perde nada', async () => {
    const q = createQueue(mem()); q.add(row('s1')); q.add(row('s2'))
    let calls = 0
    await q.flush(async () => { calls++; return 'TypeError: Failed to fetch' })
    expect(calls).toBe(1); expect(q.all().map((x) => x.id)).toEqual(['s1', 's2'])
    await q.flush(async () => { throw new TypeError('Failed to fetch') })
    expect(q.all()).toHaveLength(2)
  })

  it('recusa do servidor fica guardada com o motivo e não trava as outras; o motivo não é reenviado', async () => {
    const q = createQueue(mem()); q.add(row('s1')); q.add(row('s2'))
    await q.flush(async (r) => (r.id === 's1' ? 'violates row-level security' : null))
    expect(q.all()).toMatchObject([{ id: 's1', error: 'violates row-level security' }])
    let seen: object = {}
    await q.flush(async (r) => { seen = r; return null })
    expect(seen).not.toHaveProperty('error'); expect(q.all()).toEqual([])
  })

  it('junta com o servidor sem repetir, fila no fim, só do treino pedido', () => {
    const q = createQueue(mem()); q.add(row('s2')); q.add(row('s3')); q.add(row('x9', 'w2'))
    expect(q.merge('w1', [row('s1'), row('s3')]).map((x) => x.id)).toEqual(['s1', 's3', 's2'])
    q.dropWorkout('w1'); expect(q.all().map((x) => x.id)).toEqual(['x9'])
    expect(q.remove('x9')).toBe(true); expect(q.remove('x9')).toBe(false)
  })

  it('duas chamadas de envio ao mesmo tempo mandam cada série uma vez', async () => {
    const q = createQueue(mem()); q.add(row('s1'))
    let calls = 0
    const send = async () => { calls++; await new Promise((r) => setTimeout(r, 5)); return null }
    await Promise.all([q.flush(send), q.flush(send)])
    expect(calls).toBe(1)
  })

  it('série apagada durante o envio não volta: não é enviada, ou é desfeita no servidor', async () => {
    const q = createQueue(mem()); q.add(row('s1')); q.add(row('s2'))
    const sent: string[] = [], undone: string[] = []
    await q.flush(async (r) => { sent.push(r.id); q.remove('s1'); q.remove('s2'); return null }, async (id) => { undone.push(id) })
    expect(sent).toEqual(['s1']); expect(undone).toEqual(['s1']); expect(q.all()).toEqual([])
  })

  it('armazenamento estragado vira fila vazia', () => {
    const s = mem(); s.setItem('gt-queue-sets', '{oi'); expect(createQueue(s).all()).toEqual([])
  })
})

describe('corrigir uma série que ainda está na fila (#848)', () => {
  it('envia os valores novos e grava por cima, porque o envio ignora id repetido', async () => {
    const q = createQueue(mem()); q.add(row('s1'))
    expect(q.edit('s1', 8, 55)).toMatchObject({ reps: 8, weight_kg: 55 })
    expect(q.edit('nao-existe', 1, 1)).toBeNull()
    const sent: SetRow[] = [], written: SetRow[] = []
    await q.flush(async (r) => { sent.push(r); return null }, undefined, async (r) => { written.push(r); return null })
    expect(sent[0]).toMatchObject({ reps: 8, weight_kg: 55 }); expect(sent[0]).not.toHaveProperty('edited')
    expect(written).toHaveLength(1); expect(q.all()).toEqual([])
  })

  it('não perde a correção feita enquanto a série ou a correção anterior viajam', async () => {
    const q = createQueue(mem()); q.add(row('s1'))
    const written: number[] = []
    await q.flush(async () => { q.edit('s1', 7, 50); return null }, undefined, async (r) => { written.push(r.reps); if (r.reps === 7) q.edit('s1', 6, 50); return null })
    expect(written).toEqual([7, 6]); expect(q.all()).toEqual([])
  })

  it('se a gravação por cima falhar por rede, a série continua guardada', async () => {
    const q = createQueue(mem()); q.add(row('s1')); q.edit('s1', 9, 50)
    await q.flush(async () => null, undefined, async () => 'TypeError: Failed to fetch')
    expect(q.all()).toHaveLength(1); expect(q.all()[0]).toMatchObject({ reps: 9, edited: true })
  })
})
