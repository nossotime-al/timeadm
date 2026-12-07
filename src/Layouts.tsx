import { useState } from 'react'
import type { Cliente, Status } from './lib'
import type { AcaoComando } from './BarraComando'

/* Os 3 layouts aprovados pelo dono para a tela Clientes (01/12):
   Comando inteligente, Bento Neon e Órbita. Cada pessoa escolhe o seu; fica guardado no aparelho. */
export type LayoutAdm = 'comando' | 'bento' | 'orbita'
const CHAVE = 'adm-layout'
export const LAYOUTS: { id: LayoutAdm; t: string }[] = [{ id: 'comando', t: '✦ Comando' }, { id: 'bento', t: '▦ Bento' }, { id: 'orbita', t: '◎ Órbita' }]
export function lerLayout(): LayoutAdm { try { const v = localStorage.getItem(CHAVE); return v === 'bento' || v === 'orbita' ? v : 'comando' } catch { return 'comando' } }

export function useLayoutAdm() {
  const [l, setL] = useState<LayoutAdm>(lerLayout)
  const trocar = (n: LayoutAdm) => { setL(n); try { localStorage.setItem(CHAVE, n) } catch { /* */ } }
  return [l, trocar] as const
}

export function SeletorLayout({ atual, trocar }: { atual: LayoutAdm; trocar: (l: LayoutAdm) => void }) {
  return (
    <div className="lay-sel" role="tablist" aria-label="Layout da tela">
      <span>Layout</span>
      {LAYOUTS.map((l) => <button key={l.id} role="tab" aria-selected={atual === l.id} className={atual === l.id ? 'on' : ''} onClick={() => trocar(l.id)}>{l.t}</button>)}
    </div>
  )
}

const COR: Record<Status, string> = { ativo: '#4fe3a1', implantando: '#F2C25B', suspenso: '#ff7b7b' }
const NOME: Record<Status, string> = { ativo: 'ativo', implantando: 'implantando', suspenso: 'suspenso' }
const sigla = (n: string) => n.replace(/^(secretaria|gabinete)\s+(de\s+|do\s+|da\s+|municipal\s+)?/i, '').split(/\s+/).filter((p) => p.length > 2).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || n.slice(0, 2).toUpperCase()
const modulos = (c: Cliente) => [c.modulos?.nosso_time && 'Nosso Time', (c.modulos?.inspecao || c.modulos?.chamados) && 'Time em Campo'].filter(Boolean).join(' + ') || 'sem módulo'
const contar = (cl: Cliente[]) => ({ ativo: cl.filter((c) => c.status === 'ativo').length, implantando: cl.filter((c) => c.status === 'implantando').length, suspenso: cl.filter((c) => c.status === 'suspenso').length })

/* ▦ Bento Neon: grade de blocos coloridos com números grandes */
export function Bento({ clientes, abrir, acao }: { clientes: Cliente[]; abrir: (id: string) => void; acao: (a: AcaoComando) => void }) {
  const n = contar(clientes)
  return (
    <div className="bento">
      <section className="bt bt-grande bt-azul">
        <small>Clientes no ecossistema</small>
        <b className="bt-num">{clientes.length}</b>
        <p><span style={{ color: COR.ativo }}>{n.ativo} ativos</span> · <span style={{ color: COR.implantando }}>{n.implantando} implantando</span> · <span style={{ color: COR.suspenso }}>{n.suspenso} suspensos</span></p>
        <button className="bt-acao" onClick={() => acao('novo')}>＋ Novo cliente</button>
      </section>
      <button className="bt bt-verde" onClick={() => acao('aovivo')}><small>Ao vivo</small><b>●</b><p>Quem está usando agora →</p></button>
      <button className="bt bt-roxo" onClick={() => acao('convidar')}><small>Convites</small><b>✉</b><p>Convidar e ver convites →</p></button>
      <section className="bt bt-largo">
        <div className="bt-cab"><small>Clientes</small></div>
        <div className="bt-lista">
          {clientes.slice(0, 8).map((c) => (
            <button key={c.id} onClick={() => abrir(c.id)}><i style={{ background: COR[c.status] }}>{sigla(c.nome)}</i><span><b>{c.nome}</b><small>{NOME[c.status]} · {modulos(c)}</small></span></button>
          ))}
        </div>
      </section>
      <button className="bt bt-ciano" onClick={() => acao('modelos')}><small>Modelos</small><b>▦</b><p>Modelos de cliente →</p></button>
      <button className="bt bt-ouro" onClick={() => acao('relatorios')}><small>Relatórios</small><b>⇩</b><p>Baixar tudo de um cliente →</p></button>
      <button className="bt bt-rosa" onClick={() => acao('registro')}><small>Linha do tempo</small><b>🕘</b><p>Registro de mudanças →</p></button>
    </div>
  )
}

/* ◎ Órbita: os clientes giram em volta do núcleo Nosso Time; tocar mostra a saúde e as ações */
export function Orbita({ clientes, abrir, acao }: { clientes: Cliente[]; abrir: (id: string) => void; acao: (a: AcaoComando) => void }) {
  const [sel, setSel] = useState<string>(clientes[0]?.id ?? '')
  const c = clientes.find((x) => x.id === sel) ?? clientes[0]
  const n = contar(clientes)
  const vis = clientes.slice(0, 14)
  return (
    <div className="orb">
      <div className="orb-kpis">
        <span><b style={{ color: COR.ativo }}>{n.ativo}</b> ativos</span>
        <span><b style={{ color: COR.implantando }}>{n.implantando}</b> implantando</span>
        <span><b style={{ color: COR.suspenso }}>{n.suspenso}</b> suspensos</span>
        <button className="bt-acao" onClick={() => acao('novo')}>＋ Novo cliente</button>
      </div>
      <div className="orb-corpo">
        <div className="orb-ceu" aria-label="Clientes em órbita">
          <div className="orb-anel a1" /><div className="orb-anel a2" />
          <div className="orb-nucleo"><b>Nosso Time</b><small>núcleo</small></div>
          {vis.map((x, i) => {
            const ang = (i / vis.length) * 2 * Math.PI - Math.PI / 2
            const r = x.status === 'ativo' ? 34 : 45
            return (
              <button key={x.id} className={'orb-pl' + (x.id === c?.id ? ' on' : '')} aria-pressed={x.id === c?.id}
                style={{ left: `${50 + r * Math.cos(ang)}%`, top: `${50 + r * Math.sin(ang)}%`, '--cor': COR[x.status] } as React.CSSProperties}
                onClick={() => setSel(x.id)}>
                <i>{sigla(x.nome)}</i><span>{x.nome}</span>
              </button>
            )
          })}
        </div>
        {c && (
          <aside className="orb-det">
            <small className="orb-st" style={{ color: COR[c.status] }}>● {NOME[c.status]}</small>
            <h3>{c.nome}</h3>
            <p>{modulos(c)}{c.prefeitura ? ' · ' + c.prefeitura : ''}</p>
            <div className="orb-acoes">
              <button onClick={() => acao('convidar')}>✉︎ Convidar pessoa</button>
              <button onClick={() => acao('relatorios')}>⇩ Baixar relatório</button>
              <button onClick={() => acao('registro')}>🕘 Registro</button>
            </div>
            <button className="bt-acao orb-abrir" onClick={() => abrir(c.id)}>Abrir cliente completo →</button>
          </aside>
        )}
      </div>
      <p className="orb-leg"><span style={{ color: COR.ativo }}>● ativo</span> <span style={{ color: COR.implantando }}>● implantando</span> <span style={{ color: COR.suspenso }}>● suspenso</span> · ativos ficam mais perto do núcleo</p>
    </div>
  )
}
