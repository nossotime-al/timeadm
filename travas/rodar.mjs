/*
 * Travas contra volta de erros (dono, 13/12: "fazer com que não volte mais... isso vale pra todas as correções já feitas e novas").
 * Cada erro corrigido ganha uma trava em travas/*.trava.mjs que confere, de verdade, que o erro não voltou.
 * Roda sozinho antes de toda publicação e em toda mudança (faz parte do "npm run build"):
 * se uma trava falha, o site não é gerado, a publicação para e o robô "Bugs" fica vermelho.
 * Regra: toda correção nova só vai ao ar com a trava dela aqui.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import { createServer } from 'vite'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const servidor = await createServer({ root: raiz, configFile: false, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null }, define: { __VERSAO__: '"trava"' } })
const { renderToString } = await import('react-dom/server')
const { createElement } = await import('react')
const ctx = {
  ler: (arq) => readFileSync(join(raiz, arq), 'utf8'),
  carregar: (arq) => servidor.ssrLoadModule(arq),
  desenhar: (Comp, props) => renderToString(createElement(Comp, props)),
  telas: () => readdirSync(join(raiz, 'src')).filter((f) => f.endsWith('.tsx')).map((f) => readFileSync(join(raiz, 'src', f), 'utf8')).join('\n'),
  css: () => readdirSync(join(raiz, 'src')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(raiz, 'src', f), 'utf8')).join('\n'),
}
let falhas = 0, total = 0
const arquivos = readdirSync(join(raiz, 'travas')).filter((f) => f.endsWith('.trava.mjs')).sort()
for (const f of arquivos) {
  const t = await import(pathToFileURL(join(raiz, 'travas', f)).href)
  for (const [nome, conferir] of Object.entries(t.travas)) {
    total++
    try { await conferir(ctx); console.log(`ok   ${nome}`) }
    catch (e) { falhas++; console.error(`FALHOU  ${nome}\n       ${e.message}`) }
  }
}
await servidor.close()
console.log(falhas ? `\n${falhas} trava(s) falharam: um erro já corrigido voltou. Nada é publicado até corrigir.` : `\nAs ${total} travas passaram.`)
process.exit(falhas ? 1 : 0)
