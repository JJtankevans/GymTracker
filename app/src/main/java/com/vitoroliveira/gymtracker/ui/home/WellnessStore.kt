package com.vitoroliveira.gymtracker.ui.home

import android.content.Context
import com.vitoroliveira.gymtracker.presentation.body.Wellness
import kotlinx.datetime.LocalDate

/** Sono e energia por dia, guardados só neste aparelho (porte de `web/src/wellness.ts`). */
object WellnessStore {
    private const val PREFS = "gymtracker_wellness"

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun load(context: Context): Map<LocalDate, Wellness> =
        prefs(context).all.mapNotNull { (key, value) ->
            val day = runCatching { LocalDate.parse(key) }.getOrNull() ?: return@mapNotNull null
            val parts = (value as? String)?.split(';') ?: return@mapNotNull null
            day to Wellness(parts.getOrNull(0)?.toIntOrNull(), parts.getOrNull(1)?.toIntOrNull())
        }.toMap()

    fun save(context: Context, day: LocalDate, value: Wellness) {
        prefs(context).edit().putString(day.toString(), "${value.sleepH ?: ""};${value.energy ?: ""}").apply()
    }
}
