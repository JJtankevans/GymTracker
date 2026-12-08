package com.vitoroliveira.gymtracker.presentation.importcsv

import com.vitoroliveira.gymtracker.domain.repository.ImportExercise
import com.vitoroliveira.gymtracker.domain.repository.ImportRepository
import com.vitoroliveira.gymtracker.domain.repository.ImportSetRow
import com.vitoroliveira.gymtracker.domain.repository.ImportWorkoutRow
import com.vitoroliveira.gymtracker.domain.usecase.ImportWorkouts
import kotlinx.coroutines.test.runTest
import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.TimeZone
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

private val hevy = listOf(
    "\"title\",\"start_time\",\"end_time\",\"description\",\"exercise_title\",\"set_index\",\"set_type\",\"weight_kg\",\"reps\"",
    "\"Peito\",\"28 Mar 2025, 17:29\",\"28 Mar 2025, 18:31\",\"\",\"Bench Press (Barbell)\",0,\"warmup\",40,12",
    "\"Peito\",\"28 Mar 2025, 17:29\",\"28 Mar 2025, 18:31\",\"obs, com vírgula\",\"Bench Press (Barbell)\",1,\"normal\",62.5,8",
    "\"Peito\",\"28 Mar 2025, 17:29\",\"28 Mar 2025, 18:31\",\"\",\"Running\",0,\"normal\",,",
    "\"Costas\",\"30 Mar 2025, 07:00\",\"30 Mar 2025, 07:45\",\"\",\"Pull Up\",0,\"normal\",,10"
).joinToString("\n")

private val strong = listOf(
    "Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps",
    "2023-01-05 18:00:00;\"Treino A\";1h 5m;Supino reto;W;20;12",
    "2023-01-05 18:00:00;\"Treino A\";1h 5m;Supino reto;1;\"60,5\";8",
    "2023-01-05 18:00:00;\"Treino A\";1h 5m;Supino reto;Rest Timer;0;90"
).joinToString("\r\n")

private class FakeImport(var starts: List<String> = emptyList(), var failSetsOnCall: Int = 0) : ImportRepository {
    val exercises = mutableListOf<ImportExercise>()
    val workouts = mutableListOf<ImportWorkoutRow>()
    val sets = mutableListOf<ImportSetRow>()
    private var setCalls = 0
    override fun userId(): String = "eu"
    override suspend fun startsBetween(fromIso: String, toIso: String) = starts
    override suspend fun insertExercises(rows: List<ImportExercise>) { exercises.addAll(rows) }
    override suspend fun insertWorkouts(rows: List<ImportWorkoutRow>) { workouts.addAll(rows) }
    override suspend fun insertSets(rows: List<ImportSetRow>) {
        if (++setCalls == failSetsOnCall) throw IllegalStateException("sem rede")
        sets.addAll(rows)
    }
    override suspend fun deleteWorkouts(ids: List<String>) {
        workouts.removeAll { it.id in ids }
        sets.removeAll { it.workoutId in ids }
    }
}

class ImportCsvTest {
    private val utc = TimeZone.UTC

    @Test fun aspasESeparador() {
        assertEquals(listOf(listOf("a", "b"), listOf("x, \"y\"", "1\n2")), parseRows("a,b\n\"x, \"\"y\"\"\",\"1\n2\"\n"))
    }

    @Test fun datasEDuracoes() {
        assertEquals(LocalDateTime(2025, 3, 28, 17, 29), parseDate("28 Mar 2025, 17:29"))
        assertEquals(LocalDateTime(2025, 4, 3, 8, 5), parseDate("3 de abr. de 2025, 08:05"))
        assertEquals(LocalDateTime(2023, 1, 5, 18, 0), parseDate("2023-01-05 18:00:00"))
        assertNull(parseDate("2023-02-31 10:00:00"))
        assertNull(parseDate("ontem"))
        assertEquals(65 * 60_000L, parseDuration("1h 5m"))
        assertEquals(45 * 60_000L, parseDuration("45m"))
        assertEquals(3_600_000L, parseDuration("3600"))
        assertEquals(0L, parseDuration(""))
    }

    @Test fun hevyAgrupaMarcaAquecimentoEPulaCardio() {
        val f = parseWorkoutCsv(hevy, utc)
        assertEquals("Hevy", f.source); assertEquals("kg", f.unit); assertEquals(2, f.workouts.size); assertEquals(1, f.skipped)
        assertEquals(listOf(CsvSet("Bench Press (Barbell)", 12, 40.0, true), CsvSet("Bench Press (Barbell)", 8, 62.5, false)), f.workouts[0].sets)
        assertEquals(62 * 60_000L, f.workouts[0].finishedAtMs - f.workouts[0].startedAtMs)
        assertEquals(0.0, f.workouts[1].sets[0].kg)
    }

    @Test fun strongSemUnidadeELibras() {
        val f = parseWorkoutCsv(strong, utc)
        assertEquals("Strong", f.source); assertNull(f.unit); assertEquals(1, f.skipped); assertEquals("Treino A", f.workouts[0].title)
        assertEquals(listOf(20.0 to true, 60.5 to false), f.workouts[0].sets.map { it.kg to it.warmup })
        assertEquals(27.44, f.inPounds().workouts[0].sets[1].kg)
        val lbs = parseWorkoutCsv("title,start_time,exercise_title,weight_lbs,reps\nA,\"1 Jan 2025, 10:00\",Squat,225,5", utc)
        assertEquals("lb", lbs.unit); assertEquals(102.06, lbs.workouts[0].sets[0].kg)
        assertTrue(lbs.workouts[0].finishedAtMs > lbs.workouts[0].startedAtMs)
    }

    @Test fun recusaOQueNaoReconhece() {
        assertTrue(assertFailsWith<IllegalArgumentException> { parseWorkoutCsv("a,b\n1,2", utc) }.message!!.contains("Não reconheci"))
        assertTrue(assertFailsWith<IllegalArgumentException> { parseWorkoutCsv("", utc) }.message!!.contains("vazia"))
        assertTrue(assertFailsWith<IllegalArgumentException> { parseWorkoutCsv("Date,Exercise Name,Reps\nxx,Supino,0", utc) }.message!!.contains("Nenhuma série"))
    }

    @Test fun juntaPeloNomeSemAcento() {
        val f = parseWorkoutCsv(strong, utc)
        assertEquals(mapOf("Supino reto" to "e1"), autoMatch(f, listOf("e1" to "SUPINO  Reto", "e2" to "Agachamento")))
        assertEquals("flexao", normName(" Flexão "))
    }

    @Test fun gravaCriaExercicioEMarcaAquecimento() = runTest {
        val repo = FakeImport()
        var n = 0
        var lembrados = emptyList<String>()
        val r = ImportWorkouts(repo)(parseWorkoutCsv(hevy, utc), emptyMap(), { "id${++n}" }, { lembrados = it })
        assertEquals(2, r.workouts); assertEquals(3, r.sets); assertEquals(2, r.exercises); assertEquals(1, r.warmupSetIds.size); assertNull(r.error)
        assertEquals(repo.workouts.map { it.id }, lembrados)
        assertEquals(listOf(1, 2, 1), repo.sets.map { it.setNumber })
        assertEquals("Peito", repo.workouts[0].notes)
    }

    @Test fun naoRepeteTreinoDoMesmoMinuto() = runTest {
        val repo = FakeImport(starts = listOf("2025-03-28T17:29:30+00:00"))
        var n = 0
        val r = ImportWorkouts(repo)(parseWorkoutCsv(hevy, utc), mapOf("Pull Up" to "meu"), { "id${++n}" }, {})
        assertEquals(1, r.workouts); assertEquals(1, r.repeated); assertEquals(0, r.exercises)
        assertEquals("meu", repo.sets.single().exerciseId)
    }

    @Test fun treinoVoltaNoGrupoDeMesmoNome() = runTest {
        val repo = FakeImport()
        var n = 0
        val file = parseWorkoutCsv(strong, utc).let { f -> f.copy(workouts = f.workouts.map { it.copy(groupName = "PEITO ") }) }
        ImportWorkouts(repo)(file, emptyMap(), { "id${++n}" }, {}, groups = mapOf("peito" to "g1"))
        assertEquals("g1", repo.workouts.single().muscleGroupId)
    }

    @Test fun loteQueFalhaEApagadoInteiro() = runTest {
        val linhas = (1..25).joinToString("\n") { "A,\"$it Jan 2025, 10:00\",Squat,100,5" }
        val repo = FakeImport(failSetsOnCall = 2)
        var n = 0
        var lembrados = emptyList<String>()
        val r = ImportWorkouts(repo)(parseWorkoutCsv("title,start_time,exercise_title,weight_kg,reps\n$linhas", utc), emptyMap(), { "id${++n}" }, { lembrados = it })
        assertEquals(20, r.workouts); assertEquals("sem rede", r.error)
        assertEquals(20, repo.workouts.size); assertEquals(20, repo.sets.size)
        assertEquals(repo.workouts.map { it.id }, lembrados)
    }
}
