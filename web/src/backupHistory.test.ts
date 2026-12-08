import { describe, expect, it } from 'vitest'
import { historyFromBackup } from './backupHistory'

const file = (p: object) => JSON.stringify({ app: 'GymTracker', version: 1, groups: [], exercises: [], workouts: [], sets: [], ...p })

describe('histórico de um backup', () => {
  it('lê o arquivo do app Android, ordena as séries e ignora treino vazio', () => {
    const f = historyFromBackup(file({
      groups: [{ id: 'g', name: 'Peito' }],
      exercises: [{ id: 'e', name: 'Supino reto' }],
      workouts: [
        { id: 'w1', muscle_group_id: 'g', started_at: '2026-12-01T10:00:00+00:00', finished_at: '2026-12-01T11:00:00+00:00', notes: 'bom' },
        { id: 'vazio', started_at: '2026-12-03T10:00:00+00:00' },
      ],
      sets: [
        { exercise_id: 'e', set_number: 2, reps: 8, weight_kg: 62.5, completed_at: '2026-12-01T10:20:00+00:00', workouts: { id: 'w1' } },
        { exercise_id: 'e', set_number: 1, reps: 10, weight_kg: 60, completed_at: '2026-12-01T10:10:00+00:00', workouts: { id: 'w1' } },
        { exercise_id: 'sumiu', set_number: 1, reps: 10, weight_kg: 20, workouts: { id: 'w1' } },
      ],
    }))
    expect([f.source, f.unit, f.skipped, f.workouts.length]).toEqual(['GymTracker', 'kg', 1, 1])
    expect(f.workouts[0]).toMatchObject({ group: 'Peito', title: 'bom' })
    expect(f.workouts[0].sets.map((s) => s.reps)).toEqual([10, 8])
  })

  it('lê o arquivo da web e estima o fim quando falta', () => {
    const f = historyFromBackup(file({
      workouts: [{ id: 'w', started_at: '2026-12-01T10:00:00Z', finished_at: null }],
      sets: [{ workout_id: 'w', exercise: 'Remada', set_number: 1, reps: 10, weight_kg: 40, completed_at: '2026-12-01T10:05:00Z' }],
    }))
    expect(Date.parse(f.workouts[0].finishedAt) - Date.parse(f.workouts[0].startedAt)).toBe(180_000)
    expect(f.workouts[0].group).toBeUndefined()
  })

  it('recusa outro arquivo', () => {
    expect(() => historyFromBackup('a,b')).toThrow(/JSON/)
    expect(() => historyFromBackup('{"app":"x"}')).toThrow(/não é um backup/)
    expect(() => historyFromBackup(file({}))).toThrow(/não tem treinos/)
  })
})
