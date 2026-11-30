import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, type User } from 'firebase/auth'
import { get, ref, remove, set, update } from 'firebase/database'
import { auth, db, ehDono, limpo } from './lib'

/*
 * Equipe do Time ADM (pedido do dono 30/11, opção "só o dono convida"):
 * o dono gera um link de uso único; quem entra por ele vira ADM do Time ADM (vê e cuida de todos os clientes),
 * mas não convida, não desativa nem tira ninguém da equipe. Regras: timeadm_admins e timeadm_convites (nossotime/scripts/regras.mjs).
 */
export const SITE_TIMEADM = 'https://timeadm.site/'
export type MembroAdm = { uid: string; nome: string; email?: string; ativo: boolean; desde: number; convite?: string }
export type ConviteAdm = { hash: string; nome_sugerido?: string; criado_em: number; expira_em: number; usado: boolean; revogado: boolean; usado_por?: string; usado_em?: number }

async function resumo(t: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/** Quem pode usar o Time ADM: o dono ou alguém ativo na equipe. */
export async function temAcesso(u: User | null): Promise<boolean> {
  if (!u) return false
  if (ehDono(u)) return true
  try { return (await get(ref(db, `timeadm_admins/${u.uid}/ativo`))).val() === true } catch { return false }
}

export async function criarConviteAdm(nome = '', horas: 48 | 72 = 72): Promise<string> {
  const b = crypto.getRandomValues(new Uint8Array(24))
  const token = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const agora = Date.now()
  await set(ref(db, `timeadm_convites/${await resumo(token)}`), limpo({
    criado_por: auth.currentUser?.uid, criado_em: agora, expira_em: agora + horas * 3600e3, usado: false, revogado: false, nome_sugerido: nome.trim() || undefined,
  }))
  return `${SITE_TIMEADM}?adm=${token}`
}

export async function carregarEquipeAdm(): Promise<{ membros: MembroAdm[]; convites: ConviteAdm[] }> {
  const [m, c] = await Promise.all([get(ref(db, 'timeadm_admins')), get(ref(db, 'timeadm_convites'))])
  const membros = Object.entries((m.val() ?? {}) as Record<string, Omit<MembroAdm, 'uid'>>).map(([uid, x]) => ({ ...x, uid })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const convites = Object.entries((c.val() ?? {}) as Record<string, Omit<ConviteAdm, 'hash'>>).map(([hash, x]) => ({ ...x, hash })).sort((a, b) => b.criado_em - a.criado_em)
  return { membros, convites }
}
export const revogarConviteAdm = (hash: string) => set(ref(db, `timeadm_convites/${hash}/revogado`), true)
export const apagarConviteAdm = (hash: string) => remove(ref(db, `timeadm_convites/${hash}`))
export const mudarAtivoAdm = (uid: string, ativo: boolean) => set(ref(db, `timeadm_admins/${uid}/ativo`), ativo)
export const tirarDaEquipe = (uid: string) => remove(ref(db, `timeadm_admins/${uid}`))
export const situacaoConviteAdm = (c: ConviteAdm) => (c.usado ? 'usado' : c.revogado ? 'revogado' : c.expira_em < Date.now() ? 'vencido' : 'valendo')

/** Link de convite aberto agora (?adm=...), ou vazio. */
export function tokenDoLink(): string {
  try { return new URLSearchParams(location.search).get('adm') ?? '' } catch { return '' }
}
export function limparLink() {
  try { const u = new URL(location.href); u.searchParams.delete('adm'); history.replaceState(null, '', u.pathname + u.search + u.hash) } catch { /* */ }
}

/** Cria a conta (ou entra numa que já existe) e usa o convite. Gravação única: entra na equipe e queima o convite juntos. */
export async function aceitarConviteAdm(token: string, dados: { nome: string; email: string; senha: string; novaConta: boolean }) {
  const email = dados.email.trim()
  const cred = dados.novaConta
    ? await createUserWithEmailAndPassword(auth, email, dados.senha)
    : await signInWithEmailAndPassword(auth, email, dados.senha)
  const u = cred.user
  const nome = dados.nome.trim() || u.displayName || email.split('@')[0]
  if (dados.novaConta && dados.nome.trim()) await updateProfile(u, { displayName: nome }).catch(() => undefined)
  const hash = await resumo(token)
  const agora = Date.now()
  await update(ref(db), {
    [`timeadm_admins/${u.uid}`]: { nome, email, ativo: true, desde: agora, convite: hash },
    [`timeadm_convites/${hash}/usado`]: true,
    [`timeadm_convites/${hash}/usado_por`]: u.uid,
    [`timeadm_convites/${hash}/usado_em`]: agora,
  })
  limparLink()
}
