import { useEffect, useState } from 'react'
import { groupExercises, lastPerformance, type Group } from '../data'
import { groupTurns, nextProgression } from '../insights'
import { formatKg, prettyGroupName } from '../rules'
import { loadPhase, phaseTargetReps, type TemplateEntry } from '../training'

interface Line { id: string; name: string; sets: number; reps: number; kg: number | null }

/** Treino do dia (#854): o grupo que está há mais tempo parado, já com as cargas sugeridas. */
export function DayPlan({ groups, workouts, onStart }: {
  groups: Group[]; workouts: { muscle_group_id: string | null; started_at: string }[]
  onStart: (groupId: string, entries: Record<string, TemplateEntry>) => void
}) {
  const [at, setAt] = useState(0)
  const [lines, setLines] = useState<{ group: string; list: Line[] } | null>(null)
  const turns = groupTurns(groups.map((g) => g.id), workouts)
  const turn = turns[at % Math.max(1, turns.length)]
  const group = groups.find((g) => g.id === turn?.id)

  useEffect(() => {
    if (!group) return
    let live = true
    void (async () => {
      const ex = await groupExercises(group.id)
      const last = await lastPerformance(ex.map((e) => e.id))
      const list = ex.map((e) => {
        const target = phaseTargetReps(loadPhase(), e.default_reps)
        const l = last[e.id]
        const p = l ? nextProgression({ kg: l.weight_kg, reps: l.reps }, target) : null
        return { id: e.id, name: e.name, sets: e.default_sets, reps: p?.reps ?? target, kg: p?.kg ?? null }
      })
      if (live) setLines({ group: group.id, list })
    })().catch(() => { /* sem a prévia, a lista de grupos continua ali */ })
    return () => { live = false }
  }, [group?.id])

  if (!group || !lines || lines.group !== group.id || lines.list.length === 0) return null
  return (
    <section className="card day-plan" aria-label="Treino do dia">
      <div className="label">Treino do dia</div>
      <b style={{ display: 'block', fontSize: '1.2rem' }}>{prettyGroupName(group.name)}</b>
      <span className="muted">{turn.days === null ? 'Ainda não treinado' : turn.days === 0 ? 'Treinado hoje' : `Há ${turn.days} ${turn.days === 1 ? 'dia' : 'dias'} sem treinar`}</span>
      <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 12px' }}>
        {lines.list.map((l) => (
          <li key={l.id} className="row" style={{ padding: '3px 0' }}>
            <span className="grow">{l.name}</span>
            <span className="num muted">{l.sets}×{l.reps}{l.kg !== null && ` · ${formatKg(l.kg)} kg`}</span>
          </li>
        ))}
      </ul>
      <div className="row">
        <button className="btn primary grow" onClick={() => onStart(group.id, Object.fromEntries(lines.list.filter((l) => l.kg !== null).map((l) => [l.id, { kg: l.kg!, reps: l.reps }])))}>Começar este</button>
        {turns.length > 1 && <button className="btn" onClick={() => setAt((n) => n + 1)}>Trocar</button>}
      </div>
    </section>
  )
}
