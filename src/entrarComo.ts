/*
 * Entrar como outra pessoa (pedido do dono, 13/12): "no Time ADM, entrar no perfil de qualquer cliente e usuário
 * como se estivesse logado nos acessos deles". Só o dono, com a senha de 6 dígitos dele, conferida no servidor
 * (função entrarComo). O servidor confere se a pessoa está mesmo naquele app e secretaria, grava o registro
 * (seguranca/espelho) e devolve um passe de 1 uso. O app de destino abre numa aba nova, já como a pessoa, com a faixa
 * no alto; o login do dono e as outras abas não mudam. A entrada fecha no botão Sair, ao fechar a aba ou em 1 hora.
 */
import { get, ref } from 'firebase/database'
import { auth, db, SITE_NOSSOTIME, SITE_OPERACAO, instituicaoDe, type Cliente } from './lib'

const URL_ENTRAR_COMO = 'https://us-central1-timeoperacao-eb6d2.cloudfunctions.net/entrarComo'
export type AppDestino = 'nt' | 'op'

/** Endereço do app de destino com o passe depois do # (o # não vai a nenhum servidor). */
export function enderecoDestino(app: AppDestino, cli: Cliente, codigo: string) {
  const base = app === 'nt'
    ? `${SITE_NOSSOTIME}?inst=${encodeURIComponent(instituicaoDe(cli))}&org=${encodeURIComponent(cli.id)}`
    : `${SITE_OPERACAO}?orgao=${encodeURIComponent(cli.id)}`
  return `${base}#passe=${codigo}&espelho=1`
}

/**
 * Abre a aba e entra. A aba nasce em branco no próprio toque (senão o navegador bloqueia) e só depois recebe o endereço.
 * Lança erro com a frase para o dono; nesse caso a aba em branco é fechada.
 */
export async function entrarComo(app: AppDestino, cli: Cliente, alvo: string, pin: string): Promise<{ nome: string; ate: number }> {
  const janela = window.open('', '_blank')
  try {
    if (janela) {
      janela.opener = null
      janela.document.title = 'Entrando…'
      janela.document.body.style.cssText = 'margin:0;display:grid;place-items:center;height:100vh;font:600 15px system-ui,sans-serif;color:#64748b;background:#f8fafc'
      janela.document.body.textContent = 'Entrando…'
    }
    const id = await auth.currentUser?.getIdToken()
    if (!id) throw new Error('Entre de novo no Time ADM.')
    const r = await fetch(URL_ENTRAR_COMO, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + id },
      body: JSON.stringify({ acao: 'abrir', alvo, app, org: cli.id, inst: app === 'nt' ? instituicaoDe(cli) : undefined, pin }),
    })
    const j = (await r.json().catch(() => ({}))) as { codigo?: string; ate?: number; nome?: string; erro?: string }
    if (!r.ok || !j.codigo) throw new Error(j.erro || 'Não deu para entrar agora. Tente de novo em instantes.')
    const destino = enderecoDestino(app, cli, j.codigo)
    if (janela && !janela.closed) janela.location.replace(destino)
    else throw new Error('O navegador bloqueou a aba nova. Libere as janelas do timeadm.site e tente de novo.')
    return { nome: j.nome ?? '', ate: j.ate ?? 0 }
  } catch (e) {
    try { janela?.close() } catch { /* */ }
    throw e
  }
}

/**
 * Pacotão (dono 21/12): clicou no cliente, entrou. Abre o app do cliente numa aba nova vendo tudo como o chefe
 * (governador/prefeito), sem senha e sem login. A conta do dono logada direto nos apps é um usuário comum: a visão de ADM
 * só vem desta entrada marcada (função entrarComo, acao "cliente"), que fica no registro e fecha sozinha em 1 hora.
 */
export async function entrarNoCliente(app: AppDestino, cli: Cliente): Promise<void> {
  const janela = window.open('', '_blank')
  try {
    if (janela) {
      janela.opener = null
      janela.document.title = 'Entrando…'
      janela.document.body.style.cssText = 'margin:0;display:grid;place-items:center;height:100vh;font:600 15px system-ui,sans-serif;color:#64748b;background:#f8fafc'
      janela.document.body.textContent = 'Entrando…'
    }
    const id = await auth.currentUser?.getIdToken()
    if (!id) throw new Error('Entre de novo no Time ADM.')
    const r = await fetch(URL_ENTRAR_COMO, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + id },
      body: JSON.stringify({ acao: 'cliente', app, org: cli.id, inst: app === 'nt' ? instituicaoDe(cli) : undefined }),
    })
    const j = (await r.json().catch(() => ({}))) as { codigo?: string; erro?: string }
    if (!r.ok || !j.codigo) throw new Error(j.erro || 'Não deu para entrar agora. Tente de novo em instantes.')
    if (janela && !janela.closed) janela.location.replace(enderecoDestino(app, cli, j.codigo))
    else throw new Error('O navegador bloqueou a aba nova. Libere as janelas do timeadm.site e tente de novo.')
  } catch (e) {
    try { janela?.close() } catch { /* */ }
    alert(e instanceof Error ? e.message : 'Não deu para entrar agora.')
  }
}

export type EntradaRegistro = {
  id: string; em: number; ate: number; fim?: number; alvo: string; alvo_nome: string; alvo_email?: string
  papel?: string; app: AppDestino; org: string; inst?: string
}
/** Registro das entradas como outra pessoa (mais novas primeiro). Só o dono e a equipe do Time ADM leem. */
export async function carregarEntradas(): Promise<EntradaRegistro[]> {
  const s = await get(ref(db, 'seguranca/espelho'))
  return Object.entries((s.val() ?? {}) as Record<string, Omit<EntradaRegistro, 'id'>>).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.em - a.em)
}
