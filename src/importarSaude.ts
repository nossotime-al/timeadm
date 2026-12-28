import { get, ref, set, update } from 'firebase/database'
import { ref as sref, uploadBytes } from 'firebase/storage'
import { enderecoSemChave } from './anexoSeguro'
import { NIVEIS_CONVITE, auth, criarConvite, dadosEquipe, db, existeOrgao, limpo, salvarCliente, storage, type Cliente } from './lib'

/*
 * Trazer os dados do sistema de origem "Vistoria Saúde Maceió" (vistoria-saude.github.io, banco Supabase)
 * para um cliente do ecossistema: orgaos/sms-maceio (Time em Campo) e o mesmo órgão no Nosso Time.
 * É CÓPIA: nada é apagado nem alterado na origem (só leitura). Pode rodar de novo: continua de onde parou
 * e não duplica (cada vistoria e cada foto mantém o mesmo identificador).
 * A senha do sistema de origem é usada só nesta página, para entrar lá, e não é guardada.
 */
export const ORIGEM_SITE = 'https://vistoria-saude.github.io/'
const SUPABASE = 'https://apqkewsdzwawtiajbmyl.supabase.co'
export const ORGAO_SAUDE = 'sms-maceio'

export const CLIENTE_SAUDE: Cliente = {
  id: ORGAO_SAUDE,
  nome: 'Secretaria Municipal de Saúde de Maceió',
  modelo: 'prefeitura',
  status: 'ativo',
  modulos: { inspecao: true, chamados: true, nosso_time: true },
  prefeitura: 'Prefeitura de Maceió',
  instituicao: 'prefeitura-maceio',
  marca_nome: 'Maceió',
  cor: '#103656',
  criado_em: Date.now(),
}

type Linha = Record<string, unknown>
type Midia = { id: string; room?: string; drive?: string; [k: string]: unknown }
export type Passo = (texto: string) => void
/** Convite de quem já usava o Vistoria Saúde: mesmo nível de antes (ADM continua ADM; inspetor faz vistoria e abre chamado). */
export type ConviteEquipe = { nome: string; email: string; papel: string; link: string }
export type Resultado = { unidades: number; vistorias: number; antigas: number; fotos: number; fotosNoDrive: number; criado: Cliente | null; equipe: ConviteEquipe[]; jaEntraram: number; semLista: boolean }

/** A chave pública (a mesma que o site de origem já entrega a qualquer visitante) sai do próprio site. */
async function chavePublica(): Promise<string> {
  const html = await (await fetch(ORIGEM_SITE, { cache: 'no-store' })).text()
  const js = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => new URL(m[1], ORIGEM_SITE).href)
  for (const u of js) {
    const t = await (await fetch(u)).text()
    const k = t.match(/sb_publishable_[A-Za-z0-9_-]{10,}/)?.[0]
      ?? t.match(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/)?.[0]
    if (k) return k
  }
  throw new Error('Não achei a chave pública do sistema de origem.')
}

class Origem {
  constructor(private chave: string, private token = '') {}
  private cab() { return { apikey: this.chave, Authorization: `Bearer ${this.token || this.chave}` } }
  async entrar(email: string, senha: string) {
    const r = await fetch(`${SUPABASE}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: this.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password: senha }),
    })
    const d = await r.json().catch(() => ({})) as { access_token?: string; user?: { id: string } }
    if (!r.ok || !d.access_token) throw new Error('E-mail ou senha do Vistoria Saúde não conferem.')
    this.token = d.access_token
    return d.user!.id
  }
  /** Lê a tabela inteira, de 1.000 em 1.000. */
  async tabela(nome: string, filtro = ''): Promise<Linha[]> {
    const todas: Linha[] = []
    for (let de = 0; ; de += 1000) {
      const r = await fetch(`${SUPABASE}/rest/v1/${nome}?select=*${filtro}&limit=1000&offset=${de}`, { headers: this.cab() })
      if (!r.ok) throw new Error(`Não consegui ler "${nome}" no sistema de origem (${r.status}).`)
      const l = (await r.json()) as Linha[]
      todas.push(...l)
      if (l.length < 1000) return todas
    }
  }
  /** Foto do Google Drive pela função "foto" do próprio sistema de origem. */
  async foto(id: string): Promise<Blob | null> {
    try {
      const r = await fetch(`${SUPABASE}/functions/v1/foto?id=${encodeURIComponent(id)}`, { headers: this.cab() })
      return r.ok && (r.headers.get('content-type') ?? '').startsWith('image/') ? await r.blob() : null
    } catch { return null }
  }
}

const driveThumb = (id: string) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600`
const ehFirebase = (u?: string) => Boolean(u && u.includes('firebasestorage'))

/** Todas as fotos de uma vistoria: galeria + fotos de cada ocorrência dos ambientes. */
function midiasDe(v: Linha): Midia[] {
  const fotos = [...((v.photos as Midia[] | null) ?? [])]
  for (const a of (v.rooms as { id: string; findings?: { media?: Midia[] }[] }[] | null) ?? [])
    for (const f of a.findings ?? []) for (const m of f.media ?? []) fotos.push(Object.assign(m, { room: m.room ?? a.id }))
  return fotos
}

export async function importarSaude(email: string, senha: string, passo: Passo): Promise<Resultado> {
  const eu = auth.currentUser
  if (!eu?.email) throw new Error('Entre de novo no ADM.')
  const O = (...p: (string | number)[]) => ['orgaos', ORGAO_SAUDE, ...p].join('/')

  passo('Conectando ao Vistoria Saúde…')
  const origem = new Origem(await chavePublica())
  const idOrigem = await origem.entrar(email, senha)
  const perfil = (await origem.tabela('profiles', `&id=eq.${idOrigem}`))[0] as { approved?: boolean; role?: string } | undefined
  if (!perfil?.approved) throw new Error('Esta conta ainda não foi aprovada no Vistoria Saúde: ela não vê os dados.')

  passo('Lendo unidades, vistorias e histórico…')
  const [unidades, vistorias, antigas, arquivos] = await Promise.all([
    origem.tabela('units', '&order=id'), origem.tabela('inspections', '&order=inspected_on.desc'),
    origem.tabela('visit_history').catch(() => [] as Linha[]), origem.tabela('report_files').catch(() => [] as Linha[]),
  ])
  const arqDe = new Map(arquivos.map((a) => [String(a.inspection_id), a]))

  // 1) cliente (só cria se ainda não existe; se existe, não mexe no que o dono já ajustou)
  let criado: Cliente | null = null
  if (!(await existeOrgao(ORGAO_SAUDE))) {
    passo('Criando o cliente Saúde Maceió…')
    criado = { ...CLIENTE_SAUDE, criado_em: Date.now() }
    await salvarCliente(criado)
  }
  // 2) o dono entra como ADM do Time em Campo deste cliente (é o que libera gravar vistorias e relatórios)
  const meu = await get(ref(db, O('usuarios', eu.uid)))
  if (!meu.exists()) await set(ref(db, O('usuarios', eu.uid)), {
    id: eu.uid, email: eu.email, name: eu.displayName || 'Dono', approved: true, ativo: true, role: 'adm_operacao',
    escopo_tela: 'ambos', modulos: { inspecao: true, abrir: true, resolver: true }, criado_em: Date.now(),
  })

  await set(ref(db, O('config', 'area')), 'saude')   // o Time em Campo passa a dizer "unidade de saúde" no lugar de "escola"

  // 3) unidades de saúde
  passo(`Copiando ${unidades.length} unidades…`)
  const mapaU: Record<string, unknown> = {}
  for (const u of unidades) mapaU[String(u.id)] = limpo({
    id: Number(u.id), name: u.name ?? '', district: u.district ?? '', kind: u.kind ?? '', address: u.address ?? '',
    cnes: u.cnes ?? '', status: u.status ?? '', origem: 'lista',
  })
  if (unidades.length) await update(ref(db, O('unidades')), mapaU)

  // 4) vistorias (com as fotos copiadas do Drive para a nuvem do Firebase)
  let nFotos = 0, nDrive = 0
  for (let i = 0; i < vistorias.length; i++) {
    const v = vistorias[i], id = String(v.id)
    passo(`Vistoria ${i + 1} de ${vistorias.length} (fotos copiadas: ${nFotos})…`)
    const arq = arqDe.get(id)
    const noDrive = (arq?.fotos ?? {}) as Record<string, string>
    const ja = ((await get(ref(db, O('relatorios', id))).catch(() => null))?.val()?.fotos ?? {}) as Record<string, string>
    const fotos: Record<string, string> = {}
    for (const m of midiasDe(v)) {
      const idDrive = noDrive[m.id] ?? (m.drive && !/^https?:/.test(m.drive) ? m.drive : '')
      if (ehFirebase(ja[m.id])) { fotos[m.id] = ja[m.id]; m.drive = ja[m.id]; nFotos++; continue }
      if (!idDrive) continue
      const blob = await origem.foto(idDrive)
      if (blob) {
        const r = sref(storage, O('inspecoes', id, m.room ?? 'geral', m.id + (blob.type.includes('png') ? '.png' : '.jpg')))
        await uploadBytes(r, blob, { contentType: blob.type || 'image/jpeg' })
        fotos[m.id] = m.drive = enderecoSemChave(r.fullPath); nFotos++ // dono 27/12: sem chave, abre só pelo servidor
      } else { fotos[m.id] = m.drive = driveThumb(idDrive); nDrive++ }
    }
    const resumo = v.summary as Record<string, unknown> | null
    await set(ref(db, O('inspecoes', id)), limpo({
      id, unit_id: Number(v.unit_id), owner: eu.uid, inspected_on: v.inspected_on, inspector: v.inspector ?? '',
      status: v.status === 'completed' ? 'completed' : 'draft', rooms: v.rooms ?? [], photos: v.photos ?? [], observacoes: v.observacoes ?? [],
      general_reason: v.general_reason ?? '', general_by: v.general_by ?? '', created_at: v.created_at, updated_at: v.updated_at,
      summary: resumo ? { ...resumo, ...(arq?.pdf_url ? { pdf: arq.pdf_url } : {}), ...(arq?.pasta_url ? { pasta: arq.pasta_url } : {}) } : undefined,
      origem: { sistema: 'vistoria-saude', dono_original: v.owner ?? null, concluida_em: v.completed_at ?? null },
    }))
    if (arq || Object.keys(fotos).length) await set(ref(db, O('relatorios', id)), limpo({
      inspection_id: id, pasta_url: arq?.pasta_url ?? '', pdf_url: arq?.pdf_url ?? '', pdf_id: arq?.pdf_id ?? '', fotos,
    }))
  }

  // 5) visitas antigas (o sistema de origem guarda só o resumo delas)
  if (antigas.length) {
    passo(`Copiando ${antigas.length} visitas antigas…`)
    const mapaA: Record<string, unknown> = {}
    for (const a of antigas) mapaA[String(a.id)] = limpo({ id: a.id, unit_id: Number(a.unit_id), inspected_on: a.inspected_on, inspector: a.inspector ?? '', summary: a.summary ?? {} })
    await update(ref(db, O('relatorios', '_antigas')), mapaA)
  }

  // 6) equipe: cada pessoa aprovada no Vistoria Saúde ganha um convite com o mesmo nível de acesso.
  //    As senhas não podem ser copiadas: a pessoa abre o link e cria a senha dela (uso único, vale 72 h).
  passo('Preparando os convites da equipe…')
  const equipe: ConviteEquipe[] = []
  let jaEntraram = 0
  const semLista = perfil.role !== 'admin'   // só a administração do Vistoria Saúde vê a lista de pessoas
  if (!semLista) {
    const pessoas = (await origem.tabela('profiles', '&approved=is.true').catch(() => [] as Linha[]))
      .filter((p) => String(p.email ?? '').toLowerCase() !== (eu.email ?? '').toLowerCase())
    const usuarios = Object.values(((await get(ref(db, O('usuarios')))).val() ?? {}) as Record<string, { email?: string }>)
    const dentro = new Set(usuarios.map((u) => (u.email ?? '').toLowerCase()))
    // convites antigos desta cópia ainda não usados: revoga, para não ficar link solto
    const antigos = ((await get(ref(db, O('convites')))).val() ?? {}) as Record<string, { usado?: boolean; revogado?: boolean; origem?: string }>
    const revogar: Record<string, boolean> = {}
    for (const [h, c] of Object.entries(antigos)) if (c.origem === 'vistoria-saude' && !c.usado && !c.revogado) revogar[`${h}/revogado`] = true
    if (Object.keys(revogar).length) await update(ref(db, O('convites')), revogar)
    const adm = NIVEIS_CONVITE.op.find((n) => n.id === 'op-adm')!
    for (const p of pessoas) {
      const email = String(p.email ?? '').trim()
      if (!email) continue
      if (dentro.has(email.toLowerCase())) { jaEntraram++; continue }
      const ehAdm = p.role === 'admin'
      const nivel = ehAdm ? adm : { id: 'op-equipe', t: 'Equipe', desc: '', dados: dadosEquipe({ inspecao: true, abrir: true, resolver: false }) }
      const nome = String(p.name ?? '') || email.split('@')[0]
      const link = await criarConvite(CLIENTE_SAUDE, 'op', { ...nivel, dados: { ...nivel.dados, origem: 'vistoria-saude', email_sugerido: email } }, nome, 72)
      equipe.push({ nome, email, papel: ehAdm ? 'ADM (vê e edita tudo)' : 'Inspeção + Abrir chamado', link })
    }
  }

  await update(ref(db, O('config')), { area: 'saude', importado: { de: 'vistoria-saude', em: Date.now(), unidades: unidades.length, vistorias: vistorias.length, antigas: antigas.length, fotos: nFotos } })
  passo('Pronto.')
  return { unidades: unidades.length, vistorias: vistorias.length, antigas: antigas.length, fotos: nFotos, fotosNoDrive: nDrive, criado, equipe, jaEntraram, semLista }
}
