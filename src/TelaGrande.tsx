/*
 * Tela grande do Time ADM (computador). Navegação por níveis, pensada para muitos clientes
 * (ex.: 10 prefeituras com 20 secretarias cada): Prefeitura › Secretaria › função, cada função numa tela.
 * Três modelos aprovados pelo dono em 29/11/2026; cada pessoa escolhe o seu em Aparência; o celular continua igual.
 *  1 · Árvore (principal): prefeituras e secretarias na barra lateral, funções ao lado, a tela no meio.
 *  2 · Colunas: Prefeituras › Secretarias › Funções › tela, lado a lado.
 *  3 · Cartões por nível: um passo de cada vez, com o caminho no topo.
 */
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { estaOnline, normal, type Cliente } from './lib'
import { ABERTO, carregarTudo, juntarPessoas, type Area, type Dados } from './Torre'

export type TelaGrande = '1' | '2' | '3'
export const TELAS: { id: TelaGrande; nome: string; dica: string }[] = [
  { id: '1', nome: 'Árvore', dica: 'prefeituras e secretarias sempre à vista' },
  { id: '2', nome: 'Colunas', dica: 'prefeituras › secretarias › funções, lado a lado' },
  { id: '3', nome: 'Cartões por nível', dica: 'um passo de cada vez' },
]
/** B3-19 (dono 07/12): um visual só. No computador a navegação é sempre a Árvore. */
export const lerTela = (): TelaGrande => '1'
export function definirTela(t: TelaGrande) { try { localStorage.setItem('adm-tela2', t) } catch { /* */ } window.dispatchEvent(new Event('adm-tela')) }
export function useTela() {
  const [t, setT] = useState<TelaGrande>(lerTela)
  useEffect(() => { const f = () => setT(lerTela()); window.addEventListener('adm-tela', f); return () => window.removeEventListener('adm-tela', f) }, [])
  return t
}
/** Verdadeiro quando a tela é de computador (a experiência própria de tela grande). */
export function useTelaGrande() {
  const q = '(min-width: 1100px)'
  const [g, setG] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches)
  useEffect(() => { if (typeof matchMedia !== 'function') return; const m = matchMedia(q); const f = () => setG(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return g
}

/* ------------------------------------------------------------------ números por cliente */
export type Resumo = { pessoas: number; online: number; chamados: number; urgentes: number; inspMes: number; atrasados: number }
const cache = new Map<string, { em: number; p: Promise<Resumo | null> }>()
function resumir(d: Dados): Resumo {
  const inicio = new Date(); inicio.setDate(1); inicio.setHours(0, 0, 0, 0); const mes = inicio.toISOString().slice(0, 10)
  const abertos = d.chamados.filter((c) => ABERTO(c.status))
  const agora = Date.now()
  return {
    pessoas: juntarPessoas(d).length,
    online: Object.values(d.presenca).filter(estaOnline).length,
    chamados: abertos.length,
    urgentes: abertos.filter((c) => /urgente/i.test(c.prioridade)).length,
    inspMes: d.inspecoes.filter((i) => i.status === 'completed' && i.dia >= mes).length,
    atrasados: (d.nt?.itens ?? []).filter((i) => ABERTO(i.status) && (i.prazo ?? Infinity) < agora).length,
  }
}
function resumoDe(c: Cliente, forcar = false) {
  const x = cache.get(c.id)
  if (x && !forcar && Date.now() - x.em < 120e3) return x.p
  const p = carregarTudo(c).then(resumir).catch(() => null)
  cache.set(c.id, { em: Date.now(), p }); return p
}
export function useResumos(clientes: Cliente[]) {
  const [r, setR] = useState<Record<string, Resumo | null>>({})
  const [vez, setVez] = useState(0)
  useEffect(() => {
    let vivo = true
    for (const c of clientes) void resumoDe(c, vez > 0).then((x) => { if (vivo) setR((o) => ({ ...o, [c.id]: x })) })
    return () => { vivo = false }
  }, [clientes.map((c) => c.id).join(','), vez])
  return { r, recarregar: () => setVez((v) => v + 1) }
}

const BOLA: Record<string, string> = { ativo: 'st-ok', implantando: 'st-imp', suspenso: 'st-sus' }

/* ------------------------------------------------------------------ hierarquia: prefeitura (ou governo) › secretarias */
export const SEM_GRUPO = 'Clientes avulsos'
export const grupoDe = (c: Cliente) => c.prefeitura?.trim() || SEM_GRUPO
export type Grupo = { nome: string; clientes: Cliente[] }
export function agrupar(clientes: Cliente[]): Grupo[] {
  const m = new Map<string, Cliente[]>()
  for (const c of clientes) { const g = grupoDe(c); m.set(g, [...(m.get(g) ?? []), c]) }
  return [...m.entries()].map(([nome, l]) => ({ nome, clientes: l.sort((a, b) => a.nome.localeCompare(b.nome)) }))
    .sort((a, b) => (a.nome === SEM_GRUPO ? 1 : b.nome === SEM_GRUPO ? -1 : a.nome.localeCompare(b.nome)))
}
const casa = (c: Cliente, b: string) => !b || normal(`${c.nome} ${c.prefeitura ?? ''} ${c.marca_nome ?? ''} ${c.id}`).includes(b)

/** Funções de um cliente, cada uma numa tela. */
export function funcoesDe(c: Cliente): [Area | null, string][] {
  const nt = Boolean(c.modulos.nosso_time), op = Boolean(c.modulos.inspecao || c.modulos.chamados)
  const l: [Area | null, string, boolean][] = [
    [null, 'Visão geral', true], ['pessoas', 'Pessoas', true], ['comandos', 'Comandos e monitoramentos', nt],
    ['chamados', 'Chamados das escolas', op], ['inspecoes', 'Inspeções', Boolean(c.modulos.inspecao)], ['escolas', 'Escolas e unidades', op],
    ['reunioes', 'Reuniões e atas', nt], ['agenda', 'Agenda', nt], ['estrutura', 'Setores, blocos e pedidos', nt], ['conversas', 'Conversas (só números)', nt],
    ['mais', 'Espaço, convites e lixeira', true], ['ajustes', 'Ajustes', true],
  ]
  return l.filter((x) => x[2]).map(([a, t]) => [a, t])
}
export const nomeFuncao = (a: Area | null) => ({ pessoas: 'Pessoas', comandos: 'Comandos e monitoramentos', chamados: 'Chamados das escolas', inspecoes: 'Inspeções', escolas: 'Escolas e unidades', reunioes: 'Reuniões e atas', agenda: 'Agenda', estrutura: 'Setores, blocos e pedidos', conversas: 'Conversas', mais: 'Espaço, convites e lixeira', ajustes: 'Ajustes' } as Record<string, string>)[a ?? ''] ?? 'Visão geral'

/** Caminho no topo: Início › Prefeitura › Secretaria › Função. Cada pedaço é clicável. */
export function Caminho({ partes }: { partes: [string, (() => void) | null][] }) {
  return (
    <nav className="tg-caminho" aria-label="Onde você está">
      {partes.map(([t, f], k) => (
        <span key={k}>{k > 0 && <i>›</i>}{f && k < partes.length - 1 ? <button className="link" onClick={f}>{t}</button> : <b>{t}</b>}</span>
      ))}
    </nav>
  )
}

/** Lista das funções do cliente (modelos 1 e 2). */
export function Funcoes({ c, area, abrir }: { c: Cliente; area: Area | null; abrir: (a: Area | null) => void }) {
  return (
    <div className="tg-funcoes">
      <p className="tg-rot">{c.nome}</p>
      {funcoesDe(c).map(([a, t]) => <button key={a ?? 'visao'} className={'tg-fn' + (area === a ? ' on' : '')} onClick={() => abrir(a)}>{t}</button>)}
    </div>
  )
}

/* ------------------------------------------------------------------ 1 · Árvore
 * Dono 08/12 (Modelo B): a barra lateral mostra só "Você está em" e um botão grande. O botão abre a janela
 * "Escolher prefeitura ou secretaria": busca no topo, prefeituras/governos em colunas, nome inteiro e,
 * em cada secretaria, os botões Abrir e Editar. Nada cortado e sem rolagem de lado. */
const IcPredio = () => <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
const IcLupa = () => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
const IcSeta = () => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
const IcLapis = () => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
const NOME_ST: Record<string, string> = { ativo: 'Ativo', implantando: 'Implantando', suspenso: 'Suspenso' }
const IcFechar = () => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
export function Arvore({ clientes, atual, escolher, editar }: { clientes: Cliente[]; atual: string; escolher: (id: string) => void; editar?: (id: string) => void }) {
  const [aberta, setAberta] = useState(false)
  const c = clientes.find((x) => x.id === atual)
  return (
    <div className="tg-arvore">
      {c && (<>
        <p className="tg-rot">Você está em</p>
        <button type="button" className="tg-atual" onClick={() => setAberta(true)} title="Trocar de prefeitura ou secretaria">
          <small>{grupoDe(c)}</small><b>{c.nome}</b>
        </button>
      </>)}
      <button type="button" className="primario tg-abrir-lista" onClick={() => setAberta(true)}><IcPredio />Prefeituras e secretarias</button>
      {aberta && createPortal(<JanelaClientes clientes={clientes} atual={atual} fechar={() => setAberta(false)} escolher={(id) => { setAberta(false); escolher(id) }} editar={editar ? (id) => { setAberta(false); editar(id) } : undefined} />, document.body)}
    </div>
  )
}

function JanelaClientes({ clientes, atual, fechar, escolher, editar }: { clientes: Cliente[]; atual: string; fechar: () => void; escolher: (id: string) => void; editar?: (id: string) => void }) {
  const [busca, setBusca] = useState('')
  const b = normal(busca)
  const grupos = useMemo(() => agrupar(clientes).map((g) => ({ ...g, clientes: normal(g.nome).includes(b) ? g.clientes : g.clientes.filter((c) => casa(c, b)) })).filter((g) => g.clientes.length), [clientes, b])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    window.addEventListener('keydown', f)
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = o }
  }, [])
  return (
    <div className="tg-jan-fundo" onClick={fechar}>
      <div className="tg-jan" role="dialog" aria-modal="true" aria-label="Escolher prefeitura ou secretaria" onClick={(e) => e.stopPropagation()}>
        <div className="tg-jan-cab">
          <b>Escolher prefeitura ou secretaria</b>
          <button type="button" className="tg-jan-x" onClick={fechar} aria-label="Fechar"><IcFechar /></button>
        </div>
        <label className="tg-busca-arv grande"><IcLupa /><input autoFocus placeholder="Buscar por nome, sigla ou cidade" aria-label="Buscar prefeitura ou secretaria" value={busca} onChange={(e) => setBusca(e.target.value)} />{busca && <button type="button" className="tg-limpar" aria-label="Limpar busca" onClick={() => setBusca('')}>✕</button>}</label>
        <div className="tg-jan-cols">
          {grupos.map((g) => (
            <section key={g.nome} className="tg-jan-col">
              <h4><IcPredio /><span>{g.nome}</span><small>{g.clientes.length}</small></h4>
              {g.clientes.map((c) => (
                <div key={c.id} className={'tg-jan-it' + (c.id === atual ? ' on' : '')}>
                  <div className="l" title={NOME_ST[c.status] ?? c.status}><i className={'tg-bola ' + (BOLA[c.status] ?? '')} /><span>{c.nome}</span></div>
                  <div className="a">
                    <button type="button" className="primario" onClick={() => escolher(c.id)}><IcSeta />Abrir</button>
                    {editar && <button type="button" onClick={() => editar(c.id)}><IcLapis />Editar</button>}
                  </div>
                </div>
              ))}
            </section>
          ))}
          {!grupos.length && <p className="dica">Nada com esse nome.</p>}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ 2 · Colunas */
export function Coluna<T>({ titulo, itens, chave, nome, atual, escolher, extra, busca }: { titulo: string; itens: T[]; chave: (x: T) => string; nome: (x: T) => string; atual: string; escolher: (x: T) => void; extra?: (x: T) => string; busca?: boolean }) {
  const [q, setQ] = useState('')
  const l = itens.filter((x) => !q || normal(nome(x)).includes(normal(q)))
  return (
    <div className="tg-coluna">
      <p className="tg-rot">{titulo} · {itens.length}</p>
      {busca && <input className="tg-busca" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />}
      <div className="tg-itens">
        {l.map((x) => (
          <button key={chave(x)} className={'tg-it' + (chave(x) === atual ? ' on' : '')} onClick={() => escolher(x)}>
            <span>{nome(x)}</span>{extra && <small>{extra(x)}</small>}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ 3 · Cartões por nível */
export function CartoesGrupos({ clientes, abrirGrupo, abrirCliente }: { clientes: Cliente[]; abrirGrupo: (g: string) => void; abrirCliente: (id: string) => void }) {
  const [busca, setBusca] = useState('')
  const b = normal(busca)
  const grupos = agrupar(clientes)
  const achados = b ? clientes.filter((c) => casa(c, b)) : []
  return (
    <>
      <input className="tg-busca grande" placeholder="Buscar em tudo: prefeitura, governo, secretaria" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {b ? (
        <div className="tg-cartoes">
          {achados.map((c) => <button key={c.id} className="tg-cartao" onClick={() => abrirCliente(c.id)}><b>{c.nome}</b><small>{grupoDe(c)} · {c.status}</small></button>)}
          {!achados.length && <p className="dica">Nada com esse nome.</p>}
        </div>
      ) : (
        <div className="tg-cartoes">
          {grupos.map((g) => (
            <button key={g.nome} className="tg-cartao" onClick={() => abrirGrupo(g.nome)}>
              <b>{g.nome}</b>
              <small>{g.clientes.length} {g.clientes.length === 1 ? 'secretaria' : 'secretarias'} · {g.clientes.filter((c) => c.status === 'ativo').length} ativas</small>
              {g.clientes.some((c) => c.status !== 'ativo') && <small className="al">{g.clientes.filter((c) => c.status === 'implantando').length} implantando · {g.clientes.filter((c) => c.status === 'suspenso').length} suspensas</small>}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
export function CartoesSecretarias({ clientes, abrirCliente, novaSecretaria }: { clientes: Cliente[]; abrirCliente: (id: string) => void; novaSecretaria?: () => void }) {
  const { r } = useResumos(clientes)
  const [busca, setBusca] = useState('')
  const l = clientes.filter((c) => casa(c, normal(busca)))
  const v = (n?: number) => (n === undefined ? '…' : n)
  return (
    <>
      {clientes.length > 6 && <input className="tg-busca" placeholder="Buscar secretaria" value={busca} onChange={(e) => setBusca(e.target.value)} />}
      <div className="tg-cartoes">
        {l.map((c) => {
          const x = r[c.id] ?? undefined
          return (
            <button key={c.id} className="tg-cartao" onClick={() => abrirCliente(c.id)}>
              <b><i className={'tg-bola ' + (BOLA[c.status] ?? '')} /> {c.nome}</b>
              <small><b>{v(x?.pessoas)}</b> pessoas · <span className="ok">{v(x?.online)} online</span></small>
              <small><span className={x?.chamados ? 'ru' : ''}>{v(x?.chamados)} chamados</span> · <span className={x?.atrasados ? 'al' : ''}>{v(x?.atrasados)} atrasos</span></small>
            </button>
          )
        })}
        {novaSecretaria && <button className="tg-cartao tg-cartao-novo" onClick={novaSecretaria}><b>＋ Nova secretaria</b><small>manual, pelo assistente, por PDF ou foto</small></button>}
      </div>
    </>
  )
}
