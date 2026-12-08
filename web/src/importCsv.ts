// Leitura da planilha exportada por outros apps (#589): Hevy e Strong. Só interpreta o arquivo; quem grava é importApply.ts.
// As datas vêm sem fuso: valem como horário local do aparelho.

export interface CsvSet { exercise: string; reps: number; kg: number; warmup: boolean }
export interface CsvWorkout { startedAt: string; finishedAt: string; title: string; sets: CsvSet[]; /** só o backup do próprio app traz */ group?: string }
export interface CsvFile {
  source: 'Hevy' | 'Strong' | 'GymTracker'
  /** null = o arquivo não diz a unidade da carga: a pessoa escolhe. */
  unit: 'kg' | 'lb' | null
  workouts: CsvWorkout[]
  /** linhas deixadas de fora (cardio, descanso, sem repetições ou sem data). */
  skipped: number
}

export const LB_TO_KG = 0.45359237
export const normName = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()

/** CSV com aspas, quebras de linha dentro de aspas e separador vírgula ou ponto e vírgula. */
export function parseRows(text: string): string[][] {
  const t = text.replace(/^﻿/, '')
  const first = t.slice(0, t.indexOf('\n') + 1 || t.length)
  const sep = first.split(';').length > first.split(',').length ? ';' : ','
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (t[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((v) => v.trim() !== ''))
}

const MONTHS: Record<string, number> = { jan: 0, feb: 1, fev: 1, mar: 2, apr: 3, abr: 3, may: 4, mai: 4, jun: 5, jul: 6, aug: 7, ago: 7, sep: 8, set: 8, oct: 9, out: 9, nov: 10, dec: 11, dez: 11 }

/** "2023-01-05 18:00:00" (Strong) ou "28 Mar 2025, 17:29" (Hevy). */
export function parseDate(value: string): Date | null {
  const v = value.trim()
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(v)
  let p: number[] | null = m ? [+m[1], +m[2] - 1, +m[3], +(m[4] ?? 12), +(m[5] ?? 0), +(m[6] ?? 0)] : null
  if (!p) {
    m = /^(\d{1,2})(?: de)? ([A-Za-zç]{3})[a-zç]*\.?(?: de)? (\d{4}),? (\d{1,2}):(\d{2})/.exec(v)
    const month = m ? MONTHS[m[2].toLowerCase()] : undefined
    p = m && month !== undefined ? [+m[3], month, +m[1], +m[4], +m[5], 0] : null
  }
  if (!p) return null
  const d = new Date(p[0], p[1], p[2], p[3], p[4], p[5])
  // recusa datas impossíveis (31/02 viraria março)
  return d.getMonth() === p[1] && d.getDate() === p[2] && d.getFullYear() > 1990 ? d : null
}

/** "1h 5m", "45m", "3600" (segundos) → milissegundos, ou 0. */
export function parseDuration(value: string): number {
  const v = value.trim()
  if (/^\d+$/.test(v)) return +v * 1000
  const part = (u: string) => +(new RegExp(`(\\d+)\\s*${u}`).exec(v)?.[1] ?? 0)
  return ((part('h') * 60 + part('m(?!s)')) * 60 + part('s')) * 1000
}

const num = (s: string | undefined): number => {
  const v = (s ?? '').trim()
  if (v === '') return NaN
  return Number(v.includes(',') && !v.includes('.') ? v.replace(',', '.') : v)
}

export function parseWorkoutCsv(text: string): CsvFile {
  const rows = parseRows(text)
  if (rows.length < 2) throw new Error('A planilha está vazia.')
  const head = rows[0].map((h) => h.trim().toLowerCase())
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h))
  const hevy = col('exercise_title') >= 0 && col('start_time') >= 0
  const strong = col('exercise name') >= 0 && col('date') >= 0
  if (!hevy && !strong) throw new Error('Não reconheci a planilha. Use o CSV exportado pelo Hevy ou pelo Strong.')

  const c = hevy
    ? { start: col('start_time'), end: col('end_time'), title: col('title'), ex: col('exercise_title'), reps: col('reps'), kg: col('weight_kg'), lb: col('weight_lbs'), plain: -1, type: col('set_type'), order: -1, dur: -1, unit: -1 }
    : { start: col('date'), end: -1, title: col('workout name'), ex: col('exercise name'), reps: col('reps'), kg: col('weight (kg)'), lb: col('weight (lbs)', 'weight (lb)'), plain: col('weight'), type: -1, order: col('set order'), dur: col('duration', 'workout duration', 'duration (sec)'), unit: col('weight unit') }
  if (c.reps < 0) throw new Error('A planilha não tem a coluna de repetições.')

  let unit: CsvFile['unit'] = c.kg >= 0 ? 'kg' : c.lb >= 0 ? 'lb' : null
  if (unit === null && c.unit >= 0) { const u = (rows[1][c.unit] ?? '').toLowerCase(); unit = u.startsWith('lb') ? 'lb' : u.startsWith('kg') ? 'kg' : null }
  const weight = c.kg >= 0 ? c.kg : c.lb >= 0 ? c.lb : c.plain
  const factor = unit === 'lb' ? LB_TO_KG : 1

  const byKey = new Map<string, { start: Date; end: Date | null; duration: number; title: string; sets: CsvSet[] }>()
  let skipped = 0
  for (const r of rows.slice(1)) {
    const start = parseDate(r[c.start] ?? '')
    const exercise = (r[c.ex] ?? '').replace(/\s+/g, ' ').trim()
    const reps = Math.round(num(r[c.reps]))
    const order = c.order >= 0 ? (r[c.order] ?? '').trim() : ''
    const raw = weight >= 0 ? num(r[weight]) : NaN
    const kg = Math.round((Number.isFinite(raw) && raw > 0 ? raw * factor : 0) * 100) / 100
    if (!start || !exercise || !(reps > 0) || reps > 10000 || kg > 9999 || /rest/i.test(order)) { skipped++; continue }
    const title = (c.title >= 0 ? r[c.title] ?? '' : '').trim()
    const key = `${start.getTime()}|${title}`
    let w = byKey.get(key)
    if (!w) byKey.set(key, (w = { start, end: c.end >= 0 ? parseDate(r[c.end] ?? '') : null, duration: c.dur >= 0 ? parseDuration(r[c.dur] ?? '') : 0, title, sets: [] }))
    const type = (c.type >= 0 ? r[c.type] ?? '' : order).trim().toLowerCase()
    w.sets.push({ exercise: exercise.slice(0, 80), reps, kg, warmup: type === 'warmup' || type === 'w' })
  }

  const workouts = [...byKey.values()].sort((a, b) => a.start.getTime() - b.start.getTime()).map((w) => {
    // o banco exige fim depois do início; sem duração no arquivo, estima 3 min por série
    const span = w.end ? w.end.getTime() - w.start.getTime() : w.duration
    const ms = span > 0 && span < 12 * 3600_000 ? span : w.sets.length * 180_000
    return { startedAt: w.start.toISOString(), finishedAt: new Date(w.start.getTime() + ms).toISOString(), title: w.title.slice(0, 500), sets: w.sets }
  })
  if (!workouts.length) throw new Error('Nenhuma série com repetições foi encontrada na planilha.')
  return { source: hevy ? 'Hevy' : 'Strong', unit, workouts, skipped }
}

/** Converte para kg um arquivo sem unidade que a pessoa disse estar em libras. */
export function inPounds(file: CsvFile): CsvFile {
  return { ...file, unit: 'lb', workouts: file.workouts.map((w) => ({ ...w, sets: w.sets.map((s) => ({ ...s, kg: Math.round(s.kg * LB_TO_KG * 100) / 100 })) })) }
}
