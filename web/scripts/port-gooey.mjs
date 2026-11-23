// Gera src/fx/gooey.ts a partir do porte fiel do Runtime (Runtime/public/gooey.js, original: OriginKit "gooey-delete-confirm").
// Só troca a casca: IIFE -> módulo ES e os tokens de cor do Runtime pelos do GymTracker (--pop -> --surface, --p3 -> --danger).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const src = readFileSync(new URL('../../../Runtime/public/gooey.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const start = src.indexOf('const BASE = {'), end = src.indexOf("window.KBGooey = { create };")
if (start < 0 || end < 0) throw new Error('marcadores não encontrados')
let body = src.slice(start, end)
body = body.replace("'var(--pop)'", "'var(--surface)'").replace("'var(--p3)'", "'var(--danger)'")
body = body.replace('function create(opts = {}) {', 'export function createGooey(opts: GooeyOptions = {}): GooeyHandle {')
const head = `// @ts-nocheck
// PORTE FIEL de Gooey Delete Confirm (OriginKit, catálogo funcional). Gerado por scripts/port-gooey.mjs a partir de Runtime/public/gooey.js:
// mesmo shader, curvas, tempos e física do original; só mudou a casca (módulo ES) e os tokens de cor (--surface, --danger, --accent do GymTracker).
export interface GooeyOptions { open?: string; confirm?: string; cancel?: string; kind?: 'danger' | 'accent'; size?: number; autoOpen?: boolean; onConfirm?: () => void; onCancel?: () => void }
export interface GooeyHandle { el: HTMLDivElement; focus: () => void; destroy: () => void }
`
mkdirSync(new URL('../src/fx/', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/fx/gooey.ts', import.meta.url), head + body)
console.log('ok', (head + body).length, 'bytes')
