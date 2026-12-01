import { describe, expect, it } from 'vitest'
import { inPounds, parseDate, parseDuration, parseRows, parseWorkoutCsv } from './importCsv'

const hevy = [
  '"title","start_time","end_time","description","exercise_title","set_index","set_type","weight_kg","reps"',
  '"Peito","28 Mar 2025, 17:29","28 Mar 2025, 18:31","","Bench Press (Barbell)",0,"warmup",40,12',
  '"Peito","28 Mar 2025, 17:29","28 Mar 2025, 18:31","obs, com vírgula","Bench Press (Barbell)",1,"normal",62.5,8',
  '"Peito","28 Mar 2025, 17:29","28 Mar 2025, 18:31","","Running",0,"normal",,',
  '"Costas","30 Mar 2025, 07:00","30 Mar 2025, 07:45","","Pull Up",0,"normal",,10',
].join('\n')

const strong = [
  'Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps',
  '2023-01-05 18:00:00;"Treino A";1h 5m;Supino reto;W;20;12',
  '2023-01-05 18:00:00;"Treino A";1h 5m;Supino reto;1;"60,5";8',
  '2023-01-05 18:00:00;"Treino A";1h 5m;Supino reto;Rest Timer;0;90',
].join('\r\n')

describe('planilha de outro app', () => {
  it('lê aspas com separador, aspas dobradas e quebra de linha dentro do campo', () => {
    expect(parseRows('a,b\n"x, ""y""","1\n2"\n')).toEqual([['a', 'b'], ['x, "y"', '1\n2']])
  })

  it('entende as datas dos dois apps e recusa datas impossíveis', () => {
    expect(parseDate('28 Mar 2025, 17:29')?.getTime()).toBe(new Date(2025, 2, 28, 17, 29).getTime())
    expect(parseDate('3 de abr. de 2025, 08:05')?.getTime()).toBe(new Date(2025, 3, 3, 8, 5).getTime())
    expect(parseDate('2023-01-05 18:00:00')?.getTime()).toBe(new Date(2023, 0, 5, 18).getTime())
    expect(parseDate('2023-02-31 10:00:00')).toBeNull()
    expect(parseDate('ontem')).toBeNull()
  })

  it('lê durações', () => {
    expect(parseDuration('1h 5m')).toBe(65 * 60000)
    expect(parseDuration('45m')).toBe(45 * 60000)
    expect(parseDuration('3600')).toBe(3600_000)
    expect(parseDuration('')).toBe(0)
  })

  it('Hevy: agrupa por treino, marca aquecimento, pula cardio e aceita peso do corpo', () => {
    const f = parseWorkoutCsv(hevy)
    expect([f.source, f.unit, f.workouts.length, f.skipped]).toEqual(['Hevy', 'kg', 2, 1])
    expect(f.workouts[0].sets).toEqual([
      { exercise: 'Bench Press (Barbell)', reps: 12, kg: 40, warmup: true },
      { exercise: 'Bench Press (Barbell)', reps: 8, kg: 62.5, warmup: false },
    ])
    expect(Date.parse(f.workouts[0].finishedAt) - Date.parse(f.workouts[0].startedAt)).toBe(62 * 60000)
    expect(f.workouts[1].sets[0]).toMatchObject({ kg: 0, reps: 10 })
  })

  it('Strong: ponto e vírgula, decimal com vírgula, sem unidade, ignora o cronômetro de descanso', () => {
    const f = parseWorkoutCsv(strong)
    expect([f.source, f.unit, f.skipped]).toEqual(['Strong', null, 1])
    expect(f.workouts[0].title).toBe('Treino A')
    expect(f.workouts[0].sets.map((s) => [s.kg, s.warmup])).toEqual([[20, true], [60.5, false]])
    expect(inPounds(f).workouts[0].sets[1].kg).toBe(27.44)
  })

  it('libras viram quilos', () => {
    const f = parseWorkoutCsv('title,start_time,exercise_title,weight_lbs,reps\nA,"1 Jan 2025, 10:00",Squat,225,5')
    expect([f.unit, f.workouts[0].sets[0].kg]).toEqual(['lb', 102.06])
    // sem hora de fim: o fim é estimado e sempre vem depois do início
    expect(Date.parse(f.workouts[0].finishedAt)).toBeGreaterThan(Date.parse(f.workouts[0].startedAt))
  })

  it('recusa o que não reconhece', () => {
    expect(() => parseWorkoutCsv('a,b\n1,2')).toThrow(/Não reconheci/)
    expect(() => parseWorkoutCsv('')).toThrow(/vazia/)
    expect(() => parseWorkoutCsv('Date,Exercise Name,Reps\nxx,Supino,0')).toThrow(/Nenhuma série/)
  })
})
