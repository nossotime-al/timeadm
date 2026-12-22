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
  'Conexões: nenhum texto fala em IA': ({ ler }) => {
    const sem = (x) => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
    certo(!/\bIA\b|intelig[eê]ncia artificial/i.test(sem(ler('src/Conexoes.tsx') + ler('src/conexoesDados.ts'))), 'apareceu "IA" num texto da Central de conexões')
  },
}
