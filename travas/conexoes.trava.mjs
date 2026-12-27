/*
 * Dono 22/12: Central de conexões (desenho C · Mesa por órgão). Dar acesso a um órgão por chave e receber dados de outro sistema.
 * Travas: a tela está no menu; a chave nova aparece uma vez e nunca é guardada no aparelho nem no banco pelo app;
 * o app não grava nada das conexões direto no banco (tudo pelo servidor, que confere); cortar pede confirmação;
 * a situação de cada conexão (vencida, cortada, perto de vencer, busca recusada) aparece certa; nenhum texto fala em IA.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Conexões: no menu das três aparências, entre Acessos e Relatórios': ({ ler }) => {
    const c = ler('src/Casca.tsx'), a = ler('src/App.tsx')
    certo(/\{ a: 'acessos'[^\n]*\n[^\n]*\n\s*\{ a: 'conexoes', t: 'Conexões'/.test(c), 'a Central de conexões saiu do menu')
    certo(/\{aba === 'conexoes' && <Conexoes clientes=\{clientes\.filter\(\(c\) => !c\.demo\)\} \/>\}/.test(a), 'a aba Conexões não abre a Central (ou mostra o cliente de demonstração)')
  },
  'Conexões: a chave aparece uma vez e nunca fica guardada pelo app': ({ ler }) => {
    const t = ler('src/Conexoes.tsx'), d = ler('src/conexoesDados.ts')
    certo(!/localStorage\.setItem\([^)]*chave/i.test(t + d) && !/sessionStorage/.test(t + d), 'a chave foi parar no aparelho')
    certo(!/from 'firebase\/database'[\s\S]*\b(set|update|push|remove)\b/.test(d.split('\n').filter((l) => l.startsWith('import')).join('\n')), 'o app voltou a gravar conexões direto no banco (tem que ser pelo servidor)')
    certo(/function ChaveUmaVez/.test(t) && /Ela só aparece agora\./.test(t) && /setChaveDeles\(''\)/.test(t), 'sumiu o aviso de chave única ou a chave do órgão fica na tela')
    certo(/URL_CONEXOES = 'https:\/\/southamerica-east1-timeoperacao-eb6d2\.cloudfunctions\.net\/conexoesAdm'/.test(d), 'o endereço do servidor das conexões mudou')
  },
  'Conexões: cortar, trocar a chave e apagar pedem confirmação': ({ ler }) => {
    const t = ler('src/Conexoes.tsx')
    certo(/onClick=\{\(\) => setConfirmar\('cortar'\)\}/.test(t) && /onClick=\{\(\) => setConfirmar\('trocar'\)\}/.test(t) && /onClick=\{\(\) => setConfirmar\('apagar'\)\}/.test(t), 'um botão de risco age sem confirmar')
  },
  'Conexões: situação certa (cortada, vencida, perto de vencer, busca recusada)': async ({ carregar }) => {
    const { situacao } = await carregar('/src/conexoesDados.ts')
    const ag = Date.UTC(2026, 11, 22, 12), D = 864e5
    certo(situacao({ sentido: 'sai', estado: 'cortada', vale_ate: ag + 90 * D }, ag).tom === 'erro', 'chave cortada não aparece vermelha')
    certo(situacao({ sentido: 'sai', estado: 'ativa', vale_ate: ag - 1 }, ag).t === 'Venceu', 'chave vencida não aparece como vencida')
    certo(situacao({ sentido: 'sai', estado: 'ativa', vale_ate: ag + 5 * D }, ag).tom === 'aviso', 'chave perto de vencer não avisa')
    certo(situacao({ sentido: 'sai', estado: 'ativa', vale_ate: ag + 50 * D, ultimo_acesso: ag }, ag).t === 'Ativa', 'chave em uso não aparece Ativa')
    certo(situacao({ sentido: 'entra', estado: 'ativa', busca_ok: false, ultimo_resultado: 'O sistema deles recusou a chave.' }, ag).tom === 'erro', 'busca recusada não aparece vermelha')
  },
  // dono 22/12 ("Pode fazer"): "Todos os órgãos" no topo da lista abre o registro de todos juntos, mais novo primeiro, com o órgão e filtro por data
  'Conexões: "Todos os órgãos" no topo da lista, com o registro de todos e filtro por data': async ({ ler, carregar }) => {
    const t = ler('src/Conexoes.tsx')
    const i = t.indexOf('<b>Todos os órgãos</b>'), g = t.indexOf("{(['sai', 'entra'] as const).map((s) => (")
    certo(i > 0 && g > 0 && i < g, '"Todos os órgãos" saiu do topo da lista')
    certo(/todos && lista \? <RegistroTodos lista=\{lista\}/.test(t) && /<button type="button" className=\{'cx-reg-org cx-' \+ x\.sentido\} onClick=\{\(\) => abrir\(x\.id\)\}>\{x\.orgao\}<\/button>/.test(t), 'o registro de todos não mostra o órgão em cada linha')
    const { noPeriodo, PERIODOS } = await carregar('/src/conexoesDados.ts')
    const ag = Date.UTC(2026, 11, 22, 15), D = 864e5
    certo(PERIODOS.map((p) => p.v).join() === 'hoje,7,30,tudo', 'o filtro por data mudou')
    certo(noPeriodo(ag - 3600e3, 'hoje', ag) && !noPeriodo(ag - D, 'hoje', ag) && noPeriodo(ag - 6 * D, '7', ag) && !noPeriodo(ag - 8 * D, '7', ag) && noPeriodo(ag - 400 * D, 'tudo', ag), 'o filtro por data não separa os dias certos')
    const d = ler('src/conexoesDados.ts')
    certo(/partes\.flat\(\)\.sort\(\(a, b\) => b\.em - a\.em\)/.test(d), 'o registro de todos deixou de vir do mais novo ao mais antigo')
  },
  // dono 27/12: "escolher mais clientes na opção de receber API", "perguntar pra qual página aquele dado vai alimentar", "saber como vai ser coletada"
  'Conexões: receber dado vale para vários clientes, pergunta a página de cada um e explica como é coletado': async ({ ler, carregar }) => {
    const t = ler('src/Conexoes.tsx')
    certo((t.match(/<ParaOnde /g) ?? []).length === 2 && (t.match(/<ComoColeta /g) ?? []).length === 2, 'a escolha de clientes e páginas ou a explicação da coleta sumiu da nova conexão ou da ficha')
    certo(/Qual página este dado vai alimentar\?/.test(t) && /Página nova, só deste dado/.test(t), 'a tela não pergunta mais a página do dado')
    const { destinosDe, faltaDestino, nomeDaPagina, paginasPorAssunto } = await carregar('/src/conexoesDados.ts')
    const nome = (id) => id.toUpperCase()
    certo(faltaDestino({}, nome) && faltaDestino({ a: { pagina: 'ibge' }, b: { pagina: '' } }, nome) === 'Escolha a página de B.' && faltaDestino({ a: { pagina: 'nova' } }, nome) === '', 'deixa guardar sem cliente ou sem página')
    certo(destinosDe({ cliente: 'a', cliente_nome: 'A' }).a.pagina === '' && destinosDe({ cliente: 'a', destinos: { b: { pagina: 'ibge' } } }).b.pagina === 'ibge', 'conexão antiga, de um cliente só, não abre')
    const p = { paginas: [{ id: 'x', nome: 'X', assunto: 'Saúde' }, { id: 'y', nome: 'Y', assunto: 'Educação' }], por_cliente: { a: ['x'] } }
    certo(JSON.stringify(paginasPorAssunto(p, 'a').map(([s, l]) => [s, l.length])) === '[["Saúde",1]]' && paginasPorAssunto(p, 'z').length === 0, 'mostra página que o painel do cliente não tem')
    certo(nomeDaPagina({ pagina: 'nova', titulo: 'Leitos' }, p) === 'Leitos' && nomeDaPagina({ pagina: 'x' }, p) === 'X' && nomeDaPagina({ pagina: '' }, p) === 'Sem página ainda', 'o nome da página aparece errado')
  },
  'Conexões: nenhum texto fala em IA': ({ ler }) => {
    const sem = (x) => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
    certo(!/\bIA\b|intelig[eê]ncia artificial/i.test(sem(ler('src/Conexoes.tsx') + ler('src/conexoesDados.ts'))), 'apareceu "IA" num texto da Central de conexões')
  },
}
