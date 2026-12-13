// 13/12 (dono): trava da "Entrar como" no Time ADM. Cada linha confere que uma proteção continua no código;
// se alguma sumir, a publicação para.
import { readFileSync } from 'node:fs'

const ler = (f) => { try { return readFileSync(new URL('../' + f, import.meta.url), 'utf8') } catch { return '' } }
const falhas = []
const trava = (nome, ok) => { console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}`); if (!ok) falhas.push(nome) }
const torre = ler('src/Torre.tsx')
const ec = ler('src/entrarComo.ts')
const painel = ler('src/EntrarComo.tsx')

trava('"Entrar como" só aparece para o dono e nunca na conta do próprio dono', /const souDono = ehDono\(auth\.currentUser\)/.test(torre) && /\{souDono && p\.email !== DONO && \(p\.nt \|\| p\.op\) && <button[^\n]*abrirEm\(p\.uid, 'entrar'\)/.test(torre))
trava('Pede a senha de 6 dígitos antes de entrar', (painel.match(/pin\.length !== 6/g) ?? []).length === 2 && /<CaixasPin /.test(painel) && /pin \}\)/.test(ec))
trava('Abre numa aba nova (o login do Time ADM não muda) e marca a aba', /window\.open\('', '_blank'\)/.test(ec) && /janela\.opener = null/.test(ec) && /#passe=\$\{codigo\}&espelho=1/.test(ec))
trava('A aba em branco fecha se a entrada não der certo', /janela\?\.close\(\)/.test(ec))
trava('Registro das entradas aparece no Registro de acessos', /<EntradasComo \/>/.test(torre) && /ref\(db, 'seguranca\/espelho'\)/.test(ec))

if (falhas.length) { console.error(`\n${falhas.length} trava(s) da "Entrar como" falharam: uma proteção sumiu do código.`); process.exit(1) }
console.log('\nTravas da "Entrar como": todas ok.')
