import { initializeApp } from 'firebase/app'
import { EmailAuthProvider, getAuth, onAuthStateChanged, reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type MultiFactorResolver, type User } from 'firebase/auth'
import { get, getDatabase, push, ref, remove, set, update } from 'firebase/database'
import { getDownloadURL, getMetadata, getStorage, listAll, ref as sref, uploadBytes, type StorageReference } from 'firebase/storage'
import cfg from './firebase.config.json'
import { comTrava } from './trava'
import { pedeSegundaEtapa, resolvedorDe } from './segundaEtapa'

/*
 * Time ADM (timeadm.site): painel mestre do dono. Mesmo projeto Firebase dos outros apps (timeoperacao-eb6d2).
 * Só o e-mail do dono entra (as regras do banco também barram qualquer outro).
 * Cada cliente é um órgão do Time em Campo: orgaos/{orgao_id}. O cadastro do Time ADM fica em timeadm/clientes.
 * Zero IA: tudo é regra fixa.
 */
const { _leia: _, ...config } = cfg
const app = initializeApp(config)
export const auth = getAuth(app)
export const db = getDatabase(app)
export const storage = getStorage(app)

export const DONO = 'bene.jr84@gmail.com'
export const SITE_OPERACAO = 'https://timeemcampo.site/'
export const SITE_NOSSOTIME = 'https://nossotime.site/'
export const ehDono = (u: User | null) => Boolean(u && u.email === DONO && u.emailVerified)

export const aoMudarSessao = (f: (u: User | null) => void) => onAuthStateChanged(auth, f)
/** Entra. Se o dono ligou as 2 etapas (no Nosso Time), devolve o resolvedor para a tela do código (WhatsApp ou app autenticador). */
export const entrar = (email: string, senha: string) => comTrava(email, async (): Promise<MultiFactorResolver | null> => {
  try { await signInWithEmailAndPassword(auth, email.trim(), senha); return null } catch (e) { if (pedeSegundaEtapa(e)) return resolvedorDe(e); throw e }
})
export const sair = () => signOut(auth)
/** Confirma a senha do dono antes de ações graves (suspender cliente). */
export async function confirmarSenha(senha: string) {
  const u = auth.currentUser
  if (!u?.email) throw new Error('Entre de novo.')
  // com 2 etapas ligadas, o Firebase só pede o código depois de conferir a senha: senha certa basta aqui
  try { await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, senha)) } catch (e) { if (!pedeSegundaEtapa(e)) throw e }
}
export const redefinirSenha = (email: string) => sendPasswordResetEmail(auth, email.trim())

/* --------------------------------------------------------------- modelos prontos (matrizes) */
export type Modulo = 'inspecao' | 'chamados' | 'nosso_time'
export const MODULOS: { id: Modulo; nome: string; site: string }[] = [
  { id: 'inspecao', nome: 'Inspeção', site: 'timeemcampo.site' },
  { id: 'chamados', nome: 'Chamados', site: 'timeemcampo.site' },
  { id: 'nosso_time', nome: 'Nosso Time', site: 'nossotime.site' },
]
export type ModeloId = 'secretaria' | 'prefeitura' | 'governo'
export const MODELOS: { id: ModeloId; numero: number; nome: string; desc: string; ativo: boolean; modulos: Modulo[] }[] = [
  { id: 'secretaria', numero: 3, nome: 'Secretaria Única', desc: 'Uma pasta isolada (ex.: SEMED). Abre direto em Inspeção e Chamados, com as unidades ligadas à pasta.', ativo: true, modulos: ['inspecao', 'chamados'] },
  { id: 'prefeitura', numero: 1, nome: 'Prefeitura (várias secretarias)', desc: 'Gabinete vê todas as pastas; cada secretaria opera isolada. Crie várias secretarias de uma vez, junto com o Gabinete.', ativo: true, modulos: ['inspecao', 'chamados', 'nosso_time'] },
  { id: 'governo', numero: 2, nome: 'Governo do Estado', desc: 'Gabinete do Governador vê todos os órgãos do Estado; cada secretaria estadual opera isolada. Uma logo só: a do Governo. Crie vários órgãos de uma vez, junto com o Gabinete.', ativo: true, modulos: ['inspecao', 'chamados', 'nosso_time'] },
]

/* --------------------------------------------------------------- clientes */
export type Status = 'ativo' | 'implantando' | 'suspenso'
export type Cliente = {
  id: string; nome: string; modelo: ModeloId; status: Status; modulos: Partial<Record<Modulo, boolean>>
  logo_url?: string; cor?: string; prefeitura?: string; criado_em: number; atualizado_em?: number
  /** Nome que vai junto da marca: "Nosso Time Maceió", "Nosso Time Alagoas". */
  marca_nome?: string
  /** Frase da tela de entrada do Nosso Time deste cliente (dono 14/12: nada fixo, cada cliente tem a sua). Vazia = frase geral. */
  marca_frase?: string
  /** Instituição fixa (ex.: "prefeitura-maceio"), quando o nome da prefeitura não dá o mesmo identificador. */
  instituicao?: string
  /** Órgão fixo "Gabinete do Prefeito" (ou do Governador): Prefeito, Vice e Gabinete moram aqui e veem todas as secretarias. */
  gabinete?: boolean
  /** Super secretaria (dono, 08/12): secretaria de governança/coordenação com os mesmos poderes do Governador/Prefeito
   *  (instituicoes/{inst}/config/governanca_org). Vale para o Secretário e o Gabinete do Secretário dela. */
  governanca?: boolean
  /** Código IBGE da cidade (7 números) ou do estado (2 números). Só quando o nome não basta para o motor de coleta achar sozinho. */
  ibge_codigo?: string
  /** B3-01: área da secretaria (educacao, saude, infraestrutura): palavras, ambientes e cor no Time em Campo. */
  area?: 'educacao' | 'saude' | 'infraestrutura' | 'assistencia' | 'outra'
  /** Ambientes da vistoria editados na criação (sem isso, os padrão da área). */
  ambientes?: string[]
  /** Sugestão 46: cliente de demonstração para vendas (criado e apagado pela Sala de demonstração). */
  demo?: boolean
}
export type Usuario = { modulos?: { inspecao?: boolean; abrir?: boolean; resolver?: boolean }; formularios?: Record<string, boolean>; uid: string; nome: string; email: string; role: string; escopo_tela?: string; ativo: boolean; criado_em?: number
  /** dono 21/12: pode pedir (cobrar) apoio de outra secretaria no Time em Campo. O ADM da secretaria já pode. */
  cobra_apoio?: boolean }
export type App = 'op' | 'nt'
export type Convite = { modulos?: { inspecao?: boolean; abrir?: boolean; resolver?: boolean }; app: App; hash: string; role: string; master?: boolean; adm?: boolean; criado_em: number; expira_em: number; usado: boolean; revogado: boolean; usado_em?: number; nome_sugerido?: string }

/** Identificador do órgão a partir do nome: "SEMED Maceió" → "semed-maceio". */
export const slug = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)

export async function carregarClientes(): Promise<Cliente[]> {
  const s = await get(ref(db, 'timeadm/clientes'))
  const lista = Object.values((s.val() ?? {}) as Record<string, Cliente>)
  // o cliente que já existia antes do Time ADM (SEMED Maceió) entra na lista sozinho
  if (!lista.some((c) => c.id === 'semed-maceio')) {
    const c = (await get(ref(db, 'orgaos/semed-maceio/config')).catch(() => null))?.val() as { nome?: string; logo_url?: string; cor?: string } | null
    if (c) {
      const semed: Cliente = { id: 'semed-maceio', nome: c.nome || 'SEMED Maceió', modelo: 'secretaria', status: 'ativo', modulos: { inspecao: true, chamados: true, nosso_time: true }, logo_url: c.logo_url, cor: c.cor, criado_em: Date.now() }
      await set(ref(db, 'timeadm/clientes/semed-maceio'), limpo(semed)).catch(() => undefined)
      lista.push(semed)
    }
  }
  // lista de secretarias de cada prefeitura (Modo Prefeitura do Nosso Time)
  const espelho: Record<string, string> = {}
  for (const c of lista) {
    espelho[`orgaos/${c.id}/config/instituicao`] = instituicaoDe(c)
    if (c.modulos.nosso_time) espelho[`instituicoes/${instituicaoDe(c)}/config/orgaos/${c.id}`] = c.nome
  }
  if (Object.keys(espelho).length) await update(ref(db), espelho).catch(() => undefined)
  return lista.sort((a, b) => a.nome.localeCompare(b.nome))
}

export const limpo = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/** "SEMED Maceió" → "Maceió"; "Prefeitura de São Miguel" → "São Miguel". */
export function nomeDaMarca(nome = ''): string {
  const t = nome.trim()
  const de = t.match(/\b(?:de|do|da|dos|das)\s+(.+)$/i)
  if (de) return de[1].trim()
  const p = t.split(/\s+/)
  return p.length > 1 && p[0] === p[0].toUpperCase() ? p.slice(1).join(' ') : t
}
export const marcaDe = (c: Cliente) => c.marca_nome || nomeDaMarca(c.prefeitura || c.nome)

/**
 * Pedido do dono (29/11): o cliente é a Prefeitura de Maceió, com as secretarias ativas (Educação/SEMED e Saúde)
 * dentro dela, tudo voltado para o Prefeito. Corrige sozinho o cadastro antigo (que tinha a SEMED como Secretaria Única).
 */
const DA_PREFEITURA_MACEIO = ['semed-maceio', 'sms-maceio']
export async function corrigirMaceio(l: Cliente[]): Promise<Cliente[]> {
  const out: Cliente[] = []
  for (const c of l) {
    // 30/11: SEMED e Saúde (SMS) ativas na Prefeitura de Maceió
    const ativar = c.status === 'implantando'
    if (DA_PREFEITURA_MACEIO.includes(c.id) && (ativar || !c.modulos.nosso_time || c.modelo !== 'prefeitura' || c.prefeitura !== 'Prefeitura de Maceió' || c.instituicao !== 'prefeitura-maceio')) {
      const n: Cliente = { ...c, status: ativar ? 'ativo' : c.status, modelo: 'prefeitura', prefeitura: 'Prefeitura de Maceió', instituicao: 'prefeitura-maceio', marca_nome: c.marca_nome || 'Maceió', modulos: { ...c.modulos, nosso_time: true } }
      try { await salvarCliente(n); out.push(n) } catch { out.push(c) }
    } else out.push(c)
  }
  // toda prefeitura (Maceió e as outras) com o seu Gabinete do Prefeito
  for (const c of [...out]) {
    try { const g = await garantirGabinete(c, out); if (g) out.push(g) } catch { /* tenta de novo na próxima vez */ }
  }
  return out.sort((a, b) => a.nome.localeCompare(b.nome))
}

/** Grava o cliente no Time ADM e espelha o que os apps leem em orgaos/{id}/config. */
export async function salvarCliente(c: Cliente) {
  const m = MODELOS.find((x) => x.id === c.modelo)!
  await update(ref(db), limpo({
    [`timeadm/clientes/${c.id}`]: { ...c, atualizado_em: Date.now() },
    [`orgaos/${c.id}/config/nome`]: c.nome,
    [`orgaos/${c.id}/config/modelo`]: m.numero,
    [`orgaos/${c.id}/config/logo_url`]: c.logo_url ?? '',
    [`orgaos/${c.id}/config/cor`]: c.cor ?? '#103656',
    [`orgaos/${c.id}/config/modulos`]: c.modulos,
    [`orgaos/${c.id}/config/suspenso`]: c.status === 'suspenso',
    [`orgaos/${c.id}/config/prefeitura`]: c.prefeitura ?? null,
    [`orgaos/${c.id}/config/marca_nome`]: marcaDe(c),
    [`orgaos/${c.id}/config/marca_frase`]: c.marca_frase?.trim() || null,
    [`orgaos/${c.id}/config/instituicao`]: instituicaoDe(c),
    ...(c.area ? { [`orgaos/${c.id}/config/area`]: c.area } : {}),
    ...(c.ambientes?.length ? { [`orgaos/${c.id}/config/ambientes`]: c.ambientes } : c.ambientes ? { [`orgaos/${c.id}/config/ambientes`]: null } : {}),
    ...(c.modulos.nosso_time ? {
      [`instituicoes/${instituicaoDe(c)}/config/marca_nome`]: marcaDe(c),
      [`instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/config/nome`]: c.nome,
      [`instituicoes/${instituicaoDe(c)}/config/orgaos/${c.id}`]: c.nome,
      [`instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/config/suspenso`]: c.status === 'suspenso',
      [`instituicoes/${instituicaoDe(c)}/config/nome`]: c.prefeitura || c.nome,
      ...(c.gabinete ? { [`instituicoes/${instituicaoDe(c)}/config/gabinete_org`]: c.id } : {}),
    } : {}),
  }))
}

/*
 * Regra do dono (30/11/2026): toda prefeitura (e todo governo) nasce com o órgão fixo "Gabinete do Prefeito"
 * (ou "Gabinete do Governador"), com os perfis Prefeito, Vice-prefeito e Gabinete do Prefeito.
 * As secretarias têm só Secretário e Servidor.
 */
export const chefeDe = (c: Pick<Cliente, 'modelo'>) => (c.modelo === 'governo' ? 'Governador' : 'Prefeito')
export const idGabinete = (c: Pick<Cliente, 'id' | 'prefeitura' | 'instituicao'>) => `gabinete-${instituicaoDe(c)}`.slice(0, 60)
export async function garantirGabinete(base: Cliente, todos: Cliente[]): Promise<Cliente | null> {
  if (base.modelo === 'secretaria' || base.gabinete) return null
  const inst = instituicaoDe(base)
  const ja = todos.find((x) => x.gabinete && instituicaoDe(x) === inst)
  if (ja || await existeOrgao(idGabinete(base))) return null
  const g: Cliente = {
    id: idGabinete(base), nome: `Gabinete do ${chefeDe(base)}`, modelo: base.modelo, status: 'ativo', gabinete: true,
    modulos: { nosso_time: true }, prefeitura: base.prefeitura, instituicao: base.instituicao, marca_nome: base.marca_nome, logo_url: base.logo_url, criado_em: Date.now(),
  }
  await salvarCliente(g)
  return g
}

export async function existeOrgao(id: string) {
  const [a, b] = await Promise.all([get(ref(db, `timeadm/clientes/${id}`)), get(ref(db, `orgaos/${id}/config`))])
  return a.exists() || b.exists()
}

/** A logo é da prefeitura/instituição (Diretriz V15): todas as secretarias dela usam a mesma. */
export const instituicaoDe = (c: Pick<Cliente, 'id' | 'prefeitura' | 'instituicao'>) =>
  c.instituicao ? c.instituicao : c.id === 'semed-maceio' ? 'prefeitura-maceio' : c.prefeitura ? slug(c.prefeitura) : c.id
export const mesmaInstituicao = (a: Cliente, b: Cliente) => instituicaoDe(a) === instituicaoDe(b)

/** Deixa a imagem quadrada 512x512 em PNG (fundo transparente, sem cortar): serve de ícone do app. */
async function quadrado512(arq: File): Promise<Blob> {
  const img = await createImageBitmap(arq)
  const t = 512, c = document.createElement('canvas'); c.width = t; c.height = t
  const g = c.getContext('2d')!
  const k = Math.min((t * 0.9) / img.width, (t * 0.9) / img.height)
  const w = img.width * k, h = img.height * k
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, (t - w) / 2, (t - h) / 2, w, h)
  return new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error('Não consegui preparar a imagem.'))), 'image/png'))
}

/** Sobe a logo oficial já em 512x512 (só o dono pode, pelas regras do Storage). */
export async function enviarLogo(id: string, arq: File): Promise<string> {
  if (!arq.type.startsWith('image/')) throw new Error('Escolha uma imagem (PNG ou JPG).')
  if (arq.size > 8 * 1024 * 1024) throw new Error('A imagem passa de 8 MB. Use uma menor.')
  const png = await quadrado512(arq)
  const r = sref(storage, `timeadm/logos/${id}-${Date.now()}.png`)
  await uploadBytes(r, png, { contentType: 'image/png' })
  return getDownloadURL(r)
}

/** Troca a logo da instituição inteira: todos os clientes dela + o Nosso Time (instituicoes/{inst}/config). */
export async function salvarLogoInstituicao(todos: Cliente[], c: Cliente, url: string): Promise<Cliente[]> {
  const grupo = todos.filter((x) => mesmaInstituicao(x, c))
  if (!grupo.some((x) => x.id === c.id)) grupo.push(c)
  const agora = Date.now()
  const mud: Record<string, unknown> = {}
  for (const x of grupo) {
    mud[`timeadm/clientes/${x.id}/logo_url`] = url
    mud[`timeadm/clientes/${x.id}/atualizado_em`] = agora
    mud[`orgaos/${x.id}/config/logo_url`] = url
  }
  if (grupo.some((x) => x.modulos.nosso_time)) mud[`instituicoes/${instituicaoDe(c)}/config/logo_url`] = url
  await update(ref(db), mud)
  return grupo.map((x) => ({ ...x, logo_url: url }))
}

/* --------------------------------------------------------------- convites e usuários de um cliente */
async function resumo(t: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}
const caminhoConvites = (app: App, c: Pick<Cliente, 'id' | 'prefeitura'>) =>
  app === 'op' ? `orgaos/${c.id}/convites` : `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/convites`

/** Tipos de convite que o Time ADM pode gerar, por app. */
export type NivelConvite = { id: string; t: string; desc: string; dados: Record<string, unknown> }
export const NIVEIS_CONVITE: Record<App, NivelConvite[]> = {
  op: [
    { id: 'op-master', t: 'ADM master (1º ADM)', desc: 'Dono do Time em Campo do cliente: cuida de tudo e convida os outros.', dados: { role: 'adm_operacao', escopo_tela: 'ambos', master: true } },
    { id: 'op-adm', t: 'ADM', desc: 'Administra o Time em Campo: escolas, acessos e convites.', dados: { role: 'adm_operacao', escopo_tela: 'ambos' } },
    { id: 'op-equipe', t: 'Equipe', desc: 'Escolha o que a pessoa pode fazer: Inspeção, Abrir chamado, Resolver chamados (pode marcar mais de um).', dados: {} },
  ],
  // perfis fixos das secretarias (regra do dono 30/11, 01:13): Secretário, Gabinete do Secretário e Servidor
  nt: [
    { id: 'nt-sec', t: 'Secretário(a)', desc: 'Secretário(a) da pasta: vê tudo da secretaria. Aparece no chat do(a) Prefeito(a).', dados: { tipo: 'secretario' } },
    { id: 'nt-gabs', t: 'Gabinete do Secretário', desc: 'Equipe do gabinete do(a) secretário(a): acompanha e cria comandos.', dados: { tipo: 'gabinete' } },
    { id: 'nt-set', t: 'Servidor(a)', desc: 'Servidor(a) da secretaria (escolhe o setor no cadastro).', dados: { tipo: 'setor' } },
  ],
}
/** Perfis fixos do Gabinete do Prefeito (ou do Governador). */
export const niveisGabinete = (c: Pick<Cliente, 'modelo'>): NivelConvite[] => {
  const ch = chefeDe(c)
  return [
    { id: 'nt-pref', t: `${ch}(a)`, desc: `O(A) ${ch.toLowerCase()}(a): vê todas as secretarias e o próprio painel. Já entra como ADM do gabinete.`, dados: { tipo: 'prefeito', master: true } },
    { id: 'nt-vice', t: `Vice-${ch.toLowerCase()}(a)`, desc: 'Vê todas as secretarias.', dados: { tipo: 'vice_prefeito' } },
    { id: 'nt-gabp', t: `Gabinete do ${ch}`, desc: `Equipe do gabinete do(a) ${ch.toLowerCase()}(a): vê todas as secretarias.`, dados: { tipo: 'gabinete_prefeito' } },
  ]
}
/** Permissões combináveis da equipe do Time em Campo (orgaos/{org}/usuarios/{uid}/modulos). */
export type ModulosEquipe = { inspecao: boolean; abrir: boolean; resolver: boolean }
export const dadosEquipe = (m: ModulosEquipe) => ({
  modulos: m,
  role: m.resolver ? 'operador_chamados' : 'inspetor',
  escopo_tela: m.inspecao && (m.abrir || m.resolver) ? 'ambos' : m.inspecao ? 'inspecao' : 'chamados',
})
export const rotuloModulos = (m: { inspecao?: boolean; abrir?: boolean; resolver?: boolean }) =>
  [m.inspecao && 'Inspeção', m.abrir && 'Abrir chamado', m.resolver && 'Resolver chamados'].filter(Boolean).join(' + ') || 'Equipe'
/** Convite de ADM (master ou não) no Time em Campo (op) ou no Nosso Time (nt). Uso único, vence em 72 h, pode ser revogado. */
/**
 * Convite. No Nosso Time, `op` libera junto o Time em Campo com o mesmo link (o Nosso Time cria o acesso de lá
 * ao aceitar: lê orgaos/{org}/convites/{mesmo hash}).
 */
/**
 * Grava com o crachá do login renovado se o banco recusar: quando o e-mail do dono é confirmado depois do login,
 * o crachá antigo continua dizendo "e-mail não confirmado" e as regras recusam até ele ser renovado (pedido do dono 30/11).
 */
async function gravarComCrachaNovo(f: () => Promise<unknown>) {
  try { await f() } catch (e) {
    const t = String((e as { code?: string })?.code ?? '') + String((e as Error)?.message ?? '')
    if (!/permission.denied/i.test(t) || !auth.currentUser) throw e
    await auth.currentUser.getIdToken(true)
    await f()
  }
}

export async function criarConvite(c: Cliente, app: App, nivel: NivelConvite, nome = '', horas: 48 | 72 = 72, op?: { adm: boolean; mods: ModulosEquipe; formularios?: Record<string, boolean> }): Promise<string> {
  const b = crypto.getRandomValues(new Uint8Array(24))
  const token = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const agora = Date.now()
  const hash = await resumo(token)
  const base = { criado_por: auth.currentUser?.uid, criado_em: agora, expira_em: agora + horas * 3600e3, usado: false, revogado: false, nome_sugerido: nome || undefined }
  const forms = op?.formularios && Object.keys(op.formularios).length ? op.formularios : undefined
  const comOp = app === 'nt' && op && (op.adm || op.mods.inspecao || op.mods.abrir || op.mods.resolver || !!forms)
  if (comOp) {
    await gravarComCrachaNovo(() => set(ref(db, `orgaos/${c.id}/convites/${hash}`), limpo({ ...base, origem: 'nossotime', ...(op!.adm ? { role: 'adm_operacao', escopo_tela: 'ambos' } : { ...dadosEquipe(op!.mods), ...(forms ? { formularios: forms } : {}) }) })))
  }
  await gravarComCrachaNovo(() => set(ref(db, `${caminhoConvites(app, c)}/${hash}`), limpo({
    ...base, ...nivel.dados, ...(comOp ? { op: 'ambos', op_modulos: op!.adm ? { inspecao: true, abrir: true, resolver: true } : op!.mods } : {}),
  })))
  return app === 'op'
    ? `${SITE_OPERACAO}?convite=${token}&orgao=${c.id}`
    : `${SITE_NOSSOTIME}?convite=${token}&inst=${instituicaoDe(c)}&org=${c.id}`
}
/** Convite master: o 1º ADM do cliente (mantido para compatibilidade). */
export async function criarConviteMaster(c: Cliente, app: App, nome = '', horas: 48 | 72 = 72): Promise<string> {
  const b = crypto.getRandomValues(new Uint8Array(24))
  const token = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const agora = Date.now()
  const base = { criado_por: auth.currentUser?.uid, criado_em: agora, expira_em: agora + horas * 3600e3, usado: false, revogado: false, nome_sugerido: nome || undefined, master: true }
  await set(ref(db, `${caminhoConvites(app, c)}/${await resumo(token)}`), limpo(app === 'op'
    ? { ...base, role: 'adm_operacao', escopo_tela: 'ambos' }
    : { ...base, tipo: 'secretario' }))
  return app === 'op'
    ? `${SITE_OPERACAO}?convite=${token}&orgao=${c.id}`
    : `${SITE_NOSSOTIME}?convite=${token}&inst=${instituicaoDe(c)}&org=${c.id}`
}
export async function carregarConvites(c: Cliente): Promise<Convite[]> {
  const apps: App[] = c.modulos.nosso_time ? ['op', 'nt'] : ['op']
  const l = await Promise.all(apps.map(async (app) => {
    const s = await get(ref(db, caminhoConvites(app, c))).catch(() => null)
    return Object.entries((s?.val() ?? {}) as Record<string, Omit<Convite, 'hash' | 'app'> & { tipo?: string }>)
      .map(([hash, x]) => ({ ...x, role: x.role ?? x.tipo ?? '', app, hash }))
  }))
  return l.flat().sort((a, b) => b.criado_em - a.criado_em)
}
export const revogarConvite = (c: Cliente, x: Convite) => set(ref(db, `${caminhoConvites(x.app, c)}/${x.hash}/revogado`), true)
export const apagarConvite = (c: Cliente, x: Convite) => remove(ref(db, `${caminhoConvites(x.app, c)}/${x.hash}`))
export const situacaoConvite = (c: Convite) => c.usado ? 'usado' : c.revogado ? 'revogado' : c.expira_em < Date.now() ? 'vencido' : 'valendo'

export async function carregarUsuarios(orgao: string): Promise<Usuario[]> {
  const s = await get(ref(db, `orgaos/${orgao}/usuarios`))
  return Object.entries((s.val() ?? {}) as Record<string, Omit<Usuario, 'uid'>>).map(([uid, u]) => ({ ...u, uid })).sort((a, b) => (a.nome || a.email).localeCompare(b.nome || b.email))
}
/** Dono 21/12: autoridade para pedir (cobrar) apoio de outra secretaria no Time em Campo. Só o Time ADM (Acessos) e o ADM da secretaria dão. */
export const mudarCobraApoio = (orgao: string, uid: string, pode: boolean) => set(ref(db, `orgaos/${orgao}/usuarios/${uid}/cobra_apoio`), pode ? true : null)
export const mudarAtivo = (orgao: string, uid: string, ativo: boolean) => set(ref(db, `orgaos/${orgao}/usuarios/${uid}/ativo`), ativo)

/** Números de um cliente para a auditoria (contagens, sem abrir dados pessoais). */
export async function numerosDoCliente(orgao: string) {
  const [u, i, ch] = await Promise.all([
    get(ref(db, `orgaos/${orgao}/usuarios`)), get(ref(db, `orgaos/${orgao}/inspecoes`)), get(ref(db, `orgaos/${orgao}/chamados`)),
  ].map((p) => p.catch(() => null)))
  const chs = Object.values((ch?.val() ?? {}) as Record<string, { status: string }>)
  return {
    usuarios: Object.values((u?.val() ?? {}) as Record<string, { ativo: boolean }>).filter((x) => x.ativo).length,
    inspecoes: i?.size ?? 0,
    chamadosAbertos: chs.filter((c) => c.status === 'aberto' || c.status === 'andamento').length,
    chamadosResolvidos: chs.filter((c) => c.status === 'resolvido').length,
  }
}

/** Auditoria do Nosso Time do cliente: pessoas, itens e reuniões (só leitura). */
export type MembroNT = { uid: string; nome: string; tipo: string; ativo: boolean; adm?: boolean; email?: string; criado_em?: number; antessala?: boolean; setor_id?: string; setor_nome?: string }
export async function auditoriaNT(c: Cliente) {
  const base = `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}`
  const [m, it, re, ct] = await Promise.all([`${base}/membros`, `${base}/itens`, `${base}/reunioes`, `${base}/contatos`].map((p) => get(ref(db, p)).catch(() => null)))
  const emails = (ct?.val() ?? {}) as Record<string, { email?: string }>
  const membros: MembroNT[] = Object.entries((m?.val() ?? {}) as Record<string, Omit<MembroNT, 'uid'>>).map(([uid, x]) => ({ ...x, uid, email: emails[uid]?.email }))
    .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'))
  const itens = Object.values((it?.val() ?? {}) as Record<string, { status: string; prazo: number }>)
  const agora = Date.now()
  return {
    membros, ativos: membros.filter((x) => x.ativo).length,
    abertos: itens.filter((i) => i.status === 'aberto' || i.status === 'andamento').length,
    atrasados: itens.filter((i) => (i.status === 'aberto' || i.status === 'andamento') && i.prazo < agora).length,
    resolvidos: itens.filter((i) => i.status === 'resolvido').length,
    reunioes: re?.size ?? 0,
    semAcesso: !m,
  }
}

/** Espaço usado pelo cliente: arquivos (fotos, PDFs, anexos) e banco. Os áudios e fotos do chat privado não são abertos (só as duas pessoas leem). */
export async function espacoUsado(c: Cliente, aoAndar?: (arquivos: number) => void) {
  let bytes = 0, arquivos = 0, parou = false
  const pastas: Record<string, { bytes: number; arquivos: number }> = {}
  async function andar(r: StorageReference, rotulo = ''): Promise<void> {
    if (arquivos >= 3000) { parou = true; return }
    const l = await listAll(r).catch(() => null)
    if (!l) return
    for (let i = 0; i < l.items.length; i += 20) {
      const lote = await Promise.all(l.items.slice(i, i + 20).map((x) => getMetadata(x).catch(() => null)))
      for (const md of lote) if (md) { bytes += md.size; arquivos++; const p = (pastas[rotulo || 'Outros'] ??= { bytes: 0, arquivos: 0 }); p.bytes += md.size; p.arquivos++ }
      aoAndar?.(arquivos)
    }
    for (const p of l.prefixes) if (p.name !== 'chats') await andar(p, rotulo || p.name)
  }
  const NOME_PASTA: Record<string, string> = { inspecoes: 'Fotos das inspeções', chamados: 'Fotos dos chamados', relatorios: 'PDFs das inspeções', itens: 'Anexos dos comandos', reunioes: 'Anexos das reuniões' }
  await andar(sref(storage, `orgaos/${c.id}`))
  if (c.modulos.nosso_time) await andar(sref(storage, `nossotime/${instituicaoDe(c)}/${c.id}`))
  const porPasta = Object.entries(pastas).map(([k, v]) => ({ nome: NOME_PASTA[k] ?? k, ...v })).sort((a, b) => b.bytes - a.bytes)
  // banco: tamanho aproximado do que o dono consegue ler
  const nos = [`orgaos/${c.id}/inspecoes`, `orgaos/${c.id}/chamados`, `orgaos/${c.id}/unidades`, `orgaos/${c.id}/usuarios`]
  if (c.modulos.nosso_time) { const b = `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}`; nos.push(`${b}/itens`, `${b}/reunioes`, `${b}/membros`) }
  const snaps = await Promise.all(nos.map((p) => get(ref(db, p)).catch(() => null)))
  const NOME_NO: Record<string, string> = { inspecoes: 'Inspeções', chamados: 'Chamados', unidades: 'Escolas', usuarios: 'Pessoas (Time em Campo)', itens: 'Comandos e chamados', reunioes: 'Reuniões', membros: 'Pessoas (Nosso Time)' }
  const porNo = nos.map((p, k) => ({ nome: NOME_NO[p.split('/').pop()!] ?? p, bytes: snaps[k]?.exists() ? new Blob([JSON.stringify(snaps[k]!.val())]).size : 0 })).sort((a, b) => b.bytes - a.bytes)
  const banco = porNo.reduce((n, x) => n + x.bytes, 0)
  return { bytes, arquivos, banco, parcial: parou, porPasta, porNo }
}
export const tamanho = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(2)} GB`

export function traduzirErro(e: unknown): string {
  const c = (e as { code?: string })?.code ?? ''
  const m = (e as { message?: string })?.message ?? String(e)
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'E-mail ou senha incorretos.'
  if (c.includes('too-many-requests')) return 'Muitas tentativas. Espere alguns minutos.'
  if (c.includes('invalid-verification-code')) return 'Código errado. Confira os 6 números e tente de novo.'
  if (c.includes('code-expired')) return 'O código venceu. Toque em "Mandar de novo".'
  if (c.includes('network')) return 'Sem internet agora. Tente de novo.'
  if (/permission.denied|unauthorized/i.test(c + m)) return 'O banco recusou a gravação. Saia e entre de novo no Time ADM; se continuar, as regras do banco precisam ser publicadas de novo (functions/publicar-tudo.sh).'
  return m
}

/* --------------------------------------------------------------- visão completa do cliente (só leitura) */
/*
 * LGPD: o dono vê o que o cliente vê para administrar, mas
 *  - senha nunca (só "Redefinir senha");
 *  - conversas privadas: só números (quantas mensagens, quando), nunca o texto nem os anexos;
 *  - cada vez que o dono abre uma área de um cliente, fica gravado em timeadm/registro (Registro de acessos).
 */
export type AreaAcesso = 'resumo' | 'pessoas' | 'atividade' | 'ajustes' | 'convites' | 'lixeira' | 'espaco'
export type Acesso = { id: string; cliente: string; cliente_nome: string; area: AreaAcesso | string; em: number; por: string }
const ultimoRegistro = new Map<string, number>()
/** Grava o acesso do dono (no máximo 1 por cliente+área a cada 10 min, para não encher). */
export async function registrarAcesso(c: Pick<Cliente, 'id' | 'nome'>, area: AreaAcesso | string) {
  const k = c.id + '|' + area, agora = Date.now()
  if ((ultimoRegistro.get(k) ?? 0) > agora - 600e3) return
  ultimoRegistro.set(k, agora)
  const id = `${agora}_${Math.random().toString(36).slice(2, 7)}`
  await set(ref(db, `timeadm/registro/${id}`), { cliente: c.id, cliente_nome: c.nome, area, em: agora, por: auth.currentUser?.email ?? '' }).catch(() => undefined)
}
export async function carregarRegistro(limite = 200): Promise<Acesso[]> {
  const s = await get(ref(db, 'timeadm/registro'))
  return Object.entries((s.val() ?? {}) as Record<string, Omit<Acesso, 'id'>>).map(([id, x]) => ({ ...x, id })).sort((a, b) => b.em - a.em).slice(0, limite)
}

/** Presença: quem está com o app aberto agora e quando foi visto por último (presenca/{uid}). */
export type Presenca = { online?: boolean; visto_em?: number }
export async function presencaDoCliente(c: Cliente): Promise<Record<string, Presenca>> {
  const caminhos = [`orgaos/${c.id}/presenca`]
  if (c.modulos.nosso_time) caminhos.push(`instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/presenca`)
  const snaps = await Promise.all(caminhos.map((p) => get(ref(db, p)).catch(() => null)))
  const r: Record<string, Presenca> = {}
  for (const s of snaps) for (const [uid, p] of Object.entries((s?.val() ?? {}) as Record<string, Presenca>)) {
    const a = r[uid]
    r[uid] = { online: Boolean(a?.online || p.online), visto_em: Math.max(a?.visto_em ?? 0, p.visto_em ?? 0) || undefined }
  }
  return r
}
/** "online" só vale se foi visto nos últimos 5 minutos (protege contra app fechado sem avisar). */
export const estaOnline = (p?: Presenca) => Boolean(p?.online && (p.visto_em ?? 0) > Date.now() - 5 * 60e3)

/** Chamados das escolas (Time em Campo): tudo, com fotos antes/depois, relato, histórico e reincidências. */
export type FotoOp = { url: string; em?: number; lat?: number; lng?: number }
export type EventoOp = { em: number; nome: string; acao: string; texto?: string }
export type ChamadoOp = {
  id: string; unidade_id?: number; unidade_nome: string; ambiente: string; categoria_problema: string; situacao_ambiente?: string; descricao?: string
  prioridade: string; status: string; prazo: number; aberto_em: number; aberto_por_nome?: string; responsavel_nome?: string; responsavel_uid?: string
  iniciado_em?: number; resolvido_em?: number; resolvido_por_nome?: string; relato?: string; inspecao_id?: string
  foto_antes?: FotoOp; foto_depois?: FotoOp; historico: EventoOp[]; reincidencias: { em: number; nome: string; descricao?: string; foto?: FotoOp }[]; reincidente: boolean
}
export async function chamadosDoCliente(orgao: string): Promise<ChamadoOp[]> {
  const s = await get(ref(db, `orgaos/${orgao}/chamados`))
  type Bruto = Omit<ChamadoOp, 'id' | 'historico' | 'reincidencias' | 'reincidente'> & { historico?: Record<string, EventoOp>; reincidencias?: Record<string, ChamadoOp['reincidencias'][number]> }
  return Object.entries((s.val() ?? {}) as Record<string, Bruto>).map(([id, x]) => {
    const reinc = Object.values(x.reincidencias ?? {}).sort((a, b) => a.em - b.em)
    return { ...x, id, historico: Object.values(x.historico ?? {}).sort((a, b) => a.em - b.em), reincidencias: reinc, reincidente: reinc.length > 0 }
  }).sort((a, b) => b.aberto_em - a.aberto_em)
}

/** Inspeções (Time em Campo): ambientes com situação, descrição, ocorrências e fotos; observações; PDF. */
export type FotoInsp = { id: string; caption?: string; room?: string; drive?: string; tirada_em?: string; lat?: number; lng?: number }
export type AmbienteInsp = { id: string; name: string; situacao?: string; descricao?: string; categoria_problema?: string; findings?: { item: string; issue: string; action: string; priority: string }[] }
export type InspecaoOp = {
  id: string; unidade: string; unit_id?: number; dia: string; inspetor: string; status: string; pessimos: number; regulares: number; ambientes: number
  rooms: AmbienteInsp[]; fotos: FotoInsp[]; observacoes: { texto: string; quem: string; room?: string }[]; conclusao?: string; resumo?: { nivel?: string; problemas?: number; principais?: string[]; pdf?: string }; pdf?: string
}
export async function inspecoesDoCliente(orgao: string): Promise<InspecaoOp[]> {
  const [i, u, r] = await Promise.all([get(ref(db, `orgaos/${orgao}/inspecoes`)), get(ref(db, `orgaos/${orgao}/unidades`)).catch(() => null), get(ref(db, `orgaos/${orgao}/relatorios`)).catch(() => null)])
  const un = (u?.val() ?? {}) as Record<string, { name?: string }>
  const rel = (r?.val() ?? {}) as Record<string, { pdf_url?: string }>
  type V = { unit_id?: number; inspected_on?: string; inspector?: string; status?: string; rooms?: AmbienteInsp[] | Record<string, AmbienteInsp>; photos?: FotoInsp[] | Record<string, FotoInsp>; observacoes?: InspecaoOp['observacoes'] | Record<string, InspecaoOp['observacoes'][number]>; general_reason?: string; summary?: InspecaoOp['resumo'] }
  const lista = <T,>(x: T[] | Record<string, T> | undefined): T[] => (Array.isArray(x) ? x : Object.values(x ?? {})).filter(Boolean) as T[]
  return Object.entries((i.val() ?? {}) as Record<string, V>).map(([id, v]) => {
    const rooms = lista(v.rooms)
    return {
      id, unit_id: v.unit_id, unidade: un[String(v.unit_id)]?.name ?? `Unidade ${v.unit_id ?? '—'}`, dia: String(v.inspected_on ?? ''), inspetor: v.inspector ?? '', status: v.status ?? '',
      pessimos: rooms.filter((x) => x?.situacao === 'Péssimo').length, regulares: rooms.filter((x) => x?.situacao === 'Regular').length, ambientes: rooms.length,
      rooms, fotos: lista(v.photos).filter((f) => f.drive), observacoes: lista(v.observacoes).filter((o) => typeof o.texto === 'string' && o.texto.trim()), conclusao: v.general_reason, resumo: v.summary,
      pdf: rel[id]?.pdf_url || v.summary?.pdf,
    }
  }).sort((a, b) => b.dia.localeCompare(a.dia))
}

/**
 * B2-01: dados completos de uma inspeção para o Time ADM montar o PDF (mesmo modelo do Time em Campo).
 * Lê a inspeção, a unidade e a identidade do órgão (nome, área e cidade).
 */
export async function inspecaoParaPdf(orgao: string, id: string) {
  const s = await get(ref(db, `orgaos/${orgao}/inspecoes/${id}`))
  if (!s.exists()) throw new Error('A inspeção não existe mais no banco.')
  const v = { id, ...(s.val() as Record<string, unknown>) } as Record<string, unknown> & { unit_id?: number }
  const lista = (x: unknown) => (Array.isArray(x) ? x : Object.values((x as object) ?? {})).filter(Boolean)
  v.rooms = lista(v.rooms).map((r) => ({ ...(r as object), name: String((r as { name?: unknown }).name ?? 'Ambiente') }))
  v.photos = lista(v.photos).map((m) => ({ ...(m as object), caption: String((m as { caption?: unknown }).caption ?? '') }))
  v.observacoes = lista(v.observacoes).map((o) => ({ ...(o as object), texto: String((o as { texto?: unknown }).texto ?? ''), quem: String((o as { quem?: unknown }).quem ?? '') }))
  v.inspected_on = String(v.inspected_on ?? ''); v.inspector = String(v.inspector ?? ''); v.general_reason = String(v.general_reason ?? '')
  const [u, c] = await Promise.all([
    v.unit_id != null ? get(ref(db, `orgaos/${orgao}/unidades/${v.unit_id}`)).catch(() => null) : Promise.resolve(null),
    get(ref(db, `orgaos/${orgao}/config`)).catch(() => null),
  ])
  const un = u?.val() as Record<string, unknown> | null
  return {
    v, config: (c?.val() ?? {}) as { nome?: string; area?: string; cidade?: string; uf?: string; vinculo?: string; orgao?: string; logo_url?: string },
    unidade: un ? { id: Number(v.unit_id), name: '', district: '', kind: '', address: '', cnes: '', status: '', ...un } : undefined,
  }
}

/** Motivo legível de uma falha de leitura do banco. */
export function motivoDoErro(e: unknown): string {
  const t = String((e as { code?: string })?.code ?? '') + ' ' + String((e as Error)?.message ?? e ?? '')
  if (/permission.denied/i.test(t)) return 'O banco recusou a leitura (permissão). Toque em "Tentar de novo": o login é renovado. Se continuar, as regras do banco que estão no ar precisam ser atualizadas.'
  if (/network|offline|failed to fetch|unavailable/i.test(t)) return 'Sem conexão com o banco. Confira a internet e toque em "Tentar de novo".'
  return `Erro ao ler os dados: ${t.trim().slice(0, 160) || 'desconhecido'}.`
}

/** Renova o crachá do login (e-mail confirmado depois do login, regras novas etc.). */
export async function renovarLogin() { if (auth.currentUser) await auth.currentUser.getIdToken(true) }

/** Escolas/unidades do cliente e pendências de reincidência (ambiente péssimo esperando chamado). */
export type UnidadeOp = { id: string; nome: string; bairro?: string; tipo?: string; endereco?: string; arquivada?: boolean }
export async function unidadesDoCliente(orgao: string): Promise<UnidadeOp[]> {
  const s = await get(ref(db, `orgaos/${orgao}/unidades`)).catch(() => null)
  return Object.entries((s?.val() ?? {}) as Record<string, { name?: string; district?: string; kind?: string; address?: string; arquivada?: boolean }>)
    .map(([id, x]) => ({ id, nome: x?.name ?? id, bairro: x?.district, tipo: x?.kind, endereco: x?.address, arquivada: x?.arquivada }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
export async function pendenciasDoCliente(orgao: string): Promise<{ id: string; unidade_id?: number; ambiente?: string; categoria_problema?: string; status?: string; desde?: number; chamado_id?: string }[]> {
  const s = await get(ref(db, `orgaos/${orgao}/pendencias`)).catch(() => null)
  return Object.entries((s?.val() ?? {}) as Record<string, object>).map(([id, x]) => ({ id, ...(x as object) }))
}

/** Lixeira (30 dias) do Time em Campo: só título e quem excluiu. */
export type ItemLixeira = { id: string; titulo: string; tipo: string; excluido_nome?: string; excluido_em: number }
export async function lixeiraDoCliente(orgao: string): Promise<ItemLixeira[]> {
  const s = await get(ref(db, `orgaos/${orgao}/lixeira`)).catch(() => null)
  return Object.entries((s?.val() ?? {}) as Record<string, ItemLixeira>).map(([id, x]) => ({ id, titulo: x.titulo, tipo: x.tipo, excluido_nome: x.excluido_nome, excluido_em: x.excluido_em }))
    .sort((a, b) => b.excluido_em - a.excluido_em)
}

/* --------------------------------------------------------------- Nosso Time do cliente (só leitura) */
const baseNT = (c: Pick<Cliente, 'id' | 'prefeitura'>) => `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}`
export type RegistroNT = { uid?: string; nome: string; em: number; tipo: string; texto?: string; pct?: number; anexos?: { url: string; nome: string }[] }
export type ParticipanteNT = { nome: string; papel: string; aceito?: boolean; concluiu?: boolean; justificativa?: string }
export type ItemNT = {
  id: string; tipo?: string; formato?: string; titulo: string; descricao?: string; nivel?: string; status: string; criado_em: number; prazo?: number; atualizado_em?: number
  criador_nome?: string; criador_assinatura?: string; responsavel_nome?: string; progresso?: number; local?: string
  participantes: ParticipanteNT[]; monitores: string[]; registros: RegistroNT[]
  fechamento?: { nome: string; em: number; texto: string; anexos?: { url: string; nome: string }[] }; rejeicao?: { nome: string; em: number; texto: string }; cancelamento?: { nome: string; em: number; texto: string }
  ultima_cobranca?: number; iniciado_em?: number; iniciado_nome?: string
}
export type ReuniaoNT = {
  id: string; assunto: string; pauta?: string; quando: number; local?: string; link?: string; status: string; criador_nome?: string; criador_tipo?: string
  convidados: { nome: string; status: string; justificativa?: string }[]; participantes: number; ata?: { texto: string; link?: string; em: number; por: string }
}
export type AgendaNT = { id: string; titulo: string; quando: number; local?: string; tipo?: string; obs?: string; por_nome?: string }
export type BlocoNT = { id: string; titulo: string; url: string; tipo: string; quem: string }
export type PedidoNT = { id: string; titulo: string; descricao?: string; nivel?: string; prazo?: number; de_nome?: string; criador_nome?: string; criado_em: number; status: string; resposta?: string }
/** Percentual do item, mesma regra do Nosso Time. */
export function percentualNT(i: ItemNT, bruto?: { responsavel?: string }) {
  if (i.status === 'resolvido') return 100
  if (i.formato === 'simples' || !i.formato) return 0
  if (bruto?.responsavel || i.responsavel_nome) return Math.max(0, Math.min(100, i.progresso ?? 0))
  if (!i.participantes.length) return 0
  return Math.round((i.participantes.filter((p) => p.concluiu).length / i.participantes.length) * 100)
}
/** Tudo do Nosso Time do cliente. Conversas: só números (o texto nunca é lido). */
export async function atividadeNT(c: Cliente) {
  const b = baseNT(c)
  const nos = ['itens', 'reunioes', 'lixeira', 'chats_meta', 'agenda', 'setores', 'config/blocos', 'pedidos_externos']
  const [it, re, lx, cm, ag, se, bl, pe] = await Promise.all(nos.map((n) => get(ref(db, `${b}/${n}`)).catch(() => null)))
  type Bruto = Omit<ItemNT, 'id' | 'participantes' | 'monitores' | 'registros'> & { participantes?: Record<string, ParticipanteNT>; monitores?: Record<string, string>; registros?: Record<string, RegistroNT> }
  const itens: ItemNT[] = Object.entries((it?.val() ?? {}) as Record<string, Bruto>).map(([id, x]) => ({
    ...x, id, participantes: Object.values(x.participantes ?? {}), monitores: Object.values(x.monitores ?? {}),
    registros: Object.values(x.registros ?? {}).map((r) => ({ ...r, anexos: r.anexos ? Object.values(r.anexos) : undefined })).sort((p, q) => p.em - q.em),
  })).sort((p, q) => (q.atualizado_em ?? q.criado_em) - (p.atualizado_em ?? p.criado_em))
  type RB = Omit<ReuniaoNT, 'id' | 'convidados' | 'participantes'> & { participantes?: Record<string, { nome: string; status: string; justificativa?: string }> }
  const reunioes: ReuniaoNT[] = Object.entries((re?.val() ?? {}) as Record<string, RB>).map(([id, x]) => {
    const conv = Object.values(x.participantes ?? {})
    return { ...x, id, assunto: x.assunto ?? '', quando: x.quando ?? 0, status: x.status ?? '', convidados: conv, participantes: conv.length }
  }).sort((p, q) => q.quando - p.quando)
  const lixeira = Object.entries((lx?.val() ?? {}) as Record<string, { titulo?: string; assunto?: string; excluido_em?: number; em?: number; excluido_nome?: string }>)
    .map(([id, x]) => ({ id, titulo: x.titulo ?? x.assunto ?? id, excluido_em: x.excluido_em ?? x.em ?? 0, excluido_nome: x.excluido_nome }))
  const meta = Object.values((cm?.val() ?? {}) as Record<string, { qtd?: number; em?: number }>)
  const agenda: AgendaNT[] = Object.entries((ag?.val() ?? {}) as Record<string, Omit<AgendaNT, 'id'>>).map(([id, x]) => ({ ...x, id })).sort((p, q) => q.quando - p.quando)
  const setores = Object.values((se?.val() ?? {}) as Record<string, { nome?: string }>).map((x) => x.nome ?? '').filter(Boolean).sort((p, q) => p.localeCompare(q, 'pt-BR'))
  const blocos: BlocoNT[] = Object.entries((bl?.val() ?? {}) as Record<string, Omit<BlocoNT, 'id'>>).map(([id, x]) => ({ ...x, id }))
  const pedidos: PedidoNT[] = Object.entries((pe?.val() ?? {}) as Record<string, Omit<PedidoNT, 'id'>>).map(([id, x]) => ({ ...x, id })).sort((p, q) => q.criado_em - p.criado_em)
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  return {
    itens, reunioes, lixeira, agenda, setores, blocos, pedidos,
    conversas: { lista: meta.map((x) => ({ qtd: x.qtd ?? 0, em: x.em ?? 0 })).sort((a, b) => b.em - a.em), pares: meta.length, mensagens: meta.reduce((n, x) => n + (x.qtd ?? 0), 0), ativasHoje: meta.filter((x) => (x.em ?? 0) >= hoje.getTime()).length, disponivel: Boolean(cm?.exists()) },
  }
}

/* --------------------------------------------------------------- favoritos do dono (valem no celular e no computador) */
export async function lerFavoritos(): Promise<string[]> {
  const s = await get(ref(db, 'timeadm/preferencias/favoritos')).catch(() => null)
  return Object.keys((s?.val() ?? {}) as Record<string, true>)
}
export const marcarFavorito = (id: string, on: boolean) => set(ref(db, `timeadm/preferencias/favoritos/${id}`), on ? true : null)
/** Texto sem acento e minúsculo, para a busca. */
export const normal = (t = '') => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/* --------------------------------------------------------------- apagar e editar (só o dono; apagar pede a senha na tela) */
/*
 * Apagar cliente: vai para a lixeira de clientes (timeadm/apagados) por 30 dias e pode ser restaurado.
 * O acesso de todos do cliente é cortado na hora (config.suspenso + config.apagado). Os dados ficam guardados.
 */
export type ClienteApagado = Cliente & { apagado_em: number }
export async function apagarCliente(c: Cliente) {
  const agora = Date.now()
  await update(ref(db), limpo({
    [`timeadm/apagados/${c.id}`]: { ...c, apagado_em: agora },
    [`timeadm/clientes/${c.id}`]: null,
    [`orgaos/${c.id}/config/suspenso`]: true,
    [`orgaos/${c.id}/config/apagado`]: true,
    ...(c.modulos.nosso_time ? {
      [`instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/config/suspenso`]: true,
      [`instituicoes/${instituicaoDe(c)}/config/orgaos/${c.id}`]: null,
    } : {}),
  }))
}
export async function carregarApagados(): Promise<ClienteApagado[]> {
  const s = await get(ref(db, 'timeadm/apagados')).catch(() => null)
  return Object.values((s?.val() ?? {}) as Record<string, ClienteApagado>).sort((a, b) => b.apagado_em - a.apagado_em)
}
export async function restaurarCliente(c: ClienteApagado): Promise<Cliente> {
  const { apagado_em: _a, ...cli } = c
  // dono 22/12: restaurar devolve o cliente como estava (não suspenso), com tudo que tinha
  const n: Cliente = { ...cli, status: cli.status ?? 'ativo' }
  await salvarCliente(n)
  await update(ref(db), { [`timeadm/apagados/${c.id}`]: null, [`orgaos/${c.id}/config/apagado`]: null })
  return n
}

/** Time em Campo: mudar o que a pessoa pode fazer (ADM ou as 3 permissões). */
export async function editarPessoaOp(orgao: string, uid: string, adm: boolean, m: ModulosEquipe, formularios?: Record<string, boolean>) {
  const dados = adm ? { role: 'adm_operacao', escopo_tela: 'ambos', modulos: null } : dadosEquipe(m)
  await update(ref(db, `orgaos/${orgao}/usuarios/${uid}`), limpo({ ...dados, modulos: adm ? null : m }) as object)
  // B3-04: formulários das equipes liberados para a pessoa (o ADM do Time em Campo vê todos)
  if (formularios) await set(ref(db, `orgaos/${orgao}/usuarios/${uid}/formularios`), adm || !Object.keys(formularios).length ? null : formularios)
}
/** Time em Campo: tira a pessoa do cliente (guarda uma cópia em timeadm/pessoas_apagadas). A conta de login continua existindo, mas sem acesso. */
export async function apagarPessoaOp(orgao: string, uid: string) {
  const s = await get(ref(db, `orgaos/${orgao}/usuarios/${uid}`))
  await update(ref(db), limpo({
    [`timeadm/pessoas_apagadas/${orgao}_${uid}_op`]: { app: 'op', orgao, uid, dados: s.val(), apagado_em: Date.now() },
    [`orgaos/${orgao}/usuarios/${uid}`]: null,
  }))
}
/** Nosso Time: mudar tipo / ADM / ativo, ou tirar a pessoa do órgão (precisa da regra de escrita do dono em membros). */
export const TIPOS_GABINETE = ['prefeito', 'vice_prefeito', 'gabinete_prefeito']
/** Marca de quem vê todas as secretarias: só Prefeito, Vice e Gabinete do Prefeito ativos no órgão do gabinete. Trocar o perfil tira a marca. */
const marcaGabinete = (c: Cliente, uid: string, tipo?: string, ativo?: boolean) =>
  (c.gabinete || c.governanca) && tipo ? { [`instituicoes/${instituicaoDe(c)}/gabinete/${uid}`]: (c.gabinete ? TIPOS_GABINETE : TIPOS_GOVERNANCA).includes(tipo) && ativo !== false ? true : null } : {}
/** Super secretaria: perfis que ganham os poderes do Governador/Prefeito. */
export const TIPOS_GOVERNANCA = ['secretario', 'gabinete']
/** Qual secretaria é a super secretaria desta instituição ('' = nenhuma). */
export async function orgGovernanca(c: Cliente) {
  return ((await get(ref(db, `instituicoes/${instituicaoDe(c)}/config/governanca_org`)).catch(() => null))?.val() as string | null) || ''
}
/**
 * Liga ou desliga a super secretaria (dono, 08/12). Só uma por prefeitura/governo: ligar numa tira da outra.
 * Marca (ou desmarca) o Secretário e o Gabinete dela como quem vê todas as secretarias.
 */
export async function aplicarGovernanca(c: Cliente, ligar: boolean, todos: Cliente[]) {
  const inst = instituicaoDe(c)
  const atual = await orgGovernanca(c)
  if (!ligar && atual !== c.id) return
  const marcas = async (org: string, sim: boolean) => {
    const ms = ((await get(ref(db, `instituicoes/${inst}/orgaos/${org}/membros`)).catch(() => null))?.val() ?? {}) as Record<string, { tipo?: string; ativo?: boolean }>
    return Object.fromEntries(Object.entries(ms).filter(([, m]) => m && TIPOS_GOVERNANCA.includes(m.tipo ?? '')).map(([uid, m]) => [`instituicoes/${inst}/gabinete/${uid}`, sim && m.ativo !== false ? true : null]))
  }
  const antigo = ligar && atual && atual !== c.id ? atual : ''
  await update(ref(db), {
    [`instituicoes/${inst}/config/governanca_org`]: ligar ? c.id : null,
    [`timeadm/clientes/${c.id}/governanca`]: ligar || null,
    ...(antigo && todos.some((x) => x.id === antigo) ? { [`timeadm/clientes/${antigo}/governanca`]: null } : {}),
    ...(antigo ? await marcas(antigo, false) : {}),
    ...await marcas(c.id, ligar),
  })
}
/*
 * Período de cada chefe na pasta (dono 27/12: "ele vai ter o histórico do seu ciclo, do período que ele ficou"). O Nosso Time lê em
 * orgaos/{org}/ciclos para abrir o Histórico no período certo. Só o Time ADM grava (regra do banco).
 */
export type Ciclo = { id: string; uid?: string; nome: string; tipo?: string; inicio: number; fim?: number }
export const CHEFES_NT = ['prefeito', 'vice_prefeito', 'secretario']
const noCiclos = (c: Cliente) => `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/ciclos`
export async function ciclosDaPasta(c: Cliente): Promise<Ciclo[]> {
  const v = ((await get(ref(db, noCiclos(c)))).val() ?? {}) as Record<string, Omit<Ciclo, 'id'>>
  return Object.entries(v).filter(([, x]) => x && typeof x.inicio === 'number').map(([id, x]) => ({ ...x, id })).sort((a, b) => a.inicio - b.inicio)
}
export async function guardarCiclo(c: Cliente, p: { uid: string; nome: string; tipo?: string }, inicio: number, fim: number | null, id?: string) {
  if (!(inicio > 0)) throw new Error('Diga quando a pessoa começou no cargo.')
  if (fim != null && fim < inicio) throw new Error('O fim precisa ser depois do começo.')
  await set(ref(db, `${noCiclos(c)}/${id ?? push(ref(db, noCiclos(c))).key}`), limpo({ uid: p.uid, nome: p.nome.slice(0, 120), tipo: p.tipo, inicio, fim: fim ?? undefined }))
}
/** Na promoção: fecha o período de quem saiu e abre o de quem entrou. */
async function virarCiclo(de: Cliente, para: Cliente, quem: { uid: string; nome: string; tipo: string }, saiu?: string) {
  const agora = Date.now(), fechar = async (c: Cliente, uid: string) => { for (const x of await ciclosDaPasta(c)) if (x.uid === uid && !x.fim) await update(ref(db, `${noCiclos(c)}/${x.id}`), { fim: Math.max(x.inicio, agora) }) }
  await fechar(de, quem.uid)
  if (saiu && saiu !== quem.uid) await fechar(para, saiu)
  if (CHEFES_NT.includes(quem.tipo)) await guardarCiclo(para, quem, agora, null)
}
export async function editarMembroNT(c: Cliente, uid: string, campos: { tipo?: string; adm?: boolean | null; ativo?: boolean }) {
  const b = `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/membros/${uid}`
  const m: Record<string, unknown> = { ...marcaGabinete(c, uid, campos.tipo, campos.ativo) }
  for (const [k, v] of Object.entries(campos)) if (v !== undefined) m[`${b}/${k}`] = v
  await update(ref(db), m)
}
/** Setores do órgão no Nosso Time (para escolher o setor de quem ganha acesso pelo Time ADM). */
export async function setoresNT(c: Cliente, comDesligados = false): Promise<{ id: string; nome: string; ativo: boolean }[]> {
  const s = await get(ref(db, `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/setores`)).catch(() => null)
  return Object.entries((s?.val() ?? {}) as Record<string, { nome?: string; ativo?: boolean }>).map(([id, x]) => ({ id, nome: x.nome || id, ativo: x.ativo !== false }))
    .filter((x) => comDesligados || x.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
/** B3-13: grava de uma vez os setores editados (nome, ligado/desligado, novos e apagados). */
export async function salvarSetoresNT(c: Cliente, l: { id?: string; nome: string; ativo: boolean }[], apagar: string[]) {
  const b = `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/setores`
  const m: Record<string, unknown> = {}
  for (const id of apagar) m[`${b}/${id}`] = null
  for (const x of l) {
    const id = x.id || chaveSetor(x.nome)
    if (!id || x.nome.trim().length < 2) continue
    if (x.id) { m[`${b}/${id}/nome`] = x.nome.trim(); m[`${b}/${id}/ativo`] = x.ativo }
    else m[`${b}/${id}`] = { nome: x.nome.trim(), ativo: x.ativo, criado_por: auth.currentUser?.uid ?? '', criado_em: Date.now() }
  }
  await update(ref(db), m)
}
/** B2-23/24: o Time ADM cria setor no órgão (a chave é o nome normalizado, então não duplica). */
export const chaveSetor = (nome: string) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
export async function criarSetorNT(c: Cliente, nome: string): Promise<{ id: string; nome: string }> {
  const id = chaveSetor(nome)
  if (!id || nome.trim().length < 2) throw new Error('Escreva o nome do setor.')
  const r = ref(db, `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/setores/${id}`)
  const ja = await get(r)
  if (!ja.exists()) await set(r, { nome: nome.trim(), criado_por: auth.currentUser?.uid ?? '', criado_em: Date.now() })
  return { id, nome: (ja.val() as { nome?: string } | null)?.nome ?? nome.trim() }
}
/** Dá acesso ao Nosso Time a quem já tem conta (ex.: estava só no Time em Campo). Sem convite: o dono escolhe o perfil aqui. */
export async function darAcessoNT(c: Cliente, p: { uid: string; nome: string; email?: string }, tipo: string, adm: boolean, setor: { id: string; nome: string }) {
  const b = `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}`
  await update(ref(db), limpo({
    [`${b}/membros/${p.uid}`]: { nome: p.nome, tipo, setor_id: setor.id, setor_nome: setor.nome, ativo: true, adm: adm || undefined, criado_em: Date.now(), dado_por: 'timeadm' },
    [`nossotime_orgaos/${p.uid}/${instituicaoDe(c)}/${c.id}`]: true,
    ...(p.email ? { [`${b}/contatos/${p.uid}`]: { email: p.email } } : {}),
    ...marcaGabinete(c, p.uid, tipo, true),
  }))
}
/** Dá acesso ao Time em Campo a quem já tem conta (ex.: estava só no Nosso Time). Se a pessoa já é de outro cliente lá, avisa. */
export async function darAcessoOp(c: Cliente, p: { uid: string; nome: string; email?: string }, adm: boolean, m: ModulosEquipe, formularios?: Record<string, boolean>): Promise<string | null> {
  const ja = await get(ref(db, `usuarios_orgao/${p.uid}`)).catch(() => null)
  const outro = ja?.exists() && ja.val() !== c.id ? String(ja.val()) : null
  const dados = adm ? { role: 'adm_operacao', escopo_tela: 'ambos' } : dadosEquipe(m)
  await update(ref(db), limpo({
    [`orgaos/${c.id}/usuarios/${p.uid}`]: { nome: p.nome, email: p.email ?? '', ...dados, ...(!adm && formularios && Object.keys(formularios).length ? { formularios } : {}), ativo: true, criado_em: Date.now(), dado_por: 'timeadm' },
    ...(ja?.exists() ? {} : { [`usuarios_orgao/${p.uid}`]: c.id }),
  }))
  return outro
}
export async function apagarMembroNT(c: Cliente, uid: string) {
  const inst = instituicaoDe(c)
  const b = `instituicoes/${inst}/orgaos/${c.id}`
  const s = await get(ref(db, `${b}/membros/${uid}`))
  const v = (s.val() ?? {}) as { tipo?: string; antessala?: boolean }
  await update(ref(db), {
    [`timeadm/pessoas_apagadas/${c.id}_${uid}_nt`]: limpo({ app: 'nt', orgao: c.id, uid, dados: s.val(), apagado_em: Date.now() }),
    [`${b}/membros/${uid}`]: null,
    // tira também a marca de "vê todas as secretarias", a antessala e o atalho do app para este órgão
    ...marcaGabinete(c, uid, v.tipo, false),
    ...(v.antessala ? { [`instituicoes/${inst}/antessala/${uid}`]: null } : {}),
    [`nossotime_orgaos/${uid}/${inst}/${c.id}`]: null,
  })
}

/** Dono 08/12: editar os dados da pessoa (nome, e-mail de contato, setor do Nosso Time) nos dois apps de uma vez. */
export async function editarDadosPessoa(c: Cliente, p: { uid: string; op?: unknown; nt?: unknown }, campos: { nome?: string; email?: string; setor?: { id: string; nome: string } }) {
  const b = `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}`
  const m: Record<string, unknown> = {}
  if (campos.nome) {
    if (p.op) m[`orgaos/${c.id}/usuarios/${p.uid}/nome`] = campos.nome
    if (p.nt) m[`${b}/membros/${p.uid}/nome`] = campos.nome
  }
  if (campos.email) {
    if (p.op) m[`orgaos/${c.id}/usuarios/${p.uid}/email`] = campos.email
    if (p.nt) m[`${b}/contatos/${p.uid}/email`] = campos.email
  }
  if (campos.setor && p.nt) { m[`${b}/membros/${p.uid}/setor_id`] = campos.setor.id; m[`${b}/membros/${p.uid}/setor_nome`] = campos.setor.nome }
  if (Object.keys(m).length) await update(ref(db), m)
}

/** Troca o e-mail de LOGIN da pessoa (conta do Firebase). Só o dono; feito no servidor (função assistenteAdm, tipo trocar_email). */
export async function trocarEmailLogin(uid: string, email: string) {
  const tk = await auth.currentUser?.getIdToken()
  const r = await fetch('https://us-central1-timeoperacao-eb6d2.cloudfunctions.net/assistenteAdm', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify({ tipo: 'trocar_email', uid, email }) })
  const j = await r.json().catch(() => ({})) as { erro?: string }
  if (r.status === 400 && j.erro === 'Pedido inválido.') throw new Error('A troca do e-mail ainda não foi publicada no servidor. Volte o e-mail ao que era para salvar o resto agora.')
  if (!r.ok) throw new Error(j.erro || `O servidor não respondeu (${r.status}).`)
}

/**
 * Dono 10/12: depois de apagar a pessoa, apaga a conta de login dela se não sobrou acesso a nada (nenhum app, nenhum cliente),
 * para o e-mail ficar livre e ela poder ser cadastrada de novo. Feito no servidor (função assistenteAdm, tipo apagar_conta).
 * Devolve o aviso que vai junto da mensagem de "apagado".
 */
export async function liberarEmailSeSemAcesso(uid: string): Promise<string> {
  try {
    const tk = await auth.currentUser?.getIdToken()
    const r = await fetch('https://us-central1-timeoperacao-eb6d2.cloudfunctions.net/assistenteAdm', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify({ tipo: 'apagar_conta', uid }) })
    const j = await r.json().catch(() => ({})) as { apagada?: boolean; motivo?: string }
    if (!r.ok) return ' O e-mail não foi liberado agora.'
    if (j.apagada) return ' O e-mail ficou livre para um novo cadastro.'
    return /ainda tem acesso/.test(j.motivo ?? '') ? ' O e-mail continua em uso porque a pessoa ainda tem acesso em outro lugar.' : ''
  } catch { return ' O e-mail não foi liberado agora.' }
}

/** Dono 08/12: passar a pessoa para outra secretaria da MESMA instituição, levando o acesso dos dois apps. Nada do que ela fez se perde. */
export async function moverPessoa(de: Cliente, para: Cliente, uid: string, setor?: { id: string; nome: string }) {
  if (!mesmaInstituicao(de, para)) throw new Error('Só dá para mudar para uma secretaria da mesma prefeitura ou governo.')
  const inst = instituicaoDe(de)
  const bDe = `instituicoes/${inst}/orgaos/${de.id}`, bPara = `instituicoes/${inst}/orgaos/${para.id}`
  const [mNt, ctNt, mOp] = await Promise.all([get(ref(db, `${bDe}/membros/${uid}`)), get(ref(db, `${bDe}/contatos/${uid}`)), get(ref(db, `orgaos/${de.id}/usuarios/${uid}`))])
  const m: Record<string, unknown> = {}
  const agora = Date.now()
  if (mNt.exists()) {
    const v = mNt.val() as { tipo?: string; ativo?: boolean; antessala?: boolean }
    const tipos = para.gabinete ? TIPOS_GABINETE : ['secretario', 'gabinete', 'setor']
    const tipo = v.tipo && tipos.includes(v.tipo) ? v.tipo : para.gabinete ? 'gabinete_prefeito' : 'setor'
    const s = setor ?? { id: 'gabinete', nome: 'Gabinete' }
    Object.assign(m, marcaGabinete(de, uid, v.tipo, false), marcaGabinete(para, uid, tipo, v.ativo))
    m[`${bPara}/membros/${uid}`] = limpo({ ...v, tipo, setor_id: s.id, setor_nome: s.nome, movido_de: de.id, movido_em: agora })
    m[`${bDe}/membros/${uid}`] = null
    if (ctNt.exists()) { m[`${bPara}/contatos/${uid}`] = ctNt.val(); m[`${bDe}/contatos/${uid}`] = null }
    m[`nossotime_orgaos/${uid}/${inst}/${para.id}`] = true
    m[`nossotime_orgaos/${uid}/${inst}/${de.id}`] = null
    if (v.antessala) m[`instituicoes/${inst}/antessala/${uid}/org`] = para.id
  }
  if (mOp.exists()) {
    m[`orgaos/${para.id}/usuarios/${uid}`] = limpo({ ...mOp.val(), movido_de: de.id, movido_em: agora })
    m[`orgaos/${de.id}/usuarios/${uid}`] = null
    m[`usuarios_orgao/${uid}`] = para.id
  }
  if (!Object.keys(m).length) throw new Error('Esta pessoa não tem acesso nesta secretaria.')
  await update(ref(db), m)
}

/** Dono 08/12: membros do Nosso Time de um órgão (para saber quem já ocupa o cargo antes de promover). */
export async function membrosNT(c: Cliente): Promise<{ uid: string; nome: string; tipo: string; ativo: boolean }[]> {
  const s = await get(ref(db, `instituicoes/${instituicaoDe(c)}/orgaos/${c.id}/membros`)).catch(() => null)
  return Object.entries((s?.val() ?? {}) as Record<string, { nome?: string; tipo?: string; ativo?: boolean }>)
    .map(([uid, m]) => ({ uid, nome: m?.nome ?? '', tipo: m?.tipo ?? '', ativo: m?.ativo !== false }))
}

/**
 * Dono 08/12: PROMOVER (ou mudar de cargo). Numa gravação só: novo cargo, secretaria e setor no Nosso Time.
 * A pessoa sai do cargo anterior (fica guardado em cargo_anterior). Se for para outra secretaria da mesma
 * prefeitura/governo, leva também o acesso do Time em Campo. Opcional: quem ocupava o cargo passa a outro perfil.
 */
export async function promoverPessoa(de: Cliente, para: Cliente, uid: string, tipo: string, setor: { id: string; nome: string }, substituido?: { uid: string; tipo: string } | null) {
  if (!mesmaInstituicao(de, para)) throw new Error('Só dá para promover dentro da mesma prefeitura ou governo.')
  const inst = instituicaoDe(de)
  const bDe = `instituicoes/${inst}/orgaos/${de.id}`, bPara = `instituicoes/${inst}/orgaos/${para.id}`
  const [mNt, ctNt, mOp] = await Promise.all([get(ref(db, `${bDe}/membros/${uid}`)), get(ref(db, `${bDe}/contatos/${uid}`)), get(ref(db, `orgaos/${de.id}/usuarios/${uid}`))])
  if (!mNt.exists()) throw new Error('Esta pessoa ainda não está no Nosso Time desta secretaria. Use "Dar acesso ao Nosso Time" primeiro.')
  const v = mNt.val() as { tipo?: string; ativo?: boolean; antessala?: boolean; setor_id?: string; setor_nome?: string; usuario?: string }
  const agora = Date.now()
  const anterior = limpo({ tipo: v.tipo, org: de.id, org_nome: de.nome, setor_id: v.setor_id, setor_nome: v.setor_nome, ate: agora, por: auth.currentUser?.email ?? '' })
  const m: Record<string, unknown> = {}
  if (para.id === de.id) {
    // mesma secretaria: só os campos do cargo (o resto do perfil fica como está)
    Object.assign(m, marcaGabinete(de, uid, tipo, v.ativo))
    m[`${bDe}/membros/${uid}/tipo`] = tipo
    m[`${bDe}/membros/${uid}/setor_id`] = setor.id
    m[`${bDe}/membros/${uid}/setor_nome`] = setor.nome
    m[`${bDe}/membros/${uid}/cargo_anterior`] = anterior
    m[`${bDe}/membros/${uid}/promovido_em`] = agora
  } else {
    const chefe = ['prefeito', 'vice_prefeito', 'secretario'].includes(tipo)
    const novo: Record<string, unknown> = { ...v, tipo, setor_id: setor.id, setor_nome: setor.nome, cargo_anterior: anterior, promovido_em: agora, movido_de: de.id, movido_em: agora }
    if (chefe) delete novo.usuario // chefe entra pelo e-mail (regra do banco não aceita nome de usuário em chefe)
    Object.assign(m, marcaGabinete(de, uid, v.tipo, false), marcaGabinete(para, uid, tipo, v.ativo))
    m[`${bPara}/membros/${uid}`] = limpo(novo)
    m[`${bDe}/membros/${uid}`] = null
    if (ctNt.exists()) { m[`${bPara}/contatos/${uid}`] = ctNt.val(); m[`${bDe}/contatos/${uid}`] = null }
    m[`nossotime_orgaos/${uid}/${inst}/${para.id}`] = true
    m[`nossotime_orgaos/${uid}/${inst}/${de.id}`] = null
    if (v.antessala) m[`instituicoes/${inst}/antessala/${uid}/org`] = para.id
    if (mOp.exists()) {
      m[`orgaos/${para.id}/usuarios/${uid}`] = limpo({ ...mOp.val(), movido_de: de.id, movido_em: agora })
      m[`orgaos/${de.id}/usuarios/${uid}`] = null
      m[`usuarios_orgao/${uid}`] = para.id
    }
  }
  if (substituido && substituido.uid !== uid) {
    const sv = (await get(ref(db, `${bPara}/membros/${substituido.uid}`))).val() as { tipo?: string; ativo?: boolean; setor_id?: string; setor_nome?: string } | null
    if (sv) {
      Object.assign(m, marcaGabinete(para, substituido.uid, substituido.tipo, sv.ativo))
      m[`${bPara}/membros/${substituido.uid}/tipo`] = substituido.tipo
      m[`${bPara}/membros/${substituido.uid}/cargo_anterior`] = limpo({ tipo: sv.tipo, org: para.id, org_nome: para.nome, setor_id: sv.setor_id, setor_nome: sv.setor_nome, ate: agora, por: auth.currentUser?.email ?? '' })
    }
  }
  await update(ref(db), m)
  // o período no cargo é gravado à parte: se falhar, a promoção já valeu e o período se corrige em Editar pessoa
  await virarCiclo(de, para, { uid, nome: (mNt.val() as { nome?: string }).nome ?? '', tipo }, substituido?.uid).catch(() => undefined)
}

/* B2-18 (dono, 06/12): quem cuida da antessala do Prefeito/Governador. Marca no perfil (membros/{uid}/antessala) e
   no índice da instituição (instituicoes/{inst}/antessala/{uid}), que o Nosso Time usa para liberar a TV, o Modo TV
   e a agenda do chefe, mesmo para quem está lotado numa secretaria. */
export async function marcarAntessala(c: Cliente, p: { uid: string; nome: string }, sim: boolean) {
  const inst = instituicaoDe(c)
  await update(ref(db), {
    [`instituicoes/${inst}/orgaos/${c.id}/membros/${p.uid}/antessala`]: sim ? true : null,
    [`instituicoes/${inst}/antessala/${p.uid}`]: sim ? { org: c.id, nome: p.nome, por: auth.currentUser?.email ?? '', em: Date.now() } : null,
  })
}

/* B2-15 (dono, 06/12): o Time ADM libera para uma pessoa ver a tela de um chefe (Prefeito/Governador, Vice ou Secretário),
   só para acompanhar. Grava nos dois lados: acesso_telas/{pessoa}/{chefe} e telas_compartilhadas/{chefe}/{pessoa},
   com quem liberou e quando (o chefe vê quem acompanha a tela dele). */
export type ChefeTela = { uid: string; nome: string; tipo: string; org: string; org_nome: string }
const TIPOS_CHEFE = ['prefeito', 'vice_prefeito', 'secretario']
export async function chefesDaInstituicao(c: Cliente): Promise<ChefeTela[]> {
  const inst = instituicaoDe(c)
  const cfg = ((await get(ref(db, `instituicoes/${inst}/config`)).catch(() => null))?.val() ?? {}) as { orgaos?: Record<string, string>; gabinete_org?: string }
  const orgs = { ...(cfg.orgaos ?? {}) }
  if (cfg.gabinete_org && !orgs[cfg.gabinete_org]) orgs[cfg.gabinete_org] = 'Gabinete'
  if (!orgs[c.id]) orgs[c.id] = c.nome
  const l: ChefeTela[] = []
  await Promise.all(Object.entries(orgs).map(async ([org, nomeOrg]) => {
    const m = ((await get(ref(db, `instituicoes/${inst}/orgaos/${org}/membros`)).catch(() => null))?.val() ?? {}) as Record<string, { nome?: string; tipo?: string; ativo?: boolean }>
    for (const [uid, x] of Object.entries(m)) if (x.ativo !== false && TIPOS_CHEFE.includes(x.tipo ?? '')) l.push({ uid, nome: x.nome || 'Sem nome', tipo: x.tipo!, org, org_nome: nomeOrg })
  }))
  const ordem = (t: string) => TIPOS_CHEFE.indexOf(t)
  return l.sort((a, b) => ordem(a.tipo) - ordem(b.tipo) || a.nome.localeCompare(b.nome, 'pt-BR'))
}
export async function telasLiberadas(c: Cliente, uid: string): Promise<string[]> {
  const s = await get(ref(db, `instituicoes/${instituicaoDe(c)}/acesso_telas/${uid}`)).catch(() => null)
  return Object.keys((s?.val() ?? {}) as object)
}
export async function salvarTelasLiberadas(c: Cliente, p: { uid: string; nome: string }, chefes: ChefeTela[], marcados: string[]) {
  const inst = instituicaoDe(c), antes = await telasLiberadas(c, p.uid)
  const por = auth.currentUser?.email ?? '', em = Date.now()
  const m: Record<string, unknown> = {}
  for (const ch of chefes) {
    const quer = marcados.includes(ch.uid), tinha = antes.includes(ch.uid)
    if (quer && !tinha) {
      m[`instituicoes/${inst}/acesso_telas/${p.uid}/${ch.uid}`] = { nome: ch.nome, tipo: ch.tipo, org: ch.org, org_nome: ch.org_nome, por, em }
      m[`instituicoes/${inst}/telas_compartilhadas/${ch.uid}/${p.uid}`] = { nome: p.nome, por, em }
    } else if (!quer && tinha) {
      m[`instituicoes/${inst}/acesso_telas/${p.uid}/${ch.uid}`] = null
      m[`instituicoes/${inst}/telas_compartilhadas/${ch.uid}/${p.uid}`] = null
    }
  }
  if (Object.keys(m).length) await update(ref(db), m)
}

/* ------------------------------------------------------------------ Acessos por pessoa (dono 08/12, Modelo B · grade) */
/** Secretaria principal da pessoa no Time em Campo (usuarios_orgao/{uid}); '' = ainda sem Time em Campo. */
export async function principalOp(uid: string): Promise<string> {
  const s = await get(ref(db, `usuarios_orgao/${uid}`)).catch(() => null)
  return s?.exists() ? String(s.val()) : ''
}
/**
 * Acesso extra no Time em Campo: a pessoa usa formulários e vistorias de outra secretaria e o que ela preencher
 * vai para os dados dessa secretaria. A lista fica no cadastro da secretaria principal dela
 * (orgaos/{principal}/usuarios/{uid}/outros_orgaos/{org} = nome); o Time em Campo lê dali e mostra a troca.
 */
export async function marcarOutroOrgao(principal: string, uid: string, org: string, nome: string | null) {
  await set(ref(db, `orgaos/${principal}/usuarios/${uid}/outros_orgaos/${org}`), nome)
}
/** A pessoa está ativa no Time em Campo desta secretaria? null = não deu para ler (aí nada muda). */
export async function ativoOp(org: string, uid: string): Promise<boolean | null> {
  const s = await get(ref(db, `orgaos/${org}/usuarios/${uid}/ativo`)).catch(() => null)
  return s ? s.val() === true : null
}
/**
 * Dono 10/12: quem foi apagado ou desativado na secretaria principal e ganha acesso de novo pela grade
 * passa a ter como principal a secretaria liberada agora. Os acessos extras que ainda valem vão junto.
 */
export async function trocarPrincipalOp(uid: string, antiga: string, nova: string) {
  const m: Record<string, unknown> = { [`usuarios_orgao/${uid}`]: nova }
  if (antiga) {
    const outros = ((await get(ref(db, `orgaos/${antiga}/usuarios/${uid}/outros_orgaos`)).catch(() => null))?.val() ?? {}) as Record<string, unknown>
    for (const [org, nome] of Object.entries(outros)) {
      if (org !== nova && typeof nome === 'string' && (await ativoOp(org, uid)) === true) m[`orgaos/${nova}/usuarios/${uid}/outros_orgaos/${org}`] = nome
    }
  }
  await update(ref(db), m)
}

/* --------------------------------------------------------------- sugestão 46 (dono 20/12): cliente de demonstração para vendas */
const URL_DEMO = 'https://us-central1-timeoperacao-eb6d2.cloudfunctions.net/demoCliente'
export type PessoaDemo = {
  uid: string; nome: string; org: string; org_nome: string
  nt: { tipo: string; adm: boolean; ativo: boolean; cargo: string } | null
  op: { role: string; ativo: boolean; cargo: string } | null
}
export type EstadoDemo =
  | { existe: false }
  | { existe: true; criado_em: number; inst: string; numeros: { unidades: number; comandos: number; vistorias: number; pessoas: number }; pessoas: PessoaDemo[] }
/** Modelos prontos (dono 25/12: "crie um modelo pronto pra secretaria de saúde do estado e perfil do governador"). Um não mexe no outro. */
export type KitDemo = 'prefeitura' | 'estado'
export const KITS_DEMO: { id: KitDemo; modelo: 'prefeitura' | 'governo'; nome: string; curto: string; titulo: string; texto: string; cria: string[]; partes: { id: string; t: string }[] }[] = [
  { id: 'prefeitura', modelo: 'prefeitura', nome: 'Prefeitura Demonstração', curto: 'Prefeitura', titulo: 'Uma prefeitura de mentira, completa, para mostrar a quem está vendendo',
    texto: 'Gabinete, Educação e Saúde, com 9 pessoas, 10 unidades, 14 comandos, 6 vistorias e 3 chamados. Nada toca nos clientes reais, e os robôs não trabalham nela.', cria: [],
    partes: [{ id: 'base', t: 'Prefeitura e secretarias' }, { id: 'pessoas', t: 'Pessoas e unidades' }, { id: 'trabalho', t: 'Comandos e vistorias' }, { id: 'chamados', t: 'Chamados' }] },
  { id: 'estado', modelo: 'governo', nome: 'Governo de Alagoas Demonstração', curto: 'Governo do Estado', titulo: 'O Governador e a Secretaria de Estado da Saúde, com tudo preenchido',
    texto: 'Pessoas, unidades e trabalhos são inventados. Os dados públicos são os oficiais de Alagoas. Nada toca nos clientes reais.',
    cria: ['10 pessoas: Governador, vice, gabinete, secretária e equipe', '23 comandos, tarefas, monitoramentos e obras', '5 metas na Central, com projetos, etapas, riscos e promessas', '5 reuniões, com ata e decisões, e 6 compromissos na agenda',
      'Lembretes, assuntos, avisos, chat e férias', '12 unidades de saúde, 7 vistorias, 6 chamados e formulários', 'Dados públicos de Alagoas, com alertas e metas'],
    partes: [{ id: 'base', t: 'Governo e secretaria' }, { id: 'pessoas', t: 'Pessoas e unidades' }, { id: 'trabalho', t: 'Comandos, metas, reuniões e lembretes' }, { id: 'campo', t: 'Vistorias, chamados e formulários' }, { id: 'dados', t: 'Dados públicos de Alagoas' }] },
]
export const kitDemo = (id: KitDemo) => KITS_DEMO.find((k) => k.id === id)!
/** Fala com a função demoCliente (só o dono). Lança erro com a frase para o dono. */
export async function pedirDemo<T = EstadoDemo>(corpo: { kit: KitDemo } & ({ acao: 'estado' | 'apagar' } | { acao: 'criar'; parte: string })): Promise<T> {
  const tk = await auth.currentUser?.getIdToken()
  if (!tk) throw new Error('Entre de novo no Time ADM.')
  const r = await fetch(URL_DEMO, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify(corpo) })
    // dono 20/12: "fala que está sem internet mas aqui tem internet". Pedido que nem chega ao servidor com o aparelho
    // conectado é o servidor da demonstração que não respondeu (ainda publicando ou fora do ar), não a internet.
    .catch(() => { throw new Error(navigator.onLine === false ? 'Sem internet agora. Tente de novo.' : 'O servidor da demonstração não respondeu agora. A sua internet está funcionando. Tente de novo em alguns minutos.') })
  const j = await r.json().catch(() => ({})) as T & { erro?: string }
  if (!r.ok) throw new Error(j.erro || 'Não deu agora. Tente de novo em instantes.')
  return j
}
/** Cliente de demonstração no formato que o "Entrar como" espera. */
export const clienteDemo = (p: PessoaDemo, inst: string, kit: KitDemo): Cliente =>
  ({ id: p.org, nome: p.org_nome, modelo: kitDemo(kit).modelo, status: 'ativo', modulos: {}, instituicao: inst, prefeitura: kitDemo(kit).nome, criado_em: 0, demo: true })
