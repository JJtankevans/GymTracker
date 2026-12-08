// Publica a web na Vercel (projeto gymtracker-web). Uso: node scripts/publicar.cjs [--preparar]
// --preparar (só na primeira vez): cria/liga o projeto e grava as duas variáveis lidas do local.properties.
// Só a chave PÚBLICA (sb_publishable_) é aceita; o valor nunca é impresso.
const { spawnSync } = require('child_process')
const fs = require('fs'), path = require('path')
const WEB = path.join(__dirname, '..'), SCOPE = 'thiagobrito74-9561s-projects'
const props = Object.fromEntries(fs.readFileSync(path.join(WEB, '..', 'local.properties'), 'utf8').split(/\r?\n/).map((l) => /^\s*(SUPABASE_\w+)\s*=\s*(.*?)\s*$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]))
if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(props.SUPABASE_URL || '')) throw new Error('SUPABASE_URL ausente no local.properties')
if (!/^sb_publishable_/.test(props.SUPABASE_KEY || '')) throw new Error('SUPABASE_KEY precisa ser a chave pública (sb_publishable_...)')
const vercel = (args, input) => {
  const r = spawnSync('npx', ['--yes', 'vercel', ...args, '--scope', SCOPE], { cwd: WEB, input, encoding: 'utf8', shell: true })
  const out = ((r.stdout || '') + (r.stderr || '')).split(props.SUPABASE_KEY).join('***')
  console.log(`$ vercel ${args.join(' ').split(props.SUPABASE_KEY).join('***')} → ${r.status}\n`+ out.split('\n').filter((l) => /https:\/\/|Error|error|Linked|Added|Aliased|Production|already/.test(l)).slice(-8).join('\n'))
  return r.status
}
if (process.argv.includes('--preparar')) {
  if (vercel(['link', '--yes', '--project', 'gymtracker-web'])) process.exit(1)
  // a chave publishable é pública por desenho (vai para o navegador de qualquer jeito): gravada como configuração, não segredo
  for (const [nome, valor] of [['VITE_SUPABASE_URL', props.SUPABASE_URL], ['VITE_SUPABASE_KEY', props.SUPABASE_KEY]]) vercel(['env', 'add', nome, '--environment', 'production', '--type', 'config', '--value', valor, '--yes', '--force'])
}
process.exit(vercel(['deploy', '--prod', '--yes']) ? 1 : 0)
