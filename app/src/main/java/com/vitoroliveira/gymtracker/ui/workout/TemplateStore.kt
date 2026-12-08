package com.vitoroliveira.gymtracker.ui.workout

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** O que o modelo preenche num exercício. */
data class TemplateEntry(val kg: Double? = null, val reps: Int? = null, val tempo: String? = null)

/** Treino salvo (#602): grupo, ligações de supersérie e cargas, repetições e cadência de cada exercício. Só neste aparelho. */
data class WorkoutTemplate(val id: String, val name: String, val groupId: String, val links: Set<String>, val entries: Map<String, TemplateEntry>)

object TemplateStore {
    private const val PREFS = "gymtracker_templates"
    private const val ALL = "all"

    /** Modelo escolhido na tela de iniciar, esperando o treino ser criado. Vale por 1 minuto: se o início falhar, não pega outro treino. */
    var pendingId: String? = null
        set(value) { field = value; pendingAt = System.currentTimeMillis() }
    private var pendingAt = 0L

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun load(context: Context): List<WorkoutTemplate> = runCatching {
        val array = JSONArray(prefs(context).getString(ALL, "[]"))
        List(array.length()) { i ->
            val o = array.getJSONObject(i)
            val links = o.getJSONArray("links")
            val entries = o.getJSONObject("entries")
            WorkoutTemplate(
                o.getString("id"), o.getString("name"), o.getString("groupId"),
                List(links.length()) { links.getString(it) }.toSet(),
                entries.keys().asSequence().associateWith { key ->
                    val e = entries.getJSONObject(key)
                    TemplateEntry(
                        if (e.has("kg")) e.getDouble("kg") else null,
                        if (e.has("reps")) e.getInt("reps") else null,
                        if (e.has("tempo")) e.getString("tempo") else null
                    )
                }
            )
        }
    }.getOrDefault(emptyList())

    private fun write(context: Context, all: List<WorkoutTemplate>) {
        val array = JSONArray()
        all.forEach { t ->
            val entries = JSONObject()
            t.entries.forEach { (key, e) ->
                entries.put(key, JSONObject().apply {
                    e.kg?.let { put("kg", it) }
                    e.reps?.let { put("reps", it) }
                    e.tempo?.let { put("tempo", it) }
                })
            }
            array.put(JSONObject().put("id", t.id).put("name", t.name).put("groupId", t.groupId).put("links", JSONArray(t.links.toList())).put("entries", entries))
        }
        prefs(context).edit().putString(ALL, array.toString()).apply()
    }

    /** Salva (um modelo com o mesmo nome é substituído). */
    fun save(context: Context, name: String, groupId: String, links: Set<String>, entries: Map<String, TemplateEntry>) {
        write(context, load(context).filter { it.name != name } + WorkoutTemplate("t${System.currentTimeMillis()}", name, groupId, links, entries))
    }

    fun delete(context: Context, id: String): List<WorkoutTemplate> {
        val next = load(context).filter { it.id != id }
        write(context, next)
        return next
    }

    /** Modelo deste treino: o escolhido agora (se for do mesmo grupo) ou o que já tinha sido aplicado a ele. */
    fun forWorkout(context: Context, workoutId: String?, groupId: String?): WorkoutTemplate? {
        if (workoutId == null) return null
        val all = load(context)
        if (pendingId != null && System.currentTimeMillis() - pendingAt > 60_000) pendingId = null
        val chosen = pendingId?.let { id -> all.firstOrNull { it.id == id && it.groupId == groupId } }
        if (chosen != null) {
            pendingId = null
            prefs(context).edit().putString("w_$workoutId", chosen.id).apply()
            return chosen
        }
        val applied = prefs(context).getString("w_$workoutId", null)
        return all.firstOrNull { it.id == applied }
    }
}
