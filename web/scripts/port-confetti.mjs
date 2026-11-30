// Gera src/fx/GoldConfetti.tsx a partir do original do OriginKit (cache em Runtime/docs/originkit-cache).
// Miolo intocado (folhas que giram em 3D, luz, brilhos, ciclo de entrada e esvaziamento); só muda a casca:
// fundo transparente (vira uma camada por cima da tela) e sem o tamanho mínimo do Framer.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const src = readFileSync(new URL('../../../Runtime/docs/originkit-cache/gold-confetti-burst.txt', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const start = src.indexOf('```')
let code = src.slice(src.indexOf('\n', start) + 1, src.lastIndexOf('```')).replace(/^\/\* eslint-disable \*\/\n/, '')
const swap = (a, b) => { if (!code.includes(a)) throw new Error('não achei: ' + a); code = code.replace(a, () => b) }
swap('ctx!.fillStyle = p.background || "#000000"\n            ctx!.fillRect(0, 0, W, H)', 'ctx!.clearRect(0, 0, W, H)')
swap('minWidth: 1200,', 'minWidth: 0,')
swap('minHeight: 800,', 'minHeight: 0,')
const head = `// @ts-nocheck
// PORTE FIEL de Gold Confetti Burst (OriginKit). Gerado por scripts/port-confetti.mjs; não editar à mão.
`
mkdirSync(new URL('../src/fx/', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/fx/GoldConfetti.tsx', import.meta.url), head + code)
console.log('ok', (head + code).split('\n').length, 'linhas')
