/*
 * Dono 22/12: "esse erro aí fica aparecendo toda hora. Eu atualizo, ele sai... trave para que não volte mais."
 * A faixa "O banco recusou a gravação" vinha da leitura da lista de clientes logo depois de entrar: uma recusa passageira
 * do banco ficava presa na tela. Estas travas conferem que a recusa passageira é lida de novo sozinha e que a faixa some.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Recusa passageira do banco ao ler os clientes: renova o login e lê de novo': async ({ carregar }) => {
    const { lerFirme } = await carregar('/src/lerFirme.ts')
    let vez = 0, renovou = 0
    const r = await lerFirme(async () => { if (++vez < 3) { const e = new Error('Permission denied'); e.code = 'PERMISSION_DENIED'; throw e } return 'lista' },
      async () => { renovou++ }, async () => undefined)
    certo(r === 'lista' && vez === 3 && renovou === 2, 'a leitura recusada uma vez não é feita de novo (a faixa de erro volta)')
    let outro = 0
    try { await lerFirme(async () => { outro++; throw new Error('Sem internet') }, async () => undefined, async () => undefined) } catch { /* esperado */ }
    certo(outro === 1, 'erro que não é recusa do banco não deve ser repetido')
    let sempre = 0, falhou = false
    try { await lerFirme(async () => { sempre++; throw new Error('permission_denied') }, async () => undefined, async () => undefined) } catch { falhou = true }
    certo(falhou && sempre === 4, 'recusa de verdade tem que parar depois de 4 tentativas e avisar')
  },
  'Faixa de erro do Início some sozinha e não diz "gravação" para uma leitura': ({ ler }) => {
    const a = ler('src/App.tsx')
    const i = a.indexOf('lerFirme(() => carregarClientes().then(corrigirMaceio)')
    certo(i > 0, 'a lista de clientes voltou a ser lida sem nova tentativa (lerFirme)')
    const f = a.slice(a.lastIndexOf('useEffect(() => {', i), a.indexOf('}, [usuario, acesso])', i))
    certo(/if \(!usuario\) \{ setErro\(''\); setClientes\(null\); return \}/.test(f), 'a faixa de erro não é limpa ao sair da conta')
    certo(/setClientes\(l\); setErro\(''\)/.test(f), 'a faixa de erro não some quando a leitura dá certo')
    certo(!/traduzirErro\(x\)\)\)?\s*$/.test(f) && /recusado\(x\) \? 'O banco recusou a leitura/.test(f), 'a recusa da leitura voltou a aparecer como "recusou a gravação"')
    certo(!/carregarClientes\(\)\.then\(corrigirMaceio\)\.then\(setClientes\)\.catch\(\(x\) => setErro/.test(a), 'voltou a leitura antiga que prende a faixa de erro na tela')
  },
}
