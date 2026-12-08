// Fila de séries sem internet (#596). Só séries: o treino precisa ter sido começado com rede.
// Regras: nunca apagar uma série da fila sem o servidor confirmar (ou a pessoa apagar); o `id` nasce no aparelho, então
// reenviar a mesma série não duplica; o horário é o de quando a série foi registrada, não o do envio.
import type { SetRow } from './data'

const KEY = 'gt-queue-sets'
export type Queued = SetRow & { error?: string; edited?: boolean }
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
/** Envia uma série (insert que ignora id repetido). Resolve com a mensagem de erro, ou null se deu certo. */
export type Send = (row: SetRow) => Promise<string | null>

/** A falha foi de rede (tentar depois) e não uma recusa do servidor. */
export const isNetworkError = (message: string): boolean => /failed to fetch|load failed|networkerror|network request failed|fetch failed|err_internet|offline/i.test(message)

export function createQueue(store: Store, onChange: () => void = () => {}) {
  const read = (): Queued[] => { try { const v = JSON.parse(store.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
  // se o aparelho recusar a gravação (cheio, modo privado), o erro sobe: melhor avisar do que fingir que guardou
  const write = (list: Queued[]) => { store.setItem(KEY, JSON.stringify(list)); onChange() }
  let running: Promise<void> | null = null

  const bare = ({ error: _e, edited: _d, ...row }: Queued): SetRow => row

  /** [undo] apaga no servidor uma série que a pessoa apagou enquanto ela estava sendo enviada; [update] grava uma correção feita
   *  nela (o envio ignora id repetido, então uma série corrigida precisa de uma gravação de verdade por cima). */
  async function drain(send: Send, undo?: (id: string) => Promise<unknown>, update?: Send) {
    for (const item of read()) {
      const fresh = read().find((q) => q.id === item.id)
      if (!fresh) continue // apagada depois que esta rodada começou
      const row = bare(fresh)
      let error: string | null
      try {
        error = await send(row)
        // regrava até o que está no servidor bater com a fila: dá para corrigir de novo enquanto a correção anterior viaja
        let written = row
        let now = read().find((q) => q.id === row.id)
        while (error === null && update && now?.edited && (written === row || now.reps !== written.reps || now.weight_kg !== written.weight_kg)) {
          written = bare(now)
          error = await update(written)
          now = read().find((q) => q.id === row.id)
        }
      } catch (e) { error = (e as Error).message }
      if (error === null) {
        if (read().some((q) => q.id === row.id)) write(read().filter((q) => q.id !== row.id))
        else await undo?.(row.id)
      }
      else if (isNetworkError(error)) return // sem rede: para aqui e mantém a ordem
      else write(read().map((q) => (q.id === row.id ? { ...q, error: error! } : q))) // recusada: fica guardada, com o motivo
    }
  }

  return {
    all: read,
    of: (workoutId: string) => read().filter((q) => q.workout_id === workoutId),
    add(row: SetRow) { write([...read().filter((q) => q.id !== row.id), row]) },
    /** Tira da fila; devolve true se estava lá. */
    remove(id: string): boolean { const l = read(); const n = l.filter((q) => q.id !== id); if (n.length === l.length) return false; write(n); return true },
    /** Corrige reps e carga de uma série que ainda está aqui; devolve a série, ou null se não está na fila. */
    edit(id: string, reps: number, weightKg: number): SetRow | null {
      const l = read()
      const found = l.find((q) => q.id === id)
      if (!found) return null
      const next: Queued = { ...found, reps, weight_kg: weightKg, edited: true, error: undefined }
      write(l.map((q) => (q.id === id ? next : q)))
      return bare(next)
    },
    dropWorkout(workoutId: string) { write(read().filter((q) => q.workout_id !== workoutId)) },
    /** Junta o que veio do servidor com o que ainda está na fila, sem repetir. A fila vem no fim: enquanto há algo nela, tudo
     *  o que é novo também entra nela; ordenar por horário misturaria o relógio do aparelho com o do servidor. */
    merge(workoutId: string, server: SetRow[]): SetRow[] {
      const have = new Set(server.map((s) => s.id))
      return [...server, ...read().filter((q) => q.workout_id === workoutId && !have.has(q.id))]
    },
    /** Envia o que der. Duas chamadas ao mesmo tempo viram uma. */
    flush(send: Send, undo?: (id: string) => Promise<unknown>, update?: Send): Promise<void> { return (running ??= drain(send, undo, update).finally(() => { running = null })) },
  }
}
