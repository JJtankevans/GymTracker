// O que a importação de planilha (#589) precisa gravar e ler no banco.

package com.vitoroliveira.gymtracker.domain.repository

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class ImportExercise(
    val id: String,
    @SerialName("profile_id") val profileId: String,
    val name: String,
    @SerialName("default_sets") val defaultSets: Int,
    @SerialName("default_reps") val defaultReps: Int
)

@Serializable
data class ImportWorkoutRow(
    val id: String,
    @SerialName("profile_id") val profileId: String,
    @SerialName("started_at") val startedAt: String,
    @SerialName("finished_at") val finishedAt: String,
    val notes: String?,
    @SerialName("muscle_group_id") val muscleGroupId: String?
)

@Serializable
data class ImportSetRow(
    val id: String,
    @SerialName("workout_id") val workoutId: String,
    @SerialName("exercise_id") val exerciseId: String,
    @SerialName("set_number") val setNumber: Int,
    val reps: Int,
    @SerialName("weight_kg") val weightKg: Double,
    @SerialName("completed_at") val completedAt: String
)

interface ImportRepository {
    fun userId(): String?
    /** Inícios (ISO) dos meus treinos dentro do intervalo. */
    suspend fun startsBetween(fromIso: String, toIso: String): List<String>
    suspend fun insertExercises(rows: List<ImportExercise>)
    suspend fun insertWorkouts(rows: List<ImportWorkoutRow>)
    suspend fun insertSets(rows: List<ImportSetRow>)
    /** Apaga treinos (as séries vão junto). */
    suspend fun deleteWorkouts(ids: List<String>)
}
