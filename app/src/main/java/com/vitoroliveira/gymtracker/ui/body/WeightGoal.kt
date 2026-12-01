package com.vitoroliveira.gymtracker.ui.body

import android.content.Context
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardType
import com.vitoroliveira.gymtracker.presentation.body.BodyData
import com.vitoroliveira.gymtracker.presentation.body.projectWeight
import com.vitoroliveira.gymtracker.ui.components.todayEpochDay
import com.vitoroliveira.gymtracker.ui.utils.formatKg
import java.time.LocalDate
import java.time.format.DateTimeFormatter

/** Meta de peso com a data estimada pela tendência das últimas 8 semanas (#586). A meta fica só neste aparelho. */
@Composable
fun WeightGoal(body: BodyData) {
    val context = LocalContext.current
    val prefs = remember { context.applicationContext.getSharedPreferences("gymtracker_goal", Context.MODE_PRIVATE) }
    var text by remember { mutableStateOf(prefs.getString("weight_goal", "").orEmpty()) }
    val goal = text.replace(',', '.').toDoubleOrNull()?.takeIf { it in 20.0..400.0 }
    Column(Modifier.fillMaxWidth()) {
        OutlinedTextField(
            value = text,
            onValueChange = { v -> text = v.filter { it.isDigit() || it == ',' || it == '.' }.take(6); prefs.edit().putString("weight_goal", text).apply() },
            label = { Text("Meta de peso (kg), opcional") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal)
        )
        if (goal != null) {
            val p = projectWeight(body.weights.map { it.epochDay to it.kg }, goal, todayEpochDay())
            val latest = body.latestKg ?: return@Column
            val message = when {
                kotlin.math.abs(latest - goal) < 0.25 -> "Você está na meta."
                p == null -> "Registre o peso em pelo menos 3 dias (nas últimas 8 semanas) para ver a previsão."
                p.weeksLeft == null -> "No ritmo atual (${formatKg(kotlin.math.round(p.perWeek * 10) / 10.0)} kg por semana) a meta não se aproxima."
                else -> "No ritmo atual (${formatKg(kotlin.math.round(p.perWeek * 10) / 10.0)} kg por semana), por volta de " +
                    LocalDate.ofEpochDay(p.epochDay!!.toLong()).format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) + "."
            }
            Text(message, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
