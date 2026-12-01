// Ferramentas de academia: calculadora de anilhas e aquecimento progressivo. Funções puras (testadas em tools.test.ts).

export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]

export interface PlatePlan {
  perSide: { plate: number; count: number }[]
  /** Peso realmente montado (barra + anilhas), pode ficar abaixo do pedido se faltar anilha pequena. */
  achieved: number
  /** Quanto faltou para o pedido (0 se exato). */
  missing: number
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** Anilhas de cada lado para chegar em [target] kg com uma barra de [bar] kg (guloso: maiores primeiro, só pares iguais dos dois lados). */
export function platesFor(target: number, bar = 20, plates: number[] = DEFAULT_PLATES): PlatePlan {
  const sorted = [...plates].sort((a, b) => b - a)
  let side = Math.max(0, (target - bar) / 2)
  const perSide: PlatePlan['perSide'] = []
  let used = 0
  for (const p of sorted) {
    // sem arredondar a divisão: 24,9 / 25 = 0,996 não pode virar uma anilha de 25 (montaria mais que o pedido)
    const n = Math.floor(side / p + 1e-9)
    if (n > 0) { perSide.push({ plate: p, count: n }); side = r2(side - n * p); used += n * p }
  }
  const achieved = r2(bar + 2 * used)
  return { perSide, achieved, missing: Math.max(0, r2(target - achieved)) }
}

export interface WarmupSet { kg: number; reps: number; label: string }

/** Arredonda para o degrau de [step] kg mais próximo. */
export const roundTo = (kg: number, step = 2.5) => Math.round(kg / step) * step

/**
 * Aquecimento até a carga de trabalho [work], a mesma regra do app Android (warmupSets): barra ×10, ~40 % ×8, ~60 % ×5, ~80 % ×3.
 * Cargas no degrau de [step], nunca abaixo da barra e sempre abaixo do trabalho; repetidas são puladas.
 */
export function warmupFor(work: number, bar = 20, step = 2.5): WarmupSet[] {
  if (!(work > bar + step)) return []
  const out: WarmupSet[] = bar > 0 ? [{ kg: bar, reps: 10, label: 'Barra' }] : []
  for (const [pct, reps] of [[0.4, 8], [0.6, 5], [0.8, 3]]) {
    const kg = Math.max(bar, roundTo(work * pct, step))
    if (kg <= 0 || kg >= work || out.some((s) => s.kg === kg)) continue
    out.push({ kg, reps, label: `${pct * 100}%` })
  }
  return out
}

export interface RepMaxRow { reps: number; kg: number; percent: number }

/** Cargas estimadas para cada nº de repetições a partir do 1RM (Epley invertido), arredondadas ao degrau de [step] kg. Estimativa, não prescrição. */
export function repMaxTable(oneRm: number, reps = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15], step = 2.5): RepMaxRow[] {
  if (!(oneRm > 0)) return []
  return reps.map((r) => {
    const raw = r <= 1 ? oneRm : oneRm / (1 + r / 30)
    return { reps: r, kg: Math.round(raw / step) * step, percent: Math.round((raw / oneRm) * 100) }
  })
}
