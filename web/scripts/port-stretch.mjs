// Gera src/fx/stretch.ts a partir do porte fiel do Runtime (Runtime/public/stretch.js, original: OriginKit "stretch-pill-toggle").
// Só troca a casca: IIFE -> módulo ES com efeito colateral (varre `.switch`) e o token --accent-fg -> --on-accent do GymTracker.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const src = readFileSync(new URL('../../../Runtime/public/stretch.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const start = src.indexOf('const clamp01'), end = src.lastIndexOf('})();')
if (start < 0 || end < 0) throw new Error('marcadores não encontrados')
let body = src.slice(start, end).split('--accent-fg').join('--on-accent').replace('window.KBStretch = ', 'export const KBStretch = ')
const head = `// @ts-nocheck
// PORTE FIEL de Stretch Pill Toggle (OriginKit, catálogo funcional). Gerado por scripts/port-stretch.mjs a partir de Runtime/public/stretch.js:
// mesma geometria, curvas, mola e shader de lente de vidro do original; só mudou a casca (módulo ES) e o token do texto sobre o acento (--on-accent).
// Anima todo <label class="switch"><input type="checkbox" role="switch"><span class="switch-ui"/></label> da página (ver <Switch/> em ui/Switch.tsx).
`
mkdirSync(new URL('../src/fx/', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/fx/stretch.ts', import.meta.url), head + body)
console.log('ok', (head + body).length)
