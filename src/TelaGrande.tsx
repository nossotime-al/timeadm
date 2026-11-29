/*
 * Tela grande do Time ADM (computador), aprovada pelo dono em 29/11/2026.
 * Três modelos, cada pessoa escolhe o seu em Aparência; o celular continua igual.
 *  A · Centro de comando (padrão): clientes na lateral, cliente no meio, "acontecendo agora" à direita.
 *  B · Lista e detalhe: tabela de clientes com números no meio e o cliente aberto à direita.
 *  C · Visão geral: números do ecossistema no topo, tabela de todos e o cliente aberto ao lado.
 */
import { useEffect, useMemo, useState } from 'react'
import { estaOnline, normal, type Cliente } from './lib'
import { ABERTO, carregarTudo, juntarPessoas, type Dados } from './Torre'

export type TelaGrande = 'A' | 'B' | 'C'
export const TELAS: { id: TelaGrande; nome: string; dica: string }[] = [
  { id: 'A', nome: 'Centro de comando', dica: 'clientes ao lado, cliente no meio, agora à direita' },
  { id: 'B', nome: 'Lista e detalhe', dica: 'tabela de clientes e o cliente ao lado' },
  { id: 'C', nome: 'Visão geral', dica: 'números de todos e tabela completa' },
]
export const lerTela = (): TelaGrande => { try { const t = localStorage.getItem('adm-tela') as TelaGrande | null; if (t && TELAS.some((x) => x.id === t)) return t } catch { /* */ } return 'A' }
export function definirTela(t: TelaGrande) { try { localStorage.setItem('adm-tela', t) } catch { /* */ } window.dispatchEvent(new Event('adm-tela')) }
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

const ST: Record<string, [string, string]> = { ativo: ['ativo', 'st-ok'], implantando: ['implantando', 'st-imp'], suspenso: ['suspenso', 'st-sus'] }
const TIPO: Record<string, string> = { secretaria: 'Secretaria', prefeitura: 'Prefeitura', governo: 'Governo', saude: 'Saúde' }

function useBusca(clientes: Cliente[]) {
  const [busca, setBusca] = useState('')
  const [st, setSt] = useState('')
  const l = useMemo(() => {
    const b = normal(busca)
    return clientes.filter((c) => (!st || c.status === st) && (!b || normal(`${c.nome} ${c.prefeitura ?? ''} ${c.marca_nome ?? ''} ${c.id}`).includes(b)))
  }, [clientes, busca, st])
  return { busca, setBusca, st, setSt, l }
}

/* ------------------------------------------------------------------ A · lista lateral de clientes */
export function ListaLateral({ clientes, atual, escolher }: { clientes: Cliente[]; atual: string; escolher: (id: string) => void }) {
  const { busca, setBusca, l } = useBusca(clientes)
  return (
    <div className="tg-lista">
      <p className="tg-rot">Clientes · {clientes.length}</p>
      <input className="tg-busca" placeholder="Buscar cliente" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <div className="tg-itens">
        {l.slice(0, 200).map((c) => (
          <button key={c.id} className={'tg-it' + (c.id === atual ? ' on' : '')} onClick={() => escolher(c.id)}>
            <span>{c.nome}</span><i className={'tg-bola ' + (ST[c.status]?.[1] ?? '')} title={c.status} />
          </button>
        ))}
        {!l.length && <small className="dica">Nenhum cliente com esse nome.</small>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ B e C · tabela de clientes */
export function TabelaClientes({ clientes, atual, escolher, r, completa }: { clientes: Cliente[]; atual: string; escolher: (id: string) => void; r: Record<string, Resumo | null>; completa?: boolean }) {
  const { busca, setBusca, st, setSt, l } = useBusca(clientes)
  const n = (v: number | undefined, cor = '') => (v === undefined ? <span className="dica">…</span> : v ? <b className={cor}>{v}</b> : <span className="dica">—</span>)
  return (
    <div className="tg-tabela">
      <div className="tg-filtros">
        <input className="tg-busca" placeholder={`Buscar entre ${clientes.length} clientes, cidade ou estado`} value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="chips">
          {[['', 'Todos'], ['ativo', 'Ativos'], ['implantando', 'Implantando'], ['suspenso', 'Suspensos']].map(([v, t]) => (
            <button key={v} className={'chip' + (st === v ? ' on' : '')} onClick={() => setSt(v)}>{t}</button>
          ))}
        </div>
      </div>
      <div className="tg-rolo">
        <table>
          <thead><tr><th>Cliente</th>{completa && <th>Modelo</th>}<th>Pessoas</th><th>Online</th><th>Chamados</th>{completa && <th>Inspeções</th>}<th>{completa ? 'Situação' : 'Atrasos'}</th></tr></thead>
          <tbody>
            {l.slice(0, 300).map((c) => {
              const x = r[c.id] ?? undefined
              return (
                <tr key={c.id} className={c.id === atual ? 'on' : ''} onClick={() => escolher(c.id)}>
                  <td><b>{c.nome}</b>{!completa && <small>{c.prefeitura || TIPO[c.modelo] || ''} {c.status !== 'ativo' && `· ${c.status}`}</small>}</td>
                  {completa && <td>{TIPO[c.modelo] ?? c.modelo}</td>}
                  <td>{n(x?.pessoas)}</td>
                  <td>{n(x?.online, 'ok')}</td>
                  <td>{n(x?.chamados, x?.urgentes ? 'ru' : 'al')}</td>
                  {completa && <td>{n(x?.inspMes)}</td>}
                  <td>{completa ? <span className={'status ' + (ST[c.status]?.[1] ?? '')}>{ST[c.status]?.[0] ?? c.status}</span> : n(x?.atrasados, 'al')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!l.length && <p className="dica" style={{ padding: '1rem' }}>Nenhum cliente com esse filtro.</p>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ C · números do ecossistema */
export function NumerosGerais({ clientes, r, abrirAba }: { clientes: Cliente[]; r: Record<string, Resumo | null>; abrirAba: (a: 'aovivo' | 'convites') => void }) {
  const v = Object.values(r).filter(Boolean) as Resumo[]
  const soma = (k: keyof Resumo) => v.reduce((a, x) => a + x[k], 0)
  const carregando = v.length < clientes.length
  const q: [string, number, string, string, () => void][] = [
    ['Clientes', clientes.length, `${clientes.filter((c) => c.status === 'ativo').length} ativos`, '', () => abrirAba('aovivo')],
    ['Pessoas', soma('pessoas'), `${soma('online')} online agora`, '', () => abrirAba('aovivo')],
    ['Chamados abertos', soma('chamados'), `${soma('urgentes')} urgentes`, soma('urgentes') ? 'ru' : '', () => abrirAba('aovivo')],
    ['Inspeções', soma('inspMes'), 'no mês', '', () => abrirAba('aovivo')],
    ['Comandos atrasados', soma('atrasados'), 'em todos os clientes', soma('atrasados') ? 'al' : '', () => abrirAba('aovivo')],
  ]
  return (
    <div className="tg-numeros">
      {q.map(([t, n, s, cor, f]) => (
        <button key={t} className="tg-num" onClick={f}>
          <b className={cor}>{n.toLocaleString('pt-BR')}</b><span>{t}</span><small>{carregando && t !== 'Clientes' ? 'somando…' : s}</small>
        </button>
      ))}
    </div>
  )
}
