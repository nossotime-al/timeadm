import { useEffect, useMemo, useState } from 'react'
import { MODELOS, lerFavoritos, marcaDe, marcarFavorito, normal, type Cliente, type ModeloId, type Status } from './lib'

/*
 * Achar um cliente no meio de muitos: busca por nome, cidade ou estado, filtros, favoritos ⭐ e recentes.
 * Mostra 30 de cada vez ("Mostrar mais"), então aguenta listas grandes. Nada rola para o lado.
 */
const lerRecentes = (): string[] => { try { return JSON.parse(localStorage.getItem('adm-recentes') || '[]') as string[] } catch { return [] } }
export function lembrarRecente(id: string) {
  try { localStorage.setItem('adm-recentes', JSON.stringify([id, ...lerRecentes().filter((x) => x !== id)].slice(0, 8))) } catch { /* */ }
}
const STATUS_T: Record<Status, string> = { ativo: 'Ativo', implantando: 'Implantando', suspenso: 'Suspenso' }

export function Seletor({ clientes, atual, escolher, todos }: { clientes: Cliente[]; atual: string; escolher: (id: string) => void; todos?: string }) {
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState(false)
  const [st, setSt] = useState<Status | ''>('')
  const [mod, setMod] = useState<ModeloId | ''>('')
  const [qtd, setQtd] = useState(30)
  const [fav, setFav] = useState<string[]>([])
  useEffect(() => { void lerFavoritos().then(setFav) }, [])
  const porId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes])
  const indice = useMemo(() => clientes.map((c) => [c, normal(`${c.nome} ${c.prefeitura ?? ''} ${marcaDe(c)} ${c.id}`)] as const), [clientes])
  const q = normal(busca.trim()).split(/\s+/).filter(Boolean)
  const achados = indice.filter(([c, t]) => (!st || c.status === st) && (!mod || c.modelo === mod) && q.every((p) => t.includes(p))).map(([c]) => c)
    .sort((a, b) => Number(fav.includes(b.id)) - Number(fav.includes(a.id)) || a.nome.localeCompare(b.nome, 'pt-BR'))
  const rapidos = [...new Set([...fav, ...lerRecentes()])].filter((id) => porId.has(id) && id !== atual).slice(0, 4)
  function pegar(id: string) { lembrarRecente(id); escolher(id); setAberto(false); setBusca(''); setQtd(30) }
  async function estrela(id: string) {
    const on = !fav.includes(id)
    setFav((l) => on ? [...l, id] : l.filter((x) => x !== id))
    await marcarFavorito(id, on).catch(() => undefined)
  }
  const nomeAtual = atual ? porId.get(atual)?.nome : todos
  const ver = aberto || q.length > 0
  return (
    <div className="seletor">
      <div className="seletor-busca">
        <span aria-hidden="true">🔎</span>
        <input value={busca} onChange={(e) => { setBusca(e.target.value); setQtd(30) }} onFocus={() => setAberto(true)}
          placeholder="Buscar cliente, cidade ou estado" aria-label="Buscar cliente" />
        {ver && <button className="quieto" onClick={() => { setAberto(false); setBusca('') }} aria-label="Fechar busca">✕</button>}
      </div>
      {!ver && (
        <div className="seletor-rapido">
          {todos && <button className={'chip' + (!atual ? ' on' : '')} onClick={() => escolher('')}>{todos}</button>}
          {nomeAtual && atual && <button className="chip on" onClick={() => setAberto(true)}>{fav.includes(atual) ? '⭐ ' : ''}{nomeAtual}</button>}
          {rapidos.map((id) => <button key={id} className="chip" onClick={() => pegar(id)}>{fav.includes(id) ? '⭐ ' : '🕘 '}{porId.get(id)!.nome}</button>)}
          <button className="chip" onClick={() => setAberto(true)}>Todos {clientes.length} ›</button>
        </div>
      )}
      {ver && (
        <div className="seletor-painel">
          <div className="chips">
            {(['', 'ativo', 'implantando', 'suspenso'] as const).map((s) => (
              <button key={s} className={'chip' + (st === s ? ' on' : '')} onClick={() => setSt(s)}>{s ? STATUS_T[s] : 'Todos'} {clientes.filter((c) => !s || c.status === s).length}</button>
            ))}
          </div>
          <div className="chips">
            <button className={'chip' + (!mod ? ' on' : '')} onClick={() => setMod('')}>Todos os modelos</button>
            {MODELOS.map((m) => <button key={m.id} className={'chip' + (mod === m.id ? ' on' : '')} onClick={() => setMod(m.id)}>{m.nome.replace(' (várias secretarias)', '')}</button>)}
          </div>
          {todos && <button className="seletor-item" onClick={() => { escolher(''); setAberto(false); setBusca('') }}><span className="seletor-logo">🌐</span><span><b>{todos}</b></span></button>}
          {!achados.length && <p className="dica">Nenhum cliente encontrado.</p>}
          {achados.slice(0, qtd).map((c) => (
            <div key={c.id} className={'seletor-item' + (c.id === atual ? ' on' : '')}>
              <button className="seletor-abrir" onClick={() => pegar(c.id)}>
                {c.logo_url ? <img className="seletor-logo" src={c.logo_url} alt="" /> : <span className="seletor-logo">🏛️</span>}
                <span><b>{c.nome}</b><small>{c.prefeitura ? `${c.prefeitura} · ` : ''}{MODELOS.find((m) => m.id === c.modelo)?.nome} · <i className={'st-' + c.status}>{STATUS_T[c.status]}</i></small></span>
              </button>
              <button className="quieto estrela" aria-label={fav.includes(c.id) ? 'Tirar dos favoritos' : 'Favoritar'} onClick={() => void estrela(c.id)}>{fav.includes(c.id) ? '⭐' : '☆'}</button>
            </div>
          ))}
          {achados.length > qtd && <button onClick={() => setQtd((n) => n + 30)}>Mostrar mais ({achados.length - qtd})</button>}
        </div>
      )}
    </div>
  )
}
