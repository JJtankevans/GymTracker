// Paridade web x Android (#532): as mesmas entradas passam pelas regras daqui e pelas do :shared.
// A resposta combinada fica em docs/paridade/casos.json; o teste em Kotlin é gerado a partir dela.
// Mudou uma regra de propósito? Rode `GERAR_PARIDADE=1 npx vitest run src/parity.test.ts`, depois os testes do :shared.
import { describe, expect, it } from 'vitest'
// @ts-ignore: só o teste lê e escreve arquivos
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { longestStreak, weeksMeetingGoal } from './achievements'
import { CATALOG } from './catalog'
import { bandRecords, equipmentSets, estimateKcal, fatigued, imbalances, intensityByWeek, needsDeload, plateaus, variationsFor } from './insights'
import { estimateOneRepMax, loadForReps, realDurationMinutes, staleEndsAt, streakDays, suggestNextGroup } from './rules'
import { levelFor, liftFor, type Lift, type Sex } from './strength'
import { groupLabel, nextInRound, supersetGroups } from './superset'
import { platesFor, repMaxTable, warmupFor } from './tools'
import { fatigueWeeks, weeklyTutByMuscle } from './training'
import { energyCompare, type WellnessMap } from './wellness'
import type { Tempo } from './tempo'

declare const process: { env: Record<string, string | undefined> }
const JSON_FILE = new URL('../../docs/paridade/casos.json', import.meta.url)
const KOTLIN_FILE = new URL('../../shared/src/commonTest/kotlin/com/vitoroliveira/gymtracker/presentation/ParidadeWebTest.kt', import.meta.url)

const g = (kg: number) => Math.round(kg * 1000) // gramas: sem diferença de formatação de decimais entre as linguagens
interface Case { call: string; expected: string }

function cases(): Record<string, Case[]> {
  const loads = [0, 10, 20, 22, 22.5, 23, 25, 30, 32.5, 40, 47.5, 60, 69.8, 70, 72.5, 87.5, 100, 101, 102.5, 140, 180, 220.75]
  const bars = [20, 15, 10]
  const names = [...new Set([
    ...CATALOG.flatMap((e) => [e.name, ...(e.aliases ?? [])]), ...CATALOG.slice(0, 20).map((e) => e.name.toUpperCase()),
    'Bench Press (Barbell)', 'Incline Dumbbell Press', 'Squat', 'Bulgarian Split Squat', 'Front Squat', 'Romanian Deadlift', 'Deadlift (Barbell)', 'Overhead Press', 'Desenvolvimento Militar', 'Agachamento Búlgaro', 'Terra Sumô', 'Supino com Halteres', 'Exercício inventado',
  ])]
  const q = (s: string) => JSON.stringify(s).replace(/\$/g, '\\$')
  const d = (n: number) => (Number.isInteger(n) ? `${n}.0` : String(n))
  // números "ao acaso" com semente fixa: os mesmos casos sempre
  let seed = 7
  const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n }
  const NOW = Date.parse('2026-06-15T15:00:00Z'), DAY = 86400000
  const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z')
  const list = (items: string[]) => (items.length ? `listOf(${items.join(', ')})` : 'emptyList()')
  const some = ['Supino Reto com Barra', 'Supino Sentado', 'Puxada Alta', 'Remada Baixa na Polia', 'Elevação Lateral', 'Fly', 'Levantamento Terra', 'Agachamento Livre', 'Cadeira Extensora', 'Mesa Flexora', 'Rosca Direta com Barra', 'Exercício inventado', ...CATALOG.filter((_, i) => i % 7 === 0).map((e) => e.name)]
  const series = (count: number) => Array.from({ length: count }, () => ({ exercise: some[rnd(some.length)], reps: rnd(13), kg: rnd(5) * 20, at: iso(NOW - rnd(70) * DAY - rnd(86000) * 1000) }))
  const points = (l: ReturnType<typeof series>) => list(l.map((s) => `s(${q(s.exercise)}, ${s.reps}, ${d(s.kg)}, ${q(s.at)})`))
  const dates = () => Array.from({ length: rnd(14) }, () => NOW - rnd(24) * DAY)
  const ymd = (ms: number) => iso(ms).slice(0, 10)
  const local = (ms: number) => new Date(ymd(ms) + 'T12:00:00')
  const kdates = (l: number[]) => list(l.map((x) => `dia(${q(ymd(x))})`))
  const sets = Array.from({ length: 12 }, () => series(5 + rnd(60)))
  const days = Array.from({ length: 25 }, dates)
  const durations = Array.from({ length: 40 }, () => {
    const start = NOW - rnd(100) * 3600000
    let t = start
    const times = Array.from({ length: rnd(7) }, () => (t += (1 + rnd(rnd(4) === 0 ? 200 : 20)) * 60000 + rnd(60) * 1000))
    const recorded = rnd(3) === 0 ? null : rnd(2) === 0 ? 1 + rnd(200) : 241 + rnd(2000)
    return { recorded, start: iso(start), times: times.map(iso) }
  })
  const rotations = Array.from({ length: 25 }, () => {
    const groups = Array.from({ length: 1 + rnd(4) }, (_, i) => `g${i}`)
    const history = Array.from({ length: rnd(8) }, () => ({ group: `g${rnd(5)}`, at: iso(NOW - rnd(1000) * 3600000) }))
    return { groups, history }
  })
  // metade com as 4 últimas semanas mais pesadas (pede descarga), metade ao acaso
  const volumes = Array.from({ length: 40 }, (_, k) => { const base = 800 + rnd(400), n = 6 + rnd(8); return Array.from({ length: n }, (_, i) => (rnd(15) === 0 ? 0 : base + rnd(200) + ((k % 2 ? i >= n - 4 : rnd(2) === 0) ? 400 + rnd(300) : 0))) })
  const rounds = Array.from({ length: 30 }, () => {
    const ids = Array.from({ length: 1 + rnd(6) }, (_, i) => `e${i}`)
    return { ids, links: ids.filter(() => rnd(2) === 0), at: ids[rnd(ids.length)] }
  })
  // esforço, sono e fadiga: horários ao meio-dia (UTC) para o dia ser o mesmo em qualquer fuso do computador
  const efforts = Array.from({ length: 30 }, (_, k) => {
    const workouts = Array.from({ length: 1 + rnd(14) }, (_, w) => {
      const at = Date.parse('2026-06-15T12:00:00Z') - rnd(45) * DAY
      return { id: `w${w}`, at, sets: Array.from({ length: 1 + rnd(5) }, (_, i) => ({ id: `s${w}-${i}`, exercise: some[rnd(some.length)], reps: 1 + rnd(12), kg: rnd(5) * 20, rpe: rnd(3) === 0 ? 0 : (k % 3 === 0 ? 9 : 6) + rnd(k % 3 === 0 ? 2 : 5), tempo: rnd(2) === 0 ? null : [1 + rnd(3), rnd(2), 1 + rnd(2), rnd(2)] as Tempo })) }
    })
    const wellness: WellnessMap = {}
    for (let i = 0; i < 20; i++) wellness[ymd(Date.parse('2026-06-15T12:00:00Z') - rnd(45) * DAY)] = { sleepH: rnd(4) === 0 ? undefined : 5 + rnd(5), energy: rnd(4) === 0 ? undefined : 1 + rnd(5) }
    return { workouts, wellness }
  })
  const hist = (e: (typeof efforts)[number]) => e.workouts.map((w) => ({ id: w.id, started_at: iso(w.at), sets: w.sets.map((x) => ({ id: x.id, reps: x.reps, weight_kg: x.kg, completed_at: iso(w.at), exercise: { name: x.exercise } })) })) as never
  const rpeMap = (e: (typeof efforts)[number]) => Object.fromEntries(e.workouts.flatMap((w) => w.sets.filter((x) => x.rpe).map((x) => [x.id, x.rpe])))
  const ksets = (e: (typeof efforts)[number]) => list(e.workouts.flatMap((w) => w.sets.map((x) => `t(${q(w.id)}, ${q(x.id)}, ${q(x.exercise)}, ${x.reps}, ${d(x.kg)}, ${q(iso(w.at))})`)))
  const krpe = (e: (typeof efforts)[number]) => { const m = Object.entries(rpeMap(e)); return m.length ? `mapOf(${m.map(([id, v]) => `${q(id)} to ${v}`).join(', ')})` : 'emptyMap()' }
  const kwell = (e: (typeof efforts)[number]) => `mapOf(${Object.entries(e.wellness).map(([day, w]) => `dia(${q(day)}) to Wellness(${w.sleepH ?? null}, ${w.energy ?? null})`).join(', ')})`
  const ktempo = (e: (typeof efforts)[number]) => { const m = e.workouts.flatMap((w) => w.sets.filter((x) => x.tempo).map((x) => `${q(x.id)} to listOf(${x.tempo!.join(', ')})`)); return m.length ? `mapOf(${m.join(', ')})` : 'emptyMap()' }
  const effortNow = new Date('2026-06-15T15:00:00Z')
  const opt = (x: number | null) => (x === null ? '-' : String(g(x)))
  return {
    intensidade: efforts.map((e) => { const w = intensityByWeek(hist(e), rpeMap(e), effortNow); return { call: `intensidade(${ksets(e)}, ${krpe(e)})`, expected: w.map((x) => `${opt(x.avgRpe)}:${x.rated}:${x.hard}`).join(';') + '|' + fatigued(w) } }),
    fadiga: efforts.map((e) => ({ call: `fadiga(${ksets(e)}, ${krpe(e)}, ${kwell(e)})`, expected: fatigueWeeks(hist(e), rpeMap(e), e.wellness, effortNow).map((x) => `${opt(x.avgRpe)}:${opt(x.avgSleep)}:${opt(x.avgEnergy)}:${x.score ?? '-'}`).join(';') })),
    energia: efforts.map((e) => { const r = energyCompare(hist(e), e.wellness); return { call: `energia(${ksets(e)}, ${kwell(e)})`, expected: r ? `${r.highDays}:${r.lowDays}:${g(r.highVolumeKg)}:${g(r.lowVolumeKg)}` : '-' } }),
    tensao: efforts.map((e) => { const tempos = new Map(e.workouts.flatMap((w) => w.sets.map((x) => [x.id, x.tempo]))); return { call: `tensao(${ksets(e)}, ${ktempo(e)})`, expected: weeklyTutByMuscle(hist(e), (id) => tempos.get(id) ?? null, {}, effortNow.getTime()).map((x) => `${x.muscle ?? '-'}:${x.seconds}`).join(';') } }),
    recordesPorFaixa: sets.map((l) => ({ call: `recordesPorFaixa(${points(l)})`, expected: bandRecords(l).map((r) => `${r.exercise}:${r.band}:${g(r.kg)}:${Date.parse(r.at)}`).sort().join(';') })),
    calorias: [0, 1, 17, 45, 60, 90.5, 180].flatMap((m) => [48, 70.5, 101].map((kg) => ({ call: `calorias(${d(m)}, ${d(kg)})`, expected: String(estimateKcal(m, kg)) }))),
    superserie: rounds.map((c) => { const groups = supersetGroups(c.ids, Object.fromEntries(c.links.map((id) => [id, true]))); return { call: `superserie(${list(c.ids.map(q))}, ${c.links.length ? `setOf(${c.links.map(q).join(', ')})` : 'emptySet()'}, ${q(c.at)})`, expected: `${groups.map((x) => x.join('+')).join(',')}|${nextInRound(groups, c.at) ?? '-'}|${groups.map((x) => groupLabel(x.length) ?? '-').join(',')}` } }),
    desequilibrio: sets.map((l) => ({ call: `desequilibrio(${points(l)})`, expected: imbalances(l, NOW).map((x) => `${x.setsA}/${x.setsB}/${x.warn}`).join(';') })),
    plato: sets.map((l) => ({ call: `plato(${points(l)})`, expected: plateaus(l, NOW).map((p) => `${p.exercise}:${p.weeks}:${g(p.bestOneRm)}`).sort().join(';') })),
    descarga: volumes.map((v) => ({ call: `descarga(${list(v.map(d))})`, expected: String(needsDeload(v)) })),
    sequencia: days.map((l) => ({ call: `sequencia(${kdates(l)})`, expected: `${streakDays(l.map((x) => ({ id: 'w', muscle_group_id: null, started_at: local(x).toISOString(), finished_at: local(x).toISOString() })), local(NOW))}|${longestStreak(l.map(local))}|${weeksMeetingGoal(l.map(local), 2)}` })),
    duracao: durations.map((c) => ({ call: `duracao(${c.recorded === null ? 'null' : c.recorded + 'L'}, ${q(c.start)}, ${list(c.times.map(q))})`, expected: String(realDurationMinutes(c.recorded, c.start, c.times)) })),
    // "agora" de 0 a 3 horas depois da última atividade: pega os dois lados do limite de 1 h
    esquecido: durations.map((c) => { const now = Date.parse(c.times.length ? c.times[c.times.length - 1] : c.start) + rnd(181) * 60000; const end = staleEndsAt(c.start, c.times, now); return { call: `esquecido(${q(c.start)}, ${list(c.times.map(q))}, ${q(iso(now))})`, expected: end === null ? 'segue' : c.times.length ? `fim:${Date.parse(end)}` : 'apaga' } }),
    proximo: rotations.map((c) => ({ call: `proximo(${list(c.groups.map(q))}, ${list(c.history.map((h) => `${q(h.group)} to ${q(h.at)}`))})`, expected: suggestNextGroup(c.groups.map((id) => ({ id, name: id })), c.history.map((h) => ({ id: 'w', muscle_group_id: h.group, started_at: h.at, finished_at: h.at }))) ?? '-' })),
    aquecimento: bars.flatMap((bar) => loads.map((w) => ({ call: `aquecimento(${d(w)}, ${d(bar)})`, expected: warmupFor(w, bar).map((s) => `${g(s.kg)}x${s.reps}`).join(';') }))),
    anilhas: bars.flatMap((bar) => loads.filter((w) => w >= bar).map((w) => { const p = platesFor(w, bar); return { call: `anilhas(${d(w)}, ${d(bar)})`, expected: `${p.perSide.flatMap((x) => Array(x.count).fill(g(x.plate))).join(',')}|${g(p.achieved)}|${g(p.missing)}` } })),
    tabela: [1, 37.5, 60, 100, 142.5].map((w) => ({ call: `tabela(${d(w)})`, expected: repMaxTable(w).map((r) => `${r.reps}:${g(r.kg)}:${r.percent}`).join(';') })),
    umRm: [0, 40, 62.5, 100].flatMap((w) => [1, 2, 5, 8, 12, 30].map((r) => ({ call: `umRm(${d(w)}, ${r})`, expected: `${g(estimateOneRepMax(w, r))}|${g(loadForReps(w, r))}` }))),
    levantamento: names.map((n) => ({ call: `levantamento(${q(n)})`, expected: liftFor(n) ?? '-' })),
    nivel: (['BENCH', 'SQUAT', 'DEADLIFT', 'OVERHEAD'] as Lift[]).flatMap((lift) => (['MALE', 'FEMALE', null] as Sex[]).flatMap((sex) => [20, 50, 80, 120, 170, 230].map((rm) => ({ call: `nivel(${q(lift)}, ${d(rm)}, 77.0, ${sex ? q(sex) : 'null'})`, expected: levelFor(lift, rm, 77, sex)?.id ?? '-' })))),
    variacoes: names.map((n) => ({ call: `variacoes(${q(n)})`, expected: variationsFor(n).join('|') })),
    equipamento: names.map((n) => ({ call: `equipamento(${q(n)})`, expected: equipmentSets([{ exercise: n, kg: 1, reps: 1, at: '2026-01-01T12:00:00Z' }])[0].equipment })),
  }
}

function kotlin(all: Record<string, Case[]>): string {
  const q = (s: string) => JSON.stringify(s).replace(/\$/g, '\\$')
  const tests = Object.entries(all).map(([name, list]) => `    @Test fun ${name}() = conferir(\n${list.map((c) => `        { ${c.call} } to ${q(c.expected)},`).join('\n')}\n    )`).join('\n\n')
  return `// GERADO por web/src/parity.test.ts (não editar à mão). Paridade web x Android, card #532.
package com.vitoroliveira.gymtracker.presentation

import com.vitoroliveira.gymtracker.data.model.MuscleGroup
import com.vitoroliveira.gymtracker.data.model.Workout
import com.vitoroliveira.gymtracker.presentation.DashboardCalculator
import com.vitoroliveira.gymtracker.presentation.achievements.Achievements
import com.vitoroliveira.gymtracker.presentation.body.AnalysisSet
import com.vitoroliveira.gymtracker.presentation.body.Wellness
import com.vitoroliveira.gymtracker.presentation.body.energyCompare
import com.vitoroliveira.gymtracker.presentation.body.fatigueWeeks
import com.vitoroliveira.gymtracker.presentation.body.fatigued
import com.vitoroliveira.gymtracker.presentation.body.intensityByWeek
import com.vitoroliveira.gymtracker.presentation.body.weeklyTutByMuscle
import com.vitoroliveira.gymtracker.presentation.body.Lift
import com.vitoroliveira.gymtracker.presentation.body.Sex
import com.vitoroliveira.gymtracker.presentation.body.StrengthStandards
import com.vitoroliveira.gymtracker.presentation.body.bandRecords
import com.vitoroliveira.gymtracker.presentation.body.estimateKcal
import com.vitoroliveira.gymtracker.presentation.body.equipmentSets
import com.vitoroliveira.gymtracker.presentation.body.estimateOneRepMax
import com.vitoroliveira.gymtracker.presentation.body.imbalances
import com.vitoroliveira.gymtracker.presentation.body.needsDeload
import com.vitoroliveira.gymtracker.presentation.body.plateaus
import com.vitoroliveira.gymtracker.presentation.body.loadForReps
import com.vitoroliveira.gymtracker.presentation.body.variationsFor
import com.vitoroliveira.gymtracker.presentation.workout.PlateCalculator
import com.vitoroliveira.gymtracker.presentation.workout.StaleDecision
import com.vitoroliveira.gymtracker.presentation.workout.StaleWorkoutPolicy
import com.vitoroliveira.gymtracker.presentation.workout.groupLabel
import com.vitoroliveira.gymtracker.presentation.workout.nextInRound
import com.vitoroliveira.gymtracker.presentation.workout.supersetGroups
import com.vitoroliveira.gymtracker.presentation.workout.realDurationMinutes
import com.vitoroliveira.gymtracker.presentation.workout.suggestNextGroup
import com.vitoroliveira.gymtracker.presentation.workout.repMaxTable
import com.vitoroliveira.gymtracker.presentation.workout.warmupSets
import kotlin.math.roundToLong
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.time.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone

class ParidadeWebTest {
    private fun g(kg: Double) = (kg * 1000).roundToLong()
    private fun aquecimento(w: Double, bar: Double) = warmupSets(w, bar).joinToString(";") { "\${g(it.weightKg)}x\${it.reps}" }
    private fun anilhas(w: Double, bar: Double) = PlateCalculator.plates(w, bar).let { p -> "\${p.perSide.joinToString(",") { g(it).toString() }}|\${g(p.achievedKg)}|\${g(p.missingKg)}" }
    private fun tabela(w: Double) = repMaxTable(w).joinToString(";") { "\${it.reps}:\${g(it.weightKg)}:\${it.percent}" }
    private fun umRm(w: Double, r: Int) = "\${g(estimateOneRepMax(w, r))}|\${g(loadForReps(w, r))}"
    private fun levantamento(n: String) = StrengthStandards.liftFor(n)?.name ?: "-"
    private fun nivel(lift: String, rm: Double, body: Double, sex: String?) = StrengthStandards.levelFor(Lift.valueOf(lift), rm, body, sex?.let { Sex.valueOf(it) })?.name ?: "-"
    private fun variacoes(n: String) = variationsFor(n).joinToString("|")
    private fun equipamento(n: String) = equipmentSets(listOf(AnalysisSet(n, 1, 1.0, Instant.parse("2026-01-01T12:00:00Z")))).first().first

    private val agora = Instant.parse("2026-06-15T15:00:00Z")
    private fun s(n: String, reps: Int, kg: Double, at: String) = AnalysisSet(n, reps, kg, Instant.parse(at))
    private fun dia(d: String) = LocalDate.parse(d)
    private fun desequilibrio(l: List<AnalysisSet>) = imbalances(l, agora).joinToString(";") { "\${it.setsA}/\${it.setsB}/\${it.warn}" }
    private fun plato(l: List<AnalysisSet>) = plateaus(l, agora).map { "\${it.exercise}:\${it.weeks}:\${g(it.bestOneRm)}" }.sorted().joinToString(";")
    private fun descarga(v: List<Double>) = needsDeload(v).toString()
    private fun sequencia(l: List<LocalDate>) = "\${DashboardCalculator.streak(l, dia("2026-06-15"))}|\${Achievements.longestStreak(l)}|\${Achievements.weeksMeetingGoal(l, 2)}"
    private fun duracao(rec: Long?, start: String, times: List<String>) = realDurationMinutes(rec, Instant.parse(start), times).toString()
    private fun esquecido(start: String, times: List<String>, now: String) = when (val r = StaleWorkoutPolicy.decide(start, times, Instant.parse(now))) {
        StaleDecision.Keep -> "segue"
        StaleDecision.Discard -> "apaga"
        is StaleDecision.FinishAt -> "fim:\${Instant.parse(r.iso).toEpochMilliseconds()}"
    }
    private fun proximo(groups: List<String>, history: List<Pair<String, String>>) =
        suggestNextGroup(groups.map { MuscleGroup(id = it, name = it) }, history.map { (grupo, at) -> Workout(id = "w", muscleGroupId = grupo, startedAt = at) }) ?: "-"

    private fun t(w: String, id: String, n: String, reps: Int, kg: Double, at: String) = AnalysisSet(n, reps, kg, Instant.parse(at), w, null, id, Instant.parse(at))
    private fun opt(x: Double?) = if (x == null) "-" else g(x).toString()
    private fun intensidade(l: List<AnalysisSet>, rpe: Map<String, Int>): String {
        val w = intensityByWeek(l, rpe, dia("2026-06-15"), TimeZone.UTC)
        return w.joinToString(";") { "\${opt(it.avgRpe)}:\${it.rated}:\${it.hard}" } + "|" + fatigued(w)
    }
    private fun fadiga(l: List<AnalysisSet>, rpe: Map<String, Int>, bem: Map<LocalDate, Wellness>) =
        fatigueWeeks(l, rpe, bem, dia("2026-06-15"), TimeZone.UTC).joinToString(";") { "\${opt(it.avgRpe)}:\${opt(it.avgSleep)}:\${opt(it.avgEnergy)}:\${it.score ?: "-"}" }
    private fun energia(l: List<AnalysisSet>, bem: Map<LocalDate, Wellness>) =
        energyCompare(l, bem, TimeZone.UTC)?.let { "\${it.highDays}:\${it.lowDays}:\${g(it.highVolumeKg)}:\${g(it.lowVolumeKg)}" } ?: "-"
    private fun tensao(l: List<AnalysisSet>, tempos: Map<String, List<Int>>) =
        weeklyTutByMuscle(l, { tempos[it] }, agora).joinToString(";") { "\${it.muscle ?: "-"}:\${it.seconds}" }

    private fun recordesPorFaixa(l: List<AnalysisSet>) = bandRecords(l).map { "\${it.exercise}:\${it.band}:\${g(it.kg)}:\${it.at.toEpochMilliseconds()}" }.sorted().joinToString(";")
    private fun calorias(min: Double, kg: Double) = estimateKcal(min, kg).toString()
    private fun superserie(ids: List<String>, links: Set<String>, at: String): String {
        val groups = supersetGroups(ids, links)
        return "\${groups.joinToString(",") { it.joinToString("+") }}|\${nextInRound(groups, at) ?: "-"}|\${groups.joinToString(",") { groupLabel(it.size) ?: "-" }}"
    }

    private fun conferir(vararg casos: Pair<() -> String, String>) {
        val erros = casos.mapIndexedNotNull { i, (fazer, esperado) -> val veio = fazer(); if (veio == esperado) null else "caso $i: web=$esperado android=$veio" }
        assertEquals(emptyList(), erros)
    }

${tests}
}
`
}

describe('paridade web x Android', () => {
  it('as regras da web dão as respostas combinadas com o :shared', () => {
    const all = cases()
    const plain = JSON.stringify(all, null, 1) + '\n'
    if (process.env.GERAR_PARIDADE) {
      mkdirSync(new URL('.', JSON_FILE), { recursive: true })
      writeFileSync(JSON_FILE, plain); writeFileSync(KOTLIN_FILE, kotlin(all))
    }
    const norm = (s: string) => s.replace(/\r\n/g, '\n')
    expect(norm(readFileSync(JSON_FILE, 'utf8'))).toBe(plain)
    expect(norm(readFileSync(KOTLIN_FILE, 'utf8'))).toBe(kotlin(all))
  })
})
