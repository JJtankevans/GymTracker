// @ts-nocheck
// PORTE FIEL de Gold Confetti Burst (OriginKit). Gerado por scripts/port-confetti.mjs; não editar à mão.
// Delivered by Originkit · stack: react
// Set these props to match the Originkit preview:
//   advanced={{"flow":43,"drift":6,"grain":0,"fadeMs":1100,"holdMs":14200,"leadMs":600,"lightX":-30,"lightY":-50,"ambient":12,"cycleMs":19000,"sizeMax":40,"sizeMin":16,"spinMax":420,"spinMin":120,"depthMax":130,"depthMin":70,"glowSize":14,"haloSize":45,"vignette":0,"aspectMax":3,"bokehSize":6,"specPower":40,"tintShare":3,"bokehCount":5,"sliverLift":25,"haloOpacity":30,"pocketDepth":60,"pointerPush":30,"bokehOpacity":30,"pointerRadius":25}}
const RenderTarget = {
  current: () => "preview",
  hasRestrictions: () => false,
  canvas: "canvas",
  export: "export",
  preview: "preview",
  thumbnail: "thumbnail",
};

import * as React from "react"
import { useEffect, useRef } from "react"
/** Tuning values. Stripped at publish; the tuned values are baked in here. */
const ADVANCED_DEFAULTS = {
    flow: 43,
    depthMin: 70,
    depthMax: 130,
    drift: 6,
    sizeMin: 16,
    sizeMax: 40,
    aspectMax: 3,
    spinMin: 120,
    spinMax: 420,
    ambient: 12,
    sliverLift: 25,
    lightX: -30,
    lightY: -50,
    specPower: 40,
    glowSize: 14,
    haloSize: 45,
    haloOpacity: 30,
    glowColor: "#FFB43C",
    hotColor: "#FFF0B8",
    tintColor: "#C24A16",
    tintShare: 3,
    bokehCount: 5,
    bokehSize: 6,
    bokehOpacity: 30,
    pocketDepth: 60,
    leadMs: 600,
    pointerRadius: 25,
    pointerPush: 30,
    grain: 0,
    vignette: 0,
    hover: 50,
}

// ── moved controls (builder) ──
/**
 * Controls moved in the builder: into Advanced, out of it, or into groups of
 * their own. The code reads each one where it was first written, so the props
 * are put back in that shape before anything reads them.
 */
const MOVED_CONTROLS: { into: Record<string, string>; out: Record<string, string> } = {"into":{"color":"colours","glowColor":"colours","hotColor":"colours","tintColor":"colours"},"out":{"hover":"advanced","glowColor":"advanced","hotColor":"advanced","tintColor":"advanced"}}
/** The "Colours" group's defaults, for when Framer passes it unopened. */
const COLOURS_DEFAULTS = { color: "#D99A2B", glowColor: "#FFB43C", hotColor: "#FFF0B8", tintColor: "#C24A16" }
const GROUP_FALLBACKS: Record<string, any> = { advanced: ADVANCED_DEFAULTS, colours: COLOURS_DEFAULTS }
function withMovedControls(props: any): any {
    const out = { ...props }
    for (const [k, g] of Object.entries(MOVED_CONTROLS.into)) out[k] = props?.[g]?.[k] ?? GROUP_FALLBACKS[g]?.[k]
    for (const [k, g] of Object.entries(MOVED_CONTROLS.out)) {
        if (out[k] !== undefined) out[g] = { ...(out[g] ?? {}), [k]: out[k] }
    }
    return out
}
// ── /moved controls ──

const TAU = Math.PI * 2
const DEG = Math.PI / 180
const SH = 32
const SP = 6
const REF = [217, 154, 43]
const STOPS = [
    [40, 18, 2],
    [100, 52, 6],
    [170, 100, 18],
    [218, 150, 36],
    [245, 195, 70],
    [255, 228, 130],
]

function hash3(i: number, j: number, k: number): number {
    let x =
        (Math.imul(i | 0, 374761393) +
            Math.imul(j | 0, 668265263) +
            Math.imul(k | 0, 1440662683)) |
        0
    x = Math.imul(x ^ (x >>> 13), 1274126177)
    x ^= x >>> 16
    x = Math.imul(x, -2048144789)
    x ^= x >>> 13
    return (x >>> 0) / 4294967296
}

function vnoise(x: number, y: number): number {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const u = xf * xf * (3 - 2 * xf)
    const v = yf * yf * (3 - 2 * yf)
    const a = hash3(xi, yi, 7)
    const b = hash3(xi + 1, yi, 7)
    const c = hash3(xi, yi + 1, 7)
    const d = hash3(xi + 1, yi + 1, 7)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function smoothstep(a: number, b: number, x: number): number {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}

function parseColor(c: any, fb: number[]): number[] {
    if (typeof c !== "string") return fb
    const s = c.trim()
    if (s[0] === "#") {
        let h = s.slice(1)
        if (h.length === 3 || h.length === 4)
            h = h
                .split("")
                .map((ch) => ch + ch)
                .join("")
        if (h.length >= 6) {
            const n = parseInt(h.slice(0, 6), 16)
            if (!isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
        }
        return fb
    }
    const m = s.match(/rgba?\(([^)]+)\)/i)
    if (m) {
        const parts = m[1]
            .split(/[\s,\/]+/)
            .filter(Boolean)
            .map(parseFloat)
        if (parts.length >= 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2]))
            return [parts[0], parts[1], parts[2]]
    }
    return fb
}

function deriveRamp(base: number[]): number[][] {
    return STOPS.map((s) =>
        s.map((c, ch) => Math.max(0, Math.min(255, (c * base[ch]) / REF[ch])))
    )
}

function rampAt(ramp: number[][], t: number): number[] {
    const pos = Math.min(0.9999, Math.max(0, t)) * (ramp.length - 1)
    const i = Math.floor(pos)
    const f = pos - i
    const a = ramp[i]
    const b = ramp[i + 1]
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}

function buildLut(base: number[], hot: number[]): string[] {
    const ramp = deriveRamp(base)
    const out: string[] = []
    for (let s = 0; s < SH; s++) {
        const c = rampAt(ramp, s / (SH - 1))
        for (let p = 0; p < SP; p++) {
            const k = p / (SP - 1)
            const r = Math.round(c[0] + (hot[0] - c[0]) * k)
            const g = Math.round(c[1] + (hot[1] - c[1]) * k)
            const b = Math.round(c[2] + (hot[2] - c[2]) * k)
            out.push(`rgb(${r},${g},${b})`)
        }
    }
    return out
}

function makeSprite(inner: number[], outer: number[], soft: boolean): HTMLCanvasElement {
    const c = document.createElement("canvas")
    c.width = 128
    c.height = 128
    const g = c.getContext("2d")!
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    if (soft) {
        grad.addColorStop(0, `rgba(${outer[0]},${outer[1]},${outer[2]},1)`)
        grad.addColorStop(0.55, `rgba(${outer[0]},${outer[1]},${outer[2]},0.45)`)
        grad.addColorStop(1, `rgba(${outer[0]},${outer[1]},${outer[2]},0)`)
    } else {
        grad.addColorStop(0, `rgba(${inner[0]},${inner[1]},${inner[2]},1)`)
        grad.addColorStop(0.18, `rgba(${inner[0]},${inner[1]},${inner[2]},0.85)`)
        grad.addColorStop(0.45, `rgba(${outer[0]},${outer[1]},${outer[2]},0.35)`)
        grad.addColorStop(1, `rgba(${outer[0]},${outer[1]},${outer[2]},0)`)
    }
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    return c
}

/**
 * Gold foil confetti streaming across the frame at a set angle, each piece tumbling in 3D.
 *
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 1200
 * @framerIntrinsicHeight 800
 */
export default function GoldConfettiBurst(props: any) {
    props = withMovedControls(props)
    const {
        background = "#000000",
        color = "#D99A2B",
        speed = 44,
        angle = 0,
        count = 1400,
        scale = 100,
        glint = 60,
        mode = "stream",
        burst = {},
        style,
    } = props

    const rootRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const propsRef = useRef<any>(null)
    propsRef.current = { background, color, speed, angle, count, scale, glint, mode, burst, advanced: props.advanced }

    useEffect(() => {
        const root = rootRef.current
        const canvas = canvasRef.current
        if (!root || !canvas) return
        const ctx = canvas.getContext("2d")
        if (!ctx) return

        const mq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null
        const rt = RenderTarget.current()
        const frozen = rt === RenderTarget.thumbnail || rt === RenderTarget.export || !!(mq && mq.matches)
        const STILL_T = 6

        const size = { w: 0, h: 0, dpr: 1 }
        let simT = 0
        const resize = () => {
            const w = root.offsetWidth
            const h = root.offsetHeight
            const dpr = Math.min(2, window.devicePixelRatio || 1)
            size.w = w
            size.h = h
            size.dpr = dpr
            canvas.width = Math.max(1, Math.round(w * dpr))
            canvas.height = Math.max(1, Math.round(h * dpr))
            if (frozen) draw(STILL_T)
        }

        const ptr = { x: 0, y: 0, inside: false, down: false, over: 0, downE: 0 }
        const onMove = (e: PointerEvent) => {
            if (e.target !== root) return
            ptr.x = e.offsetX
            ptr.y = e.offsetY
            ptr.inside = true
        }
        const onEnter = (e: PointerEvent) => {
            ptr.inside = true
            if (e.target === root) {
                ptr.x = e.offsetX
                ptr.y = e.offsetY
            }
        }
        const onLeave = () => {
            ptr.inside = false
        }
        const onDown = (e: PointerEvent) => {
            ptr.down = true
            if (e.target === root) {
                ptr.x = e.offsetX
                ptr.y = e.offsetY
            }
        }
        const onUp = () => {
            ptr.down = false
        }
        root.addEventListener("pointermove", onMove)
        root.addEventListener("pointerenter", onEnter)
        root.addEventListener("pointerleave", onLeave)
        root.addEventListener("pointerdown", onDown)
        window.addEventListener("pointerup", onUp)
        window.addEventListener("pointercancel", onUp)

        // pool, sorted far → near
        let poolN = -1
        let ids = new Int32Array(0)
        let zs = new Float32Array(0)
        let us = new Float32Array(0)
        const buildPool = (n: number) => {
            const items: { id: number; z: number; u: number }[] = []
            for (let i = 0; i < n; i++) items.push({ id: i, z: hash3(i, 0, 11), u: hash3(i, 0, 12) })
            items.sort((a, b) => a.z - b.z)
            ids = new Int32Array(n)
            zs = new Float32Array(n)
            us = new Float32Array(n)
            items.forEach((it, q) => {
                ids[q] = it.id
                zs[q] = it.z
                us[q] = it.u
            })
            poolN = n
        }

        let lutKey = ""
        let lutGold: string[] = []
        let lutTint: string[] = []
        let spriteKey = ""
        let glowSprite: HTMLCanvasElement | null = null
        let haloSprite: HTMLCanvasElement | null = null

        const grainCanvas = document.createElement("canvas")
        grainCanvas.width = 128
        grainCanvas.height = 128
        {
            const g = grainCanvas.getContext("2d")!
            const img = g.createImageData(128, 128)
            for (let i = 0; i < img.data.length; i += 4) {
                const v = Math.random() * 255
                img.data[i] = v
                img.data[i + 1] = v
                img.data[i + 2] = v
                img.data[i + 3] = 255
            }
            g.putImageData(img, 0, 0)
        }
        const grainPattern = ctx.createPattern(grainCanvas, "repeat")

        const glints: number[] = []

        function draw(t: number) {
            const p = propsRef.current
            const adv = { ...ADVANCED_DEFAULTS, ...(p.advanced ?? {}) }
            const W = size.w
            const H = size.h
            if (W < 2 || H < 2) return
            const dpr = size.dpr
            ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx!.globalCompositeOperation = "source-over"
            ctx!.globalAlpha = 1
            ctx!.clearRect(0, 0, W, H)

            // flow runs along +x of a field turned by the angle; the field covers the frame
            const ang = ((Number(p.angle) || 0) % 360) * DEG
            const dirC = Math.cos(ang)
            const dirS = Math.sin(ang)
            const Wf = Math.abs(W * dirC) + Math.abs(H * dirS)
            const Hf = Math.abs(W * dirS) + Math.abs(H * dirC)
            const baseN = Math.max(10, Math.min(4000, Math.round(p.count || 0)))
            const n = Math.min(8000, Math.round((baseN * (Wf * Hf)) / (W * H)))
            if (n !== poolN) buildPool(n)

            const hot = parseColor(adv.hotColor, [255, 240, 184])
            const key = `${p.color}|${adv.tintColor}|${adv.hotColor}`
            if (key !== lutKey) {
                lutGold = buildLut(parseColor(p.color, REF), hot)
                lutTint = buildLut(parseColor(adv.tintColor, [194, 74, 22]), hot)
                lutKey = key
            }
            const glowRgb = parseColor(adv.glowColor, [255, 180, 60])
            const sKey = `${adv.glowColor}|${adv.hotColor}`
            if (sKey !== spriteKey || !glowSprite) {
                glowSprite = makeSprite(hot, glowRgb, false)
                haloSprite = makeSprite(hot, glowRgb, true)
                spriteKey = sKey
            }

            const k = H / 800
            const sc = Math.max(0.1, (p.scale || 100) / 100)
            const sMin = Math.max(1, adv.sizeMin * k * sc)
            const sMax = Math.max(sMin + 0.5, adv.sizeMax * k * sc)
            const m = sMax * 1.3 + 4
            const L = Wf + 2 * m
            const baseV = (adv.flow / 100) * Wf
            const dMin = adv.depthMin / 100
            const dMax = adv.depthMax / 100
            const drift = adv.drift / 100
            const amb = adv.ambient / 100
            const sliverLift = adv.sliverLift / 100
            const specPow = Math.max(1, adv.specPower)
            const gl = Math.max(0, p.glint) / 60
            const tintShare = adv.tintShare / 100
            const pocketDepth = Math.min(1, adv.pocketDepth / 100)
            const spinMin = adv.spinMin * DEG
            const spinMax = adv.spinMax * DEG
            const aspMax = Math.max(1.5, adv.aspectMax)
            const hk = Math.max(0, adv.hover) / 50

            // cycle: wave enters from the left at -lead, holds, then thins out everywhere
            const cycleMode = p.mode !== "stream"
            let cycStart = -Infinity
            let G = 1
            if (cycleMode) {
                const bt = { cycleMs: 19000, holdMs: 14200, fadeMs: 1100, ...(p.burst ?? {}) }
                const P = Math.max(1000, bt.cycleMs) / 1000
                const lead = Math.max(0, adv.leadMs) / 1000
                const hold = Math.max(0, bt.holdMs) / 1000
                const fade = Math.max(50, bt.fadeMs) / 1000
                const cyc = Math.floor((t + lead) / P)
                cycStart = cyc * P - lead
                const after = t - cyc * P - hold
                if (after > 0) {
                    const q = after / fade
                    G = q > 3.2 ? 0 : Math.exp(-q * q)
                }
            }
            const startEnv = (tEmit: number): number =>
                cycleMode ? (tEmit < cycStart ? 0 : smoothstep(cycStart, cycStart + 0.12, tEmit)) : 1

            // light, tilted toward the pointer
            const ov = ptr.over * hk
            let lx = adv.lightX / 100
            let ly = adv.lightY / 100
            if (ov > 0) {
                lx += (ptr.x / W - 0.5) * 1.4 * ov
                ly += (ptr.y / H - 0.5) * 1.4 * ov
            }
            const ll = Math.hypot(lx, ly, 1)
            const Lx = lx / ll
            const Ly = ly / ll
            const Lz = 1 / ll
            const hl = Math.hypot(Lx, Ly, Lz + 1)
            const Hx = Lx / hl
            const Hy = Ly / hl
            const Hz = (Lz + 1) / hl

            const R = (adv.pointerRadius / 100) * H
            const pushAmt = (adv.pointerPush / 100) * hk * (ptr.over + ptr.downE * 1.5)

            glints.length = 0
            if (G > 0) {
                for (let q = 0; q < poolN; q++) {
                    const id = ids[q]
                    const z = zs[q]
                    const v = baseV * (dMin + (dMax - dMin) * z)
                    if (v <= 0.01) continue
                    const travel = us[q] * L + v * t
                    const lap = Math.floor(travel / L)
                    const xs = travel - lap * L - m
                    const tEmit = t - (xs + m) / v
                    const e = startEnv(tEmit)
                    if (e <= 0) continue
                    const yn = hash3(id, lap, 1)
                    const dens = 1 - pocketDepth * smoothstep(0.55, 0.85, vnoise(yn * 3.2, tEmit * 2.4))
                    if (hash3(id, lap, 2) >= e * dens) continue
                    const r2 = hash3(id, lap, 11)
                    if (r2 >= G) continue
                    const alpha = Math.min(1, (G - r2) * 8)

                    const age = t - tEmit
                    const fx = xs - Wf / 2
                    const fy = (-0.06 + 1.12 * yn) * Hf + (hash3(id, lap, 3) * 2 - 1) * drift * H * age - Hf / 2
                    let x = W / 2 + fx * dirC - fy * dirS
                    let y = H / 2 + fx * dirS + fy * dirC
                    if (pushAmt > 0.001) {
                        const dx = x - ptr.x
                        const dy = y - ptr.y
                        const d2 = dx * dx + dy * dy
                        if (d2 < R * R) {
                            const d = Math.sqrt(d2) + 0.001
                            let f = 1 - d / R
                            f *= f
                            x += (dx / d) * f * R * pushAmt
                            y += (dy / d) * f * R * pushAmt
                        }
                    }
                    if (x < -m || x > W + m || y < -m || y > H + m) continue

                    const len = (sMin + (sMax - sMin) * hash3(id, lap, 4)) * (0.8 + 0.4 * z)
                    const asp = 1.4 + (aspMax - 1.4) * hash3(id, lap, 5)
                    const hw = len / 2
                    const hh = len / asp / 2

                    const ca = hash3(id, lap, 6) * 2 - 1
                    const pa = hash3(id, lap, 7) * TAU
                    const sa = Math.sqrt(1 - ca * ca)
                    const ax = sa * Math.cos(pa)
                    const ay = sa * Math.sin(pa)
                    const az = ca
                    const w = spinMin + (spinMax - spinMin) * hash3(id, lap, 8)
                    const th = hash3(id, lap, 9) * TAU + w * t
                    const c = Math.cos(th)
                    const s = Math.sin(th)
                    const oc = 1 - c
                    const e1x = c + ax * ax * oc
                    const e1y = az * s + ay * ax * oc
                    const e1z = -ay * s + az * ax * oc
                    const e2x = -az * s + ax * ay * oc
                    const e2y = c + ay * ay * oc
                    const e2z = ax * s + az * ay * oc
                    const nx = e1y * e2z - e1z * e2y
                    const ny = e1z * e2x - e1x * e2z
                    const nz = e1x * e2y - e1y * e2x

                    const b = Math.abs(nx * Lx + ny * Ly + nz * Lz)
                    let sh = amb + (1 - amb) * b
                    const edge = Math.abs(nz)
                    if (edge < 0.2) sh = Math.min(1, sh + sliverLift * (1 - edge / 0.2))
                    const sp = Math.pow(Math.abs(nx * Hx + ny * Hy + nz * Hz), specPow) * gl
                    const si = Math.min(SH - 1, Math.round(sh * (SH - 1)))
                    const pi = Math.min(SP - 1, Math.round(Math.min(1, sp) * (SP - 1)))
                    const lut = hash3(id, lap, 10) < tintShare ? lutTint : lutGold
                    const col = lut[si * SP + pi]

                    const ux = e1x * hw
                    const uy = e1y * hw
                    const vx = e2x * hh
                    const vy = e2y * hh
                    ctx!.globalAlpha = alpha
                    ctx!.beginPath()
                    ctx!.moveTo(x + ux + vx, y + uy + vy)
                    ctx!.lineTo(x - ux + vx, y - uy + vy)
                    ctx!.lineTo(x - ux - vx, y - uy - vy)
                    ctx!.lineTo(x + ux - vx, y + uy - vy)
                    ctx!.closePath()
                    ctx!.fillStyle = col
                    ctx!.fill()
                    if (edge < 0.2) {
                        ctx!.strokeStyle = col
                        ctx!.lineWidth = 1
                        ctx!.stroke()
                    }
                    if (sp > 0.12) glints.push(x, y, Math.min(1.5, sp), len, alpha)
                }
            }

            ctx!.globalCompositeOperation = "lighter"

            // bokeh orbs
            const nb = Math.max(0, Math.min(8, Math.round(adv.bokehCount)))
            const br = (adv.bokehSize / 100) * H * sc
            const mb = br + 4
            const Lb = Wf + 2 * mb
            if (G > 0) {
                for (let i = 0; i < nb; i++) {
                    const id = 50000 + i
                    const v = baseV
                    if (v <= 0.01) break
                    const travel = hash3(id, 0, 12) * Lb + v * t
                    const lap = Math.floor(travel / Lb)
                    const bx = travel - lap * Lb - mb
                    const tEmit = t - (bx + mb) / v
                    const e = startEnv(tEmit)
                    if (e <= 0 || hash3(id, lap, 2) >= e * 0.85) continue
                    const r2 = hash3(id, lap, 11)
                    if (r2 >= G) continue
                    const a = Math.min(1, (G - r2) * 8)
                    const bfx = bx - Wf / 2
                    const bfy = (0.08 + 0.84 * hash3(id, lap, 1)) * Hf - Hf / 2
                    const x = W / 2 + bfx * dirC - bfy * dirS
                    const y = H / 2 + bfx * dirS + bfy * dirC
                    const pulse = 0.6 + 0.4 * Math.sin((t * TAU) / 1.2 + hash3(id, lap, 3) * TAU)
                    const r = br * (0.7 + 0.6 * hash3(id, lap, 4))
                    ctx!.globalAlpha = Math.min(1, (adv.bokehOpacity / 100) * pulse * a)
                    ctx!.drawImage(haloSprite!, x - r, y - r, r * 2, r * 2)
                    const cr = 0.035 * H * sc
                    ctx!.globalAlpha = Math.min(1, 0.9 * pulse * a)
                    ctx!.drawImage(glowSprite!, x - cr, y - cr, cr * 2, cr * 2)
                }
            }

            // glints
            const gs = adv.glowSize * k * sc
            const hs = adv.haloSize * k * sc
            const hOp = adv.haloOpacity / 100
            for (let i = 0; i < glints.length; i += 5) {
                const x = glints[i]
                const y = glints[i + 1]
                const st = glints[i + 2]
                const len = glints[i + 3]
                const a = glints[i + 4]
                const r = gs * (0.6 + 0.6 * Math.min(1.5, len / (sMax * 0.5)))
                ctx!.globalAlpha = Math.min(1, st) * a
                ctx!.drawImage(glowSprite!, x - r, y - r, r * 2, r * 2)
                if (st > 0.6 && hOp > 0) {
                    ctx!.globalAlpha = Math.min(1, hOp * Math.min(1, (st - 0.6) * 2.5)) * a
                    ctx!.drawImage(haloSprite!, x - hs, y - hs, hs * 2, hs * 2)
                }
            }

            // light that follows the pointer
            if (ov > 0.001) {
                ctx!.globalAlpha = Math.min(1, 0.1 * ov)
                ctx!.drawImage(haloSprite!, ptr.x - R, ptr.y - R, R * 2, R * 2)
            }

            ctx!.globalCompositeOperation = "source-over"
            ctx!.globalAlpha = 1

            if (adv.grain > 0 && grainPattern) {
                ctx!.save()
                ctx!.globalAlpha = Math.min(1, (adv.grain / 100) * 0.25)
                ctx!.globalCompositeOperation = "overlay"
                const ox = Math.floor(Math.random() * 128)
                const oy = Math.floor(Math.random() * 128)
                ctx!.translate(-ox, -oy)
                ctx!.fillStyle = grainPattern
                ctx!.fillRect(0, 0, W + 128, H + 128)
                ctx!.restore()
            }

            if (adv.vignette > 0) {
                const vg = ctx!.createRadialGradient(
                    W / 2,
                    H / 2,
                    Math.min(W, H) * 0.3,
                    W / 2,
                    H / 2,
                    Math.hypot(W, H) / 2
                )
                vg.addColorStop(0, "rgba(0,0,0,0)")
                vg.addColorStop(1, `rgba(0,0,0,${Math.min(1, adv.vignette / 100)})`)
                ctx!.fillStyle = vg
                ctx!.fillRect(0, 0, W, H)
            }
        }

        resize()
        const ro = new ResizeObserver(resize)
        ro.observe(root)

        let raf = 0
        let last = -1
        const tick = (now: number) => {
            raf = requestAnimationFrame(tick)
            const dt = last < 0 ? 0 : Math.min(1 / 20, Math.max(0, (now - last) / 1000))
            last = now
            const p = propsRef.current
            simT += dt * (Math.max(0, p.speed) / 50)
            ptr.over += ((ptr.inside ? 1 : 0) - ptr.over) * Math.min(1, dt * 6)
            ptr.downE += ((ptr.down ? 1 : 0) - ptr.downE) * Math.min(1, dt * 8)
            draw(simT)
        }
        if (frozen) draw(STILL_T)
        else raf = requestAnimationFrame(tick)

        return () => {
            cancelAnimationFrame(raf)
            ro.disconnect()
            root.removeEventListener("pointermove", onMove)
            root.removeEventListener("pointerenter", onEnter)
            root.removeEventListener("pointerleave", onLeave)
            root.removeEventListener("pointerdown", onDown)
            window.removeEventListener("pointerup", onUp)
            window.removeEventListener("pointercancel", onUp)
        }
    }, [])

    return (
        <div
            ref={rootRef}
            style={{
                position: "relative",
                overflow: "hidden",
                width: "100%",
                height: "100%",
                minWidth: 0,
                minHeight: 0,
                ...style,
                background,
            }}
        >
            <canvas
                ref={canvasRef}
                style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    display: "block",
                    pointerEvents: "none",
                }}
            />
        </div>
    )
}


