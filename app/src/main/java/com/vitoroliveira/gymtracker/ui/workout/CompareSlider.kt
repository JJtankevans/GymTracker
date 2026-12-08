// PORTE FIEL de Compare Slider (OriginKit, catálogo funcional; original em Runtime/docs/originkit-cache/compare-slider.txt),
// a partir do porte web (web/src/fx/CompareSlider.tsx). Mesmo miolo: as duas imagens empilhadas em tamanho cheio e a de cima
// recortada (nunca redimensionada, para a emenda não aparecer), toque já leva a divisória, mesmas medidas da alça e dos rótulos.
// Só trocou a casca: Compose no lugar de DOM; o teclado vira a ação de acessibilidade "ajustar".
package com.vitoroliveira.gymtracker.ui.workout

import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.drag
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val LABEL_FILL = Color(0x8C000000)
private val ARROW = Color(0x8C000000)

@Composable
private fun BoxScope.Tag(text: String, align: Alignment) {
    Text(
        text, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
        modifier = Modifier.align(align).padding(14.dp).clip(RoundedCornerShape(50)).background(LABEL_FILL).padding(horizontal = 10.dp, vertical = 6.dp)
    )
}

/** [before] aparece à esquerda da divisória e [after] à direita. [start] em porcentagem. */
@Composable
fun CompareSlider(before: Bitmap, after: Bitmap, beforeLabel: String, afterLabel: String, description: String, modifier: Modifier = Modifier, start: Float = 70f) {
    var pos by remember(after) { mutableFloatStateOf(start) }
    Box(
        modifier
            .clip(RoundedCornerShape(12.dp))
            .semantics {
                contentDescription = description
                progressBarRangeInfo = ProgressBarRangeInfo(pos, 0f..100f)
                setProgress { v -> pos = v.coerceIn(0f, 100f); true }
            }
            .pointerInput(after) {
                fun set(x: Float) { if (size.width > 0) pos = (x / size.width * 100f).coerceIn(0f, 100f) }
                awaitEachGesture {
                    val down = awaitFirstDown()
                    down.consume()
                    set(down.position.x)
                    drag(down.id) { change -> change.consume(); set(change.position.x) }
                }
            }
    ) {
        Image(before.asImageBitmap(), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        Image(
            after.asImageBitmap(), null,
            Modifier.fillMaxSize().drawWithContent { clipRect(left = size.width * pos / 100f) { this@drawWithContent.drawContent() } },
            contentScale = ContentScale.Crop
        )
        if (pos > 12f) Tag(beforeLabel, Alignment.BottomStart)
        if (pos < 88f) Tag(afterLabel, Alignment.BottomEnd)
        // linha de 4 e alça de 50 com as duas setas
        Canvas(Modifier.fillMaxSize()) {
            val x = size.width * pos / 100f
            val center = Offset(x, size.height / 2)
            val line = 4.dp.toPx()
            drawRect(Color.White, Offset(x - line / 2, 0f), Size(line, size.height))
            val r = 25.dp.toPx()
            drawCircle(Color.Black.copy(alpha = 0.18f), r + 3.dp.toPx(), center + Offset(0f, 2.dp.toPx()))
            drawCircle(Color.White, r, center)
            val u = 1.dp.toPx()
            fun arrow(dir: Float) {
                // seta de 7×10; as duas separadas por 3
                val cx = center.x + dir * 5f * u
                val path = Path().apply {
                    moveTo(cx - dir * 2f * u, center.y - 4f * u)
                    lineTo(cx + dir * 2f * u, center.y)
                    lineTo(cx - dir * 2f * u, center.y + 4f * u)
                }
                drawPath(path, ARROW, style = Stroke(1.6f * u, cap = StrokeCap.Round, join = StrokeJoin.Round))
            }
            arrow(-1f)
            arrow(1f)
        }
    }
}
