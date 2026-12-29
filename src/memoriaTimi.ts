import { auth } from './lib'

/*
 * Memória do Timi (dono 28/12 11h39): o que ele já sabe, o que aprendeu com o Gemini e a porcentagem de perguntas que já responde sozinho.
 * Quem conta e guarda é o servidor (functions/timi-placar.js do nossotime, função ia, só para o dono). O que ele foi treinado para saber
 * vem do próprio Nosso Time (nossotime.site/timi-sabe.json, refeito a cada publicação).
 */
const URL_IA = 'https://us-central1-timeoperacao-eb6d2.cloudfunctions.net/ia'
const URL_SABE = 'https://nossotime.site/timi-sabe.json'
export type Dia = { sozinho?: number; lembrou?: number; gemini?: number; nao?: number; fora?: number }
export type Aprendida = { pergunta: string; resposta: string; em: number }
type Par = [certas: number, total: number]
export type Rodada = { em: string; criar: Par; agir: Par; perguntar: Par; conversar: Par; ofensa: Par; /** a mesma prova, com o Gemini respondendo o que ele não sabe (dono 29/12) */ juntos?: Par }
export type Placar = { clientes: Record<string, { dias: Record<string, Dia>; aprendeu: Aprendida[] }>; treino: Rodada[] }
export type Item = { p: string; /** a resposta */ r?: string; /** de onde ele busca na hora */ de?: string }
export type Grupo = { nome: string; itens: Item[] }
export type Sabe = { perguntas: Grupo[]; pedidos: Grupo[]; funcoes: Grupo[]; acoes: string[] }

export const ASSUNTOS: { k: keyof Omit<Rodada, 'em' | 'juntos'>; nome: string }[] = [
  { k: 'criar', nome: 'Criar comandos, reuniões e lembretes' }, { k: 'agir', nome: 'Cobrar, mudar prazo, concluir' }, { k: 'perguntar', nome: 'Responder perguntas' },
  { k: 'conversar', nome: 'Manter a conversa' }, { k: 'ofensa', nome: 'Lidar com xingamento e fala sem sentido' },
]
/** Com menos perguntas que isto a porcentagem do uso pula demais: até lá vale a última prova. */
export const MINIMO = 20
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const diaDe = (ms: number) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'America/Maceio' })

export function daRodada(r: Rodada) {
  const [certas, total] = ASSUNTOS.reduce(([a, b], { k }) => [a + r[k][0], b + r[k][1]], [0, 0])
  return { certas, total, pct: pct(certas, total), juntos: r.juntos ? { certas: r.juntos[0], total: r.juntos[1], pct: pct(...r.juntos) } : null }
}
/** Tudo que a tela e os PDFs mostram, para um cliente ou para todos. */
export function resumoDoTimi(p: Placar, insts: string[], agora = Date.now(), dias = 30) {
  const desde = diaDe(agora - (dias - 1) * 864e5), s = { sozinho: 0, lembrou: 0, gemini: 0, nao: 0, fora: 0 }, aprendeu: (Aprendida & { inst: string })[] = []
  for (const i of insts) {
    const c = p.clientes[i]; if (!c) continue
    for (const [d, x] of Object.entries(c.dias)) if (d >= desde) for (const k of Object.keys(s) as (keyof typeof s)[]) s[k] += x[k] ?? 0
    aprendeu.push(...c.aprendeu.map((a) => ({ ...a, inst: i })))
  }
  // o de fora do Nosso Time ele não tem que saber: fica fora da conta
  const total = s.sozinho + s.lembrou + s.gemini + s.nao, ele = s.sozinho + s.lembrou, prova = p.treino.length ? daRodada(p.treino[p.treino.length - 1]) : null
  const uso = total >= MINIMO || !prova
  return {
    ...s, total, ele, uso, prova, sabe: uso ? pct(ele, total) : prova!.pct,
    doGemini: pct(s.gemini, total), semResposta: pct(s.nao, total),
    /** do que ele não sabia de treino, quanto já responde de memória */ jaAprendeu: pct(s.lembrou, s.lembrou + s.gemini),
    aprendeu: aprendeu.sort((a, b) => b.em - a.em),
  }
}
export const quantos = (l: Grupo[]) => l.reduce((n, g) => n + g.itens.length, 0)

export async function buscarPlacar(insts: string[]): Promise<Placar> {
  const token = await auth.currentUser?.getIdToken()
  if (!token) throw new Error('Entre de novo no Time ADM.')
  const r = await fetch(URL_IA, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'timi_memoria', insts }) })
  const j = await r.json().catch(() => ({})) as Placar & { erro?: string }
  if (!r.ok || !j.clientes) throw new Error(j.erro || 'Não deu para abrir a memória do Timi agora. Tente de novo.')
  return j
}
export async function buscarSabe(): Promise<Sabe> {
  const r = await fetch(`${URL_SABE}?v=${diaDe(Date.now())}-${new Date().getHours()}`)
  if (!r.ok) throw new Error('A lista do que ele sabe não abriu. Tente de novo.')
  return await r.json() as Sabe
}
