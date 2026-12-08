import { describe, expect, it } from 'vitest'
import { groupTurns } from './insights'

describe('treino do dia', () => {
  it('nunca treinado vem primeiro, depois o mais antigo', () => {
    const now = Date.parse('2026-12-08T12:00:00Z')
    const turns = groupTurns(['a', 'b', 'c'], [
      { muscle_group_id: 'a', started_at: '2026-12-07T12:00:00Z' },
      { muscle_group_id: 'b', started_at: '2026-12-01T12:00:00Z' },
      { muscle_group_id: 'a', started_at: '2026-11-01T12:00:00Z' },
    ], now)
    expect(turns).toEqual([{ id: 'c', days: null }, { id: 'b', days: 7 }, { id: 'a', days: 1 }])
  })
})
