// PORTE FIEL de Stretch Pill Toggle (OriginKit, catálogo funcional), a partir do porte web (web/src/fx/stretch.ts).
// Mesma geometria (44×20), mesmas curvas e tempos, mesma mola do vidro e o mesmo shader de lente (GLSL → AGSL).
// Só trocou a casca: Compose; a lente precisa de RuntimeShader (Android 13+), antes disso o botão só estica.
package com.vitoroliveira.gymtracker.ui.components

import android.graphics.RuntimeShader
import android.os.Build
import android.provider.Settings
import androidx.annotation.RequiresApi
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

private const val W = 44f
private const val H = 20f
private const val INSET = W * 38f / 1000f
private const val KW = W * 57f / 100f
private const val KH = H - 2 * INSET
private const val TRAVEL = W - 2 * INSET - KW
private const val TRAVEL_MS = 200f
private const val COLOR_MS = 300f
private const val STRETCH = 0.5f
private const val LEAD = 0.7f
private const val OMEGA = 26f
private const val ZETA_UP = 0.5f
private const val ZETA_DOWN = 0.78f
private const val LINGER_MS = 110f
private const val SWELL = 1.4f
private val M = max(0.6f * H, 0.35f * W)

private fun bezier(x1: Float, y1: Float, x2: Float, y2: Float): (Float) -> Float {
    fun sample(u: Float, a: Float, b: Float) = 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u
    fun deriv(u: Float, a: Float, b: Float) = 3 * a * (1 - u) * (1 - u) + 6 * (b - a) * u * (1 - u) + 3 * (1 - b) * u * u
    return { t ->
        if (t <= 0f) 0f else if (t >= 1f) 1f else {
            var u = t
            repeat(8) {
                val d = deriv(u, x1, x2)
                if (abs(d) >= 1e-6f) u = (u - (sample(u, x1, x2) - t) / d).coerceIn(0f, 1f)
            }
            sample(u, y1, y2)
        }
    }
}

private val EASE = bezier(0.45f, 0f, 0.55f, 1f)

private class Tween(var from: Float, var to: Float, var start: Float = 0f, var dur: Float = 0f) {
    fun t(now: Float) = if (dur <= 0f) 1f else ((now - start) / dur).coerceIn(0f, 1f)
    fun at(now: Float) = if (dur <= 0f) to else from + (to - from) * EASE(t(now))
}

/** Estado da animação: as duas bordas do botão (a da frente corre, a de trás atrasa), a cor e o vidro. */
private class Run(on: Boolean) {
    var on = on
    val move = Tween(if (on) 1f else 0f, if (on) 1f else 0f)
    var stretchy = false
    val color = Tween(move.to, move.to)
    var left = move.to
    var right = move.to
    var c = move.to
    var g = 0f
    var gv = 0f

    fun edges(now: Float) {
        val t = move.t(now)
        val e = EASE(t)
        val k = if (stretchy) STRETCH else 0f
        val a = LEAD.coerceIn(0.3f, 1f)
        val uL = (t / a).coerceIn(0f, 1f)
        val lead = 1 - (1 - uL) * (1 - uL)
        val uT = ((t - (1 - a)) / a).coerceIn(0f, 1f)
        val trail = uT * uT
        val lw = e + (lead - e) * k
        val tw = e + (trail - e) * k
        val d = move.to - move.from
        if (d >= 0) { left = move.from + d * tw; right = move.from + d * lw }
        else { left = move.from + d * lw; right = move.from + d * tw }
        c = color.at(now)
    }
}

private const val LENS = """
uniform float uDensity;
uniform float uM;
uniform float4 uTrack;
uniform float4 uTrackCol;
uniform float4 uBg;
uniform float4 uKnob;
uniform float uAlpha;
uniform float uRefr;
uniform float uHi;
uniform float uDisp;
float sdPill(float2 p, float2 b) {
    float r = min(b.x, b.y);
    float2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float4 scene(float2 q) {
    float d = sdPill(q - (uTrack.xy + uTrack.zw * 0.5), uTrack.zw * 0.5);
    float a = clamp(0.5 - d * uDensity, 0.0, 1.0) * uTrackCol.a;
    float4 bg = float4(uBg.rgb * uBg.a, uBg.a);
    return float4(uTrackCol.rgb * a, a) + bg * (1.0 - a);
}
half4 main(float2 fragCoord) {
    float2 vP = fragCoord / uDensity + float2(uM, uM);
    float2 p = vP - uKnob.xy;
    float2 hb = uKnob.zw;
    float kr = min(hb.x, hb.y);
    float d = sdPill(p, hb);
    float inside = clamp(0.5 - d * uDensity, 0.0, 1.0);
    float ds = sdPill(p - float2(0.0, kr * 0.16), hb * 0.98);
    float shadow = 0.16 * (1.0 - smoothstep(-kr * 0.2, kr * 0.55, ds));
    float4 outc = float4(0.0, 0.0, 0.0, shadow * (1.0 - inside));
    if (inside > 0.0) {
        float e = 0.5;
        float2 n = float2(sdPill(p + float2(e, 0.0), hb) - sdPill(p - float2(e, 0.0), hb),
                          sdPill(p + float2(0.0, e), hb) - sdPill(p - float2(0.0, e), hb));
        n = n / max(length(n), 0.0001);
        float t = max(-d, 0.0);
        float u = clamp(1.0 - t / (kr * 0.42), 0.0, 1.0);
        float bend = 1.0 - sqrt(max(0.0, 1.0 - u * u));
        float2 off = n * bend * uRefr * kr * 0.5;
        float2 base = uKnob.xy + p * (1.0 - 0.04 * uRefr) + off;
        float2 dv = off * uDisp * 0.35;
        float4 sg = scene(base);
        float3 col = float3(scene(base + dv).r, sg.g, scene(base - dv).b);
        float a = sg.a;
        float l = dot(col, float3(0.299, 0.587, 0.114));
        col = max(mix(float3(l), col, 1.08) * 1.03 + 0.02 * a, 0.0);
        float2 ld = normalize(float2(-0.55, -0.83));
        float rim = pow(u, 3.0);
        float spec = (pow(max(dot(n, ld), 0.0), 2.0) + 0.55 * pow(max(dot(n, -ld), 0.0), 2.0)) * rim;
        float line = clamp(1.0 - t * uDensity / 1.4, 0.0, 1.0) * 0.35;
        float w = clamp(uHi * (spec * 0.8 + line + 0.06 * u * u), 0.0, 1.0);
        col = float3(w) + col * (1.0 - w);
        a = w + a * (1.0 - w);
        outc = float4(min(col, float3(a)), a) * inside + outc * (1.0 - inside);
    }
    return half4(outc * uAlpha);
}
"""

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
private class Lens {
    private val shader = RuntimeShader(LENS)
    private val brush = ShaderBrush(shader)

    fun DrawScope.draw(cx: Float, cy: Float, hw: Float, hh: Float, track: Color, bg: Color, alpha: Float) {
        shader.setFloatUniform("uDensity", density)
        shader.setFloatUniform("uM", M)
        shader.setFloatUniform("uTrack", M, M, W, H)
        shader.setFloatUniform("uTrackCol", track.red, track.green, track.blue, track.alpha)
        shader.setFloatUniform("uBg", bg.red, bg.green, bg.blue, bg.alpha)
        shader.setFloatUniform("uKnob", M + cx, M + cy, hw, hh)
        shader.setFloatUniform("uAlpha", alpha)
        shader.setFloatUniform("uRefr", 0.6f)
        shader.setFloatUniform("uHi", 0.7f)
        shader.setFloatUniform("uDisp", 0.3f)
        drawRect(brush, Offset(-M * density, -M * density), Size((W + 2 * M) * density, (H + 2 * M) * density))
    }
}

/** Interruptor do app: toque alterna; segurar e arrastar leva o botão, que assenta no lado mais próximo. */
@Composable
fun StretchSwitch(checked: Boolean, onCheckedChange: (Boolean) -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, label: String? = null) {
    val cs = MaterialTheme.colorScheme
    val context = LocalContext.current
    val reduced = remember { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }
    val run = remember { Run(checked) }
    var frame by remember { mutableIntStateOf(0) }
    var pressed by remember { mutableStateOf(false) }
    var dragging by remember { mutableStateOf(false) }
    var dragOn by remember { mutableStateOf(checked) }
    val change by rememberUpdatedState(onCheckedChange)
    val current by rememberUpdatedState(checked)
    val interaction = remember { MutableInteractionSource() }
    val focused by interaction.collectIsFocusedAsState()
    val shownOn = if (dragging) dragOn else checked

    LaunchedEffect(shownOn, pressed, dragging) {
        var now = withFrameNanos { it } / 1_000_000f
        if (run.on != shownOn) {
            run.on = shownOn
            if (!dragging) {
                run.stretchy = true
                run.move.from = (run.left + run.right) / 2
                run.move.to = if (shownOn) 1f else 0f
                run.move.start = now
                run.move.dur = if (reduced) 0f else TRAVEL_MS
            }
            run.color.from = run.c
            run.color.to = if (shownOn) 1f else 0f
            run.color.start = now
            run.color.dur = if (reduced) 0f else COLOR_MS
        } else if (!dragging) {
            // soltou depois de arrastar sem trocar de lado: o botão volta ao lugar
            val target = if (shownOn) 1f else 0f
            if (run.move.to != target) {
                val p = (run.left + run.right) / 2
                run.stretchy = false
                run.move.from = p
                run.move.to = target
                run.move.start = now
                run.move.dur = if (reduced) 0f else TRAVEL_MS * max(0.35f, abs(target - p))
            }
        }
        var last = now
        while (true) {
            run.edges(now)
            val dt = min((now - last) / 1000f, 1f / 20f)
            last = now
            val moving = run.move.dur > 0 && now < run.move.start + run.move.dur + LINGER_MS
            val want = if (!reduced && (pressed || moving)) 1f else 0f
            if (reduced) { run.g = want; run.gv = 0f } else {
                val z = if (want == 1f) ZETA_UP else ZETA_DOWN
                var rem = dt
                while (rem > 1e-6f) {
                    val h = min(rem, 1f / 240f)
                    run.gv += (-2 * z * OMEGA * run.gv - OMEGA * OMEGA * (run.g - want)) * h
                    run.g += run.gv * h
                    rem -= h
                }
                if (abs(run.g - want) < 1e-3f && abs(run.gv) < 1e-2f) { run.g = want; run.gv = 0f }
            }
            frame++
            val done = !pressed && !dragging && now >= run.move.start + run.move.dur && now >= run.color.start + run.color.dur && run.g == 0f && run.gv == 0f
            if (done) break
            now = withFrameNanos { it } / 1_000_000f
        }
    }

    val lens = remember { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) Lens() else null }
    val trackOff = cs.onSurface.copy(alpha = 0.22f)
    val knobBorderOn = lerp(cs.primary, Color.Black, 0.45f)

    Box(
        modifier
            .size(width = 52.dp, height = 48.dp)
            // o texto ao lado não pertence ao interruptor: sem isto o leitor de tela anuncia só "interruptor"
            .semantics { if (label != null) contentDescription = label }
            .alpha(if (enabled) 1f else 0.4f)
            .toggleable(value = checked, enabled = enabled, role = Role.Switch, interactionSource = interaction, indication = null, onValueChange = { change(it) })
            .pointerInput(enabled) {
                if (!enabled) return@pointerInput
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    pressed = true
                    val start = if (current) 1f else 0f
                    var dx = 0f
                    val slop = awaitHorizontalTouchSlopOrCancellation(down.id) { c, over -> c.consume(); dx = over }
                    if (slop != null) {
                        dragOn = current
                        dragging = true
                        fun follow() {
                            val p = (start + dx / (TRAVEL * density)).coerceIn(0f, 1f)
                            run.move.from = p; run.move.to = p; run.move.dur = 0f; run.stretchy = false
                            run.left = p; run.right = p
                            dragOn = p > 0.5f
                            frame++
                        }
                        follow()
                        horizontalDrag(slop.id) { c -> dx = c.position.x - down.position.x; c.consume(); follow() }
                        val result = dragOn
                        dragging = false
                        if (result != current) change(result)
                    }
                    pressed = false
                }
            },
        contentAlignment = Alignment.Center
    ) {
        Canvas(Modifier.requiredSize(W.dp, H.dp)) {
            frame // redesenha a cada quadro da animação
            val d = density
            val track = lerp(trackOff, cs.primary, run.c)
            drawRoundRect(track, size = size, cornerRadius = CornerRadius(size.height / 2))
            if (focused) drawRoundRect(cs.primary, Offset(-4 * d, -4 * d), Size(size.width + 8 * d, size.height + 8 * d), CornerRadius(size.height / 2 + 4 * d), Stroke(2 * d))
            var l = INSET + TRAVEL * run.left
            var r = INSET + KW + TRAVEL * run.right
            l = max(INSET * 0.35f, l)
            r = min(W - INSET * 0.35f, r)
            if (r - l < KH) r = l + KH
            val glass = if (lens != null) run.g.coerceIn(0f, 1f) else 0f
            val swell = 1 + (SWELL - 1) * run.g
            val cx = (l + r) / 2
            val cy = INSET + KH / 2
            val kw = (r - l) * swell
            val kh = KH * swell
            val knobAlpha = 1 - glass
            if (knobAlpha > 0f) {
                val corner = CornerRadius(kh / 2 * d)
                val topLeft = Offset((cx - kw / 2) * d, (cy - kh / 2) * d)
                val knobSize = Size(kw * d, kh * d)
                drawRoundRect(Color.Black.copy(alpha = 0.15f * knobAlpha), topLeft + Offset(-0.26f * d, 0.4f * d), knobSize, corner)
                drawRoundRect(lerp(Color.White, cs.onPrimary, run.c).copy(alpha = knobAlpha), topLeft, knobSize, corner)
                drawRoundRect(lerp(Color(0xFF9EA3AA), knobBorderOn, run.c).copy(alpha = knobAlpha), topLeft, knobSize, corner, Stroke(d))
            }
            if (glass > 0.003f && lens != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                with(lens) { draw(cx, cy, (r - l) / 2 * swell, KH / 2 * swell, track, cs.surface, glass) }
            }
        }
    }
}
