/*
 * Pacotão item 8 (dono 21/12): o botão Clientes mostra os clientes ativos (Governo de Alagoas, Prefeitura de Maceió)
 * com as secretarias ativas embaixo, tem busca e cada secretaria abre o painel dela. Vale nas três telas.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Clientes abre nos ativos, com as secretarias embaixo, busca e painel a um toque': ({ ler }) => {
    const tg = ler('src/TelaGrande.tsx'), app = ler('src/App.tsx')
    certo(/useState<Filtro>\('ativo'\)/.test(tg), 'Clientes deixou de abrir só nos clientes ativos')
    certo(/\['ativo', 'Ativos', conta\('ativo'\)\], \['todos', 'Todos', null\]/.test(tg), 'o filtro Ativos sumiu nos modelos Aurora e Marca')
    certo(/className="cl-g-secs"/.test(tg) && /onClick=\{\(\) => abrirCliente\(c\.id\)\} title=\{'Abrir o painel de ' \+ c\.nome\}/.test(tg), 'as secretarias deixaram de aparecer embaixo do cliente, abrindo o painel')
    certo(/Object\.fromEntries\(agrupar\(clientes\)\.map\(\(g\) => \[g\.nome, true\]\)\)/.test(tg), 'no Cockpit as secretarias voltaram a ficar escondidas')
    certo(/placeholder=\{cockpit \? 'Buscar prefeitura, governo, secretaria' : 'Buscar cliente ou secretaria'\}/.test(tg), 'a busca de clientes sumiu')
    certo(/\{tela !== '3' && nivel === 'inicio' && <CartoesGrupos /.test(app) && /tela === '1' && nivel !== 'inicio' && atualG/.test(app), 'no computador o botão Clientes voltou a abrir direto num cliente, sem a lista')
  },
}
