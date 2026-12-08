package com.vitoroliveira.gymtracker.presentation.workout

import com.vitoroliveira.gymtracker.presentation.body.foldPt

/** Uma série do histórico já com o nome do exercício (para a busca do Histórico). */
data class HistorySet(val exerciseName: String, val reps: Int, val weightKg: Double, val completedAt: String? = null)

/** Das séries de um treino, as do exercício procurado (sem ligar para acento), na ordem em que foram feitas. */
fun setsMatching(sets: List<HistorySet>, query: String): List<HistorySet> {
    val q = foldPt(query.trim())
    if (q.isEmpty()) return emptyList()
    return sets.filter { q in foldPt(it.exerciseName) }.sortedBy { it.completedAt.orEmpty() }
}

/** "2 séries de 10 × 40 kg · 8 × 42,5 kg": junta séries iguais seguidas (igual à web). */
fun describeSets(sets: List<HistorySet>): String {
    val groups = mutableListOf<Pair<HistorySet, Int>>()
    for (s in sets) {
        val last = groups.lastOrNull()
        if (last != null && last.first.reps == s.reps && last.first.weightKg == s.weightKg) groups[groups.lastIndex] = last.first to last.second + 1
        else groups.add(s to 1)
    }
    return groups.joinToString(" · ") { (s, n) -> (if (n > 1) "$n séries de " else "") + "${s.reps} × ${formatKgBr(s.weightKg)} kg" }
}
