/*
 * Central de conexões (dono 22/12, desenho C · Mesa por órgão). Os dois sentidos:
 *  - "Entregamos": um órgão recebe uma chave para LER dados do Nosso Time (clientes e tipos escolhidos, só leitura,
 *    com prazo e limite por dia; corta na hora).
 *  - "Recebemos": o Time ADM guarda a chave que o órgão deu, e o servidor busca os dados sozinho. Dono 27/12: vale para vários
 *    clientes, e cada um diz em qual página do painel do Nosso Time o dado entra (destinos).
 * Tudo que muda passa pelo servidor (functions/conexoes.js do nossotime, função conexoesAdm em São Paulo).
 * O app só LÊ conexoes, conexoes_registro e conexoes_eventos. A chave nova aparece uma vez, só na resposta,
 * e nunca é gravada aqui (nem no banco, nem no aparelho).
 */
import { get, limitToLast, query, ref } from 'firebase/database'
import { auth, db, instituicaoDe, type Cliente } from './lib'

export const URL_CONEXOES = 'https://southamerica-east1-timeoperacao-eb6d2.cloudfunctions.net/conexoesAdm'
/** Endereço que o órgão usa para ler (vai junto da chave, no "Como o órgão usa"). */
export const URL_API = 'https://southamerica-east1-timeoperacao-eb6d2.cloudfunctions.net/apiNossoTime'

export type Tipo = 'plano' | 'comandos' | 'vistorias' | 'chamados' | 'indicadores' | 'reunioes'
export const TIPOS: { id: Tipo; t: string; curto: string }[] = [
  { id: 'plano', t: 'Plano da gestão', curto: 'Plano' },
  { id: 'comandos', t: 'Comandos e prazos', curto: 'Comandos' },
  { id: 'vistorias', t: 'Vistorias', curto: 'Vistorias' },
  { id: 'chamados', t: 'Chamados', curto: 'Chamados' },
  { id: 'indicadores', t: 'Indicadores públicos', curto: 'Indicadores' },
  { id: 'reunioes', t: 'Reuniões', curto: 'Reuniões' },
]
export const DIAS = [{ v: 30, t: '30 dias' }, { v: 90, t: '90 dias' }, { v: 365, t: '1 ano' }]
export const LIMITES = [{ v: 300, t: '300 leituras' }, { v: 500, t: '500 leituras' }, { v: 2000, t: '2.000 leituras' }, { v: 10000, t: '10.000 leituras' }]
export const A_CADA = [{ v: 1, t: '1 hora' }, { v: 2, t: '2 horas' }, { v: 6, t: '6 horas' }, { v: 24, t: '1 dia' }]
export const CABECALHOS = [
  { v: 'Authorization', t: 'Authorization (Bearer)' }, { v: 'X-API-Key', t: 'X-API-Key' }, { v: 'apikey', t: 'apikey' }, { v: 'chave-api-dados', t: 'chave-api-dados (Portal da Transparência)' },
  { v: 'nenhum', t: 'Não precisa de chave (dado público)' },
]
export const SEM_CHAVE = 'nenhum'
/** Página só do dado recebido, no fim das páginas do painel. */
export const NOVA = 'nova'

/** Para onde o dado vai: a página do painel de cada cliente. */
export type Destino = { pagina: string; titulo?: string; nome?: string; em?: number; ok?: boolean; resultado?: string }
export type Destinos = Record<string, Destino>
export type Permissoes = Record<string, Partial<Record<Tipo, true>>>
export type Conexao = {
  id: string; sentido: 'sai' | 'entra'; orgao: string; sub?: string; estado: 'ativa' | 'cortada'; criado_em: number; criado_por?: string; cortada_em?: number
  // entregamos
  prefixo?: string; permissoes?: Permissoes; vale_ate?: number; limite_dia?: number; total?: number; ultimo_acesso?: number; uso?: Record<string, number>
  // recebemos
  traz?: string; host?: string; cliente?: string; cliente_nome?: string; destinos?: Destinos; a_cada_h?: number; cabecalho?: string; ultima_busca?: number; busca_ok?: boolean; ultimo_resultado?: string; registros?: number; proxima?: number; erro_desde?: number
}
export type Situacao = { t: string; tom: 'ok' | 'aviso' | 'erro' | 'novo' }

/** Dia de Maceió (AAAA-MM-DD), igual ao servidor. */
export const diaDe = (ms = Date.now()) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10)
const DIA = 864e5

export function situacao(c: Conexao, agora = Date.now()): Situacao {
  if (c.estado === 'cortada') return { t: c.sentido === 'sai' ? 'Cortada' : 'Desligada', tom: 'erro' }
  if (c.sentido === 'entra') {
    if (c.busca_ok === false) return { t: c.ultimo_resultado || 'A última busca falhou', tom: 'erro' }
    if (!c.ultima_busca) return { t: 'Esperando a primeira busca', tom: 'novo' }
    return { t: 'Trazendo dados', tom: 'ok' }
  }
  const vale = c.vale_ate ?? 0
  if (vale < agora) return { t: 'Venceu', tom: 'erro' }
  const falta = Math.ceil((vale - agora) / DIA)
  if (falta <= 7) return { t: falta <= 1 ? 'Vence amanhã' : `Vence em ${falta} dias`, tom: 'aviso' }
  if (!c.ultimo_acesso) return { t: 'Esperando o primeiro uso', tom: 'novo' }
  return { t: 'Ativa', tom: 'ok' }
}

async function chamar<T>(corpo: Record<string, unknown>): Promise<T> {
  const tk = await auth.currentUser?.getIdToken()
  if (!tk) throw new Error('Entre de novo no Time ADM.')
  const r = await fetch(URL_CONEXOES, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify(corpo) }).catch(() => null)
  if (!r) throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.')
  const j = (await r.json().catch(() => ({}))) as T & { erro?: string }
  if (!r.ok) throw new Error(j.erro || 'Não deu agora. Tente de novo em instantes.')
  return j
}

export async function carregarConexoes(): Promise<Conexao[]> {
  const s = await get(ref(db, 'conexoes'))
  return Object.entries((s.val() ?? {}) as Record<string, Omit<Conexao, 'id'>>).map(([id, c]) => ({ ...c, id }))
    .sort((a, b) => a.orgao.localeCompare(b.orgao, 'pt-BR'))
}

export type LinhaRegistro = { em: number; texto: string; tom: Situacao['tom'] }
/** Registro: as ações (criada, cortada, trocada) e as leituras contadas por dia, mais novas primeiro. */
export async function carregarRegistro(c: Conexao, clientes: Cliente[]): Promise<LinhaRegistro[]> {
  const [ev, rg] = await Promise.all([
    get(query(ref(db, `conexoes_eventos/${c.id}`), limitToLast(60))).catch(() => null),
    get(query(ref(db, `conexoes_registro/${c.id}`), limitToLast(30))).catch(() => null),
  ])
  const nomeCli = (id: string) => clientes.find((x) => x.id === id)?.nome ?? id
  const nomeTipo = (id: string) => TIPOS.find((x) => x.id === id)?.t ?? id
  const l: LinhaRegistro[] = Object.values((ev?.val() ?? {}) as Record<string, { em: number; texto: string; tipo?: string }>)
    .map((e) => ({ em: e.em, texto: e.texto, tom: e.tipo === 'erro' ? 'erro' : e.tipo === 'ok' ? 'ok' : 'novo' }))
  type Dia = Record<string, { n: number; erros?: number; ultimo: number; dado?: string; cliente?: string; ultimo_resultado?: string }>
  for (const dia of Object.values((rg?.val() ?? {}) as Record<string, Dia>)) for (const [k, x] of Object.entries(dia)) {
    if (k === 'buscas') l.push({ em: x.ultimo, texto: `${x.n} ${x.n === 1 ? 'busca' : 'buscas'} no dia${x.erros ? `, ${x.erros} com erro` : ''}. Última: ${x.ultimo_resultado ?? ''}`, tom: x.erros ? 'erro' : 'ok' })
    else l.push({ em: x.ultimo, texto: `${x.n} ${x.n === 1 ? 'leitura' : 'leituras'} de ${nomeTipo(x.dado ?? '')} de ${nomeCli(x.cliente ?? '')}`, tom: 'ok' })
  }
  return l.sort((a, b) => b.em - a.em)
}

export type LinhaTodos = LinhaRegistro & { orgao: string; id: string; sentido: Conexao['sentido'] }
/** Dono 22/12: "Todos os órgãos": o registro de todas as conexões juntas, do mais novo ao mais antigo, com o nome do órgão. */
export async function carregarRegistroTodos(l: Conexao[], clientes: Cliente[]): Promise<LinhaTodos[]> {
  const partes = await Promise.all(l.map((c) => carregarRegistro(c, clientes).then((r) => r.map((x) => ({ ...x, orgao: c.orgao, id: c.id, sentido: c.sentido }))).catch(() => [] as LinhaTodos[])))
  return partes.flat().sort((a, b) => b.em - a.em)
}
/** Filtro por data do registro de todos: hoje, 7 dias, 30 dias ou tudo (dia de Maceió). */
export const PERIODOS = [{ v: 'hoje', t: 'Hoje' }, { v: '7', t: '7 dias' }, { v: '30', t: '30 dias' }, { v: 'tudo', t: 'Tudo' }] as const
export type Periodo = (typeof PERIODOS)[number]['v']
export function noPeriodo(em: number, p: Periodo, agora = Date.now()): boolean {
  if (p === 'tudo') return true
  if (p === 'hoje') return diaDe(em) === diaDe(agora)
  return em >= agora - Number(p) * DIA
}

/** O que a última busca trouxe (guardado no cliente onde os dados entram). */
export async function carregarRecebido(c: Conexao, clientes: Cliente[], cliente = c.cliente): Promise<{ em: number; registros: number; dados?: unknown; grande_demais?: boolean } | null> {
  const cli = clientes.find((x) => x.id === cliente)
  if (!cli) return null
  const s = await get(ref(db, `instituicoes_extensoes/${instituicaoDe(cli)}/conexoes/${c.id}`)).catch(() => null)
  return (s?.val() ?? null) as { em: number; registros: number; dados?: unknown } | null
}

export const criarSaida = (b: { orgao: string; sub: string; permissoes: Permissoes; dias: number; limite: number }) => chamar<{ id: string; chave: string }>({ acao: 'criar', ...b })
export const guardarEntrada = (b: { orgao: string; sub: string; traz: string; url: string; cabecalho: string; chave: string; destinos: Destinos; a_cada_h: number }) =>
  chamar<{ id: string; ok: boolean; resultado: string; registros: number }>({ acao: 'guardarEntrada', ...b })
export const cortar = (id: string) => chamar<{ ok: true }>({ acao: 'cortar', id })
export const reativar = (id: string) => chamar<{ ok: true }>({ acao: 'reativar', id })
export const renovar = (id: string, dias: number) => chamar<{ vale_ate: number }>({ acao: 'renovar', id, dias })
export const mudarPermissoes = (id: string, permissoes: Permissoes, limite?: number) => chamar<{ ok: true }>({ acao: 'permissoes', id, permissoes, limite })
export const trocarChave = (id: string) => chamar<{ chave: string }>({ acao: 'novaChave', id })
export const apagarConexao = (id: string) => chamar<{ ok: true }>({ acao: 'apagar', id })
export const buscarAgora = (id: string) => chamar<{ ok: boolean; resultado: string; registros: number }>({ acao: 'buscar', id })
export const mudarEntrada = (id: string, b: { chave?: string; url?: string; a_cada_h?: number; destinos?: Destinos; cabecalho?: string }) =>
  chamar<{ ok: boolean; resultado?: string }>({ acao: 'mudarEntrada', id, ...b })

export type Paginas = { paginas: { id: string; nome: string; assunto: string }[]; por_cliente: Record<string, string[]> }
/** As páginas que o painel de cada cliente tem: quem diz é o servidor, com a mesma lista do Nosso Time. */
export const carregarPaginas = () => chamar<Paginas>({ acao: 'paginas' })
/** As páginas de um cliente, juntas por assunto, na ordem do painel. */
export function paginasPorAssunto(p: Paginas, cliente: string): [string, Paginas['paginas']][] {
  const dele = new Set(p.por_cliente[cliente] ?? []), l = new Map<string, Paginas['paginas']>()
  for (const x of p.paginas) if (dele.has(x.id)) l.set(x.assunto, [...(l.get(x.assunto) ?? []), x])
  return [...l]
}
export const nomeDaPagina = (d: Destino, p: Paginas | null) => (d.pagina === NOVA ? d.titulo || 'Página nova' : !d.pagina ? 'Sem página ainda' : p?.paginas.find((x) => x.id === d.pagina)?.nome ?? 'Página do painel')
/** Conexão de antes de 27/12: um cliente só, sem página escolhida. */
export const destinosDe = (c: Conexao): Destinos => c.destinos ?? (c.cliente ? { [c.cliente]: { pagina: '', nome: c.cliente_nome } } : {})
/** O que falta para guardar; vazio = pode. */
export function faltaDestino(d: Destinos, nome: (id: string) => string): string {
  const l = Object.entries(d)
  if (!l.length) return 'Escolha pelo menos um cliente.'
  const sem = l.find(([, x]) => !x.pagina)
  return sem ? `Escolha a página de ${nome(sem[0])}.` : ''
}

/** Iniciais do órgão para o avatar. */
export const iniciais = (n: string) => n.split(/\s+/).filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || n.slice(0, 2).toUpperCase()
export const dataCurta = (ms?: number) => (ms ? new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', year: 'numeric' }) : '')
export const quandoCurto = (ms?: number) => {
  if (!ms) return ''
  const d = Date.now() - ms
  if (d < 60e3) return 'agora'
  if (d < 3600e3) return `há ${Math.round(d / 60e3)} min`
  if (diaDe(ms) === diaDe()) return 'hoje ' + new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Maceio', hour: '2-digit', minute: '2-digit' })
  return new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}
