package com.vitoroliveira.gymtracker.data.repository

import com.vitoroliveira.gymtracker.domain.repository.ImportExercise
import com.vitoroliveira.gymtracker.domain.repository.ImportRepository
import com.vitoroliveira.gymtracker.domain.repository.ImportSetRow
import com.vitoroliveira.gymtracker.domain.repository.ImportWorkoutRow
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.postgrest.query.Order
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
private data class StartRow(@SerialName("started_at") val startedAt: String)

private const val PAGE = 1000L

class ImportRepositoryImpl(private val supabase: SupabaseClient) : ImportRepository {

    override fun userId(): String? = supabase.auth.currentUserOrNull()?.id

    override suspend fun startsBetween(fromIso: String, toIso: String): List<String> {
        val me = userId() ?: throw IllegalStateException("Usuário não autenticado")
        val all = mutableListOf<String>()
        var from = 0L
        while (true) {
            val rows = supabase.postgrest["workouts"]
                .select(Columns.list("started_at")) {
                    filter {
                        eq("profile_id", me)
                        gte("started_at", fromIso)
                        lte("started_at", toIso)
                    }
                    order("started_at", Order.ASCENDING)
                    range(from, from + PAGE - 1)
                }
                .decodeList<StartRow>()
            all.addAll(rows.map { it.startedAt })
            if (rows.size < PAGE) return all
            from += PAGE
        }
    }

    override suspend fun insertExercises(rows: List<ImportExercise>) { supabase.postgrest["exercises"].insert(rows) }
    override suspend fun insertWorkouts(rows: List<ImportWorkoutRow>) { supabase.postgrest["workouts"].insert(rows) }
    override suspend fun insertSets(rows: List<ImportSetRow>) { supabase.postgrest["workout_sets"].insert(rows) }

    override suspend fun deleteWorkouts(ids: List<String>) {
        supabase.postgrest["workouts"].delete { filter { isIn("id", ids) } }
    }
}
