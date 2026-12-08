package com.vitoroliveira.gymtracker.ui.muscleGroup

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.TimePickerDialog
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.vitoroliveira.gymtracker.MainActivity
import com.vitoroliveira.gymtracker.R
import com.vitoroliveira.gymtracker.presentation.schedule.nextReminder
import com.vitoroliveira.gymtracker.ui.components.StretchSwitch
import java.util.Calendar
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalDateTime

/** Lembrete de treino nos dias da agenda (#566). Tudo no aparelho: nenhum servidor envolvido. */
object TrainingReminder {
    private const val PREFS = "gymtracker_reminder"
    private const val CHANNEL = "training_reminder"
    private const val NOTIFICATION_ID = 4301

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun enabled(context: Context) = prefs(context).getBoolean("on", false)
    fun hour(context: Context) = prefs(context).getInt("hour", 18)
    fun minute(context: Context) = prefs(context).getInt("minute", 0)

    fun set(context: Context, on: Boolean, hour: Int = hour(context), minute: Int = minute(context)) {
        prefs(context).edit().putBoolean("on", on).putInt("hour", hour).putInt("minute", minute).apply()
        schedule(context)
    }

    private fun today(): LocalDate = Calendar.getInstance().let { LocalDate(it.get(Calendar.YEAR), it.get(Calendar.MONTH) + 1, it.get(Calendar.DAY_OF_MONTH)) }

    /** Chamado ao terminar um treino: hoje não precisa mais lembrar. */
    fun markTrainedToday(context: Context) {
        if (prefs(context).getString("trained", null) == today().toString()) return
        prefs(context).edit().putString("trained", today().toString()).apply()
        schedule(context)
    }

    private fun trainedToday(context: Context) = prefs(context).getString("trained", null) == today().toString()

    private fun alarm(context: Context) = PendingIntent.getBroadcast(
        context, 0, Intent(context, TrainingReminderReceiver::class.java),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    /** (Re)agenda o próximo aviso conforme a agenda e o horário; cancela se estiver desligado. */
    fun schedule(context: Context) {
        val manager = context.getSystemService(AlarmManager::class.java) ?: return
        val pending = alarm(context)
        manager.cancel(pending)
        if (!enabled(context)) return
        val c = Calendar.getInstance()
        val now = LocalDateTime(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH), c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE))
        val next = nextReminder(PrefsScheduleStore(context).load().keys, now, hour(context), minute(context), trainedToday(context)) ?: return
        val at = Calendar.getInstance().apply { clear(); set(next.year, next.monthNumber - 1, next.dayOfMonth, next.hour, next.minute) }
        // sem alarme exato (exigiria permissão especial): o sistema pode atrasar alguns minutos
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.timeInMillis, pending)
    }

    fun show(context: Context) {
        if (!enabled(context) || trainedToday(context)) return
        // a agenda pode ter mudado (ou sido apagada ao sair da conta) depois de o alarme ser marcado
        if (today().dayOfWeek.ordinal + 1 !in PrefsScheduleStore(context).load().keys) return
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannel(NotificationChannel(CHANNEL, "Lembrete de treino", NotificationManager.IMPORTANCE_DEFAULT))
        val open = PendingIntent.getActivity(
            context, 1, Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        manager.notify(
            NOTIFICATION_ID,
            NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Hoje é dia de treino")
                .setContentText("Está na sua agenda da semana. Toque para abrir.")
                .setContentIntent(open)
                .setAutoCancel(true)
                .build()
        )
    }
}

class TrainingReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // o mesmo receptor serve para o alarme e para religar depois de reiniciar o aparelho ou atualizar o app
        if (intent.action != Intent.ACTION_BOOT_COMPLETED && intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) TrainingReminder.show(context)
        TrainingReminder.schedule(context)
    }
}

/** Linha do lembrete dentro da agenda da semana. */
@Composable
fun TrainingReminderRow(hasDays: Boolean) {
    val context = LocalContext.current
    var on by remember { mutableStateOf(TrainingReminder.enabled(context)) }
    var hour by remember { mutableStateOf(TrainingReminder.hour(context)) }
    var minute by remember { mutableStateOf(TrainingReminder.minute(context)) }
    var denied by remember { mutableStateOf(false) }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        denied = !granted
        on = granted
        TrainingReminder.set(context, granted)
    }
    fun toggle(value: Boolean) {
        if (value && Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            permission.launch(Manifest.permission.POST_NOTIFICATIONS)
            return
        }
        denied = false
        on = value
        TrainingReminder.set(context, value)
    }
    Column(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Lembrar nos dias com treino", fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            StretchSwitch(checked = on, onCheckedChange = { toggle(it) }, label = "Lembrar nos dias com treino")
        }
        if (on) TextButton(onClick = {
            TimePickerDialog(context, { _, h, m -> hour = h; minute = m; TrainingReminder.set(context, true, h, m) }, hour, minute, true).show()
        }) { Text("Horário: %02d:%02d".format(hour, minute)) }
        val note = when {
            denied -> "Sem permissão para notificações: ligue nas configurações do Android."
            on && !hasDays -> "Escolha pelo menos um dia abaixo para o lembrete funcionar."
            on -> "Não avisa se você já treinou no dia. O Android pode atrasar alguns minutos."
            else -> null
        }
        note?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}
