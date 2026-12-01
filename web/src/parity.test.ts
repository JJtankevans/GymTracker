// Paridade web x Android (#532): as mesmas entradas passam pelas regras daqui e pelas do :shared.
// A resposta combinada fica em docs/paridade/casos.json; o teste em Kotlin é gerado a partir dela.
// Mudou uma regra de propósito? Rode `GERAR_PARIDADE=1 npx vitest run src/parity.test.ts`, depois os testes do :shared.
import { describe, expect, it } from 'vitest'
// @ts-ignore: só o teste lê e escreve arquivos
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { CATALOG } from './catalog'
import { equipmentSets, variationsFor } from './insights'
import { estimateOneRepMax, loadForReps } from './rules'
import { levelFor, liftFor, type Lift, type Sex } from './strength'
import { platesFor, repMaxTable, warmupFor } from './tools'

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
  return {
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

import com.vitoroliveira.gymtracker.data.catalog.ExerciseCatalog
import com.vitoroliveira.gymtracker.presentation.body.AnalysisSet
import com.vitoroliveira.gymtracker.presentation.body.Lift
import com.vitoroliveira.gymtracker.presentation.body.Sex
import com.vitoroliveira.gymtracker.presentation.body.StrengthStandards
import com.vitoroliveira.gymtracker.presentation.body.equipmentSets
import com.vitoroliveira.gymtracker.presentation.body.estimateOneRepMax
import com.vitoroliveira.gymtracker.presentation.body.loadForReps
import com.vitoroliveira.gymtracker.presentation.body.variationsFor
import com.vitoroliveira.gymtracker.presentation.workout.PlateCalculator
import com.vitoroliveira.gymtracker.presentation.workout.repMaxTable
import com.vitoroliveira.gymtracker.presentation.workout.warmupSets
import kotlin.math.roundToLong
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.time.Instant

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
