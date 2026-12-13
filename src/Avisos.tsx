import { useEffect, useState } from 'react'
import { cancelou, pedirSenha } from './PedirSenha'
import { get, push, ref, update } from 'firebase/database'
import { auth, db, instituicaoDe, traduzirErro, type Cliente } from './lib'
import { Ic } from './icones'

/*
 * Avisos fixados (pedido do dono, 30/11): o Time ADM também envia avisos.
 * O aviso vai para instituicoes/{inst}/orgaos/{org}/fixados/{id} (uma cópia por órgão, mesmo id) e fica na tela
 * de cada pessoa do Nosso Time ao abrir o app até ela fechar. Só o dono entra no Time ADM, então só ele envia daqui.
 */
type Fixado = { titulo: string; texto: string; urgente?: boolean; por: string; por_nome: string; por_cargo: string; org: string; para_nome: string; em: number; retirado_em?: number; lidos?: Record<string, number> }
type Linha = { id: string; a: Fixado; orgs: string[]; fecharam: number; total: number }
const caminho = (c: Cliente, org: string, ...p: string[]) => ['instituicoes', instituicaoDe(c), 'orgaos', org, 'fixados', ...p].join('/')
const quando = (ms: number) => new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export function AvisosCliente({ cli, clientes }: { cli: Cliente; clientes: Cliente[] }) {
  // órgãos do Nosso Time da mesma instituição (Gabinete + secretarias)
  const irmaos = clientes.filter((x) => x.modulos.nosso_time && x.status !== 'suspenso' && instituicaoDe(x) === instituicaoDe(cli))
  const [lista, setLista] = useState<Linha[] | null>(null)
  const [novo, setNovo] = useState(false)
  const [v, setV] = useState(0)
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')
  useEffect(() => {
    let vivo = true
    void (async () => {
      const mapa = new Map<string, Linha>()
      for (const o of irmaos) {
        const [fs, ms] = await Promise.all([get(ref(db, caminho(cli, o.id))).catch(() => null), get(ref(db, `instituicoes/${instituicaoDe(cli)}/orgaos/${o.id}/membros`)).catch(() => null)])
        const ativos = Object.values((ms?.val() ?? {}) as Record<string, { ativo?: boolean }>).filter((m) => m.ativo).length
        for (const [id, a] of Object.entries((fs?.val() ?? {}) as Record<string, Fixado>)) {
          const l = mapa.get(id) ?? { id, a, orgs: [], fecharam: 0, total: 0 }
          l.orgs.push(o.id); l.fecharam += Object.keys(a.lidos ?? {}).length; l.total += ativos
          mapa.set(id, l)
        }
      }
      if (vivo) setLista([...mapa.values()].filter((l) => l.orgs.includes(cli.id)).sort((x, y) => y.a.em - x.a.em))
    })()
    return () => { vivo = false }
  }, [cli.id, v]) // eslint-disable-line react-hooks/exhaustive-deps

  async function retirar(l: Linha) {
    if (!confirm(`Retirar o aviso "${l.a.titulo}"? Ele some da tela de todos.`)) return
    setErro('')
    try { const em = Date.now(); await update(ref(db), Object.fromEntries(l.orgs.map((o) => [caminho(cli, o, l.id, 'retirado_em'), em]))); setMsg('Aviso retirado.'); setV((n) => n + 1) } catch (e) { setErro(traduzirErro(e)) }
  }
  if (novo) return <NovoAviso cli={cli} irmaos={irmaos} voltar={(ok) => { setNovo(false); if (ok) { setMsg('Aviso enviado. Ele fica na tela de cada pessoa até ela fechar.'); setV((n) => n + 1) } }} />
  const noAr = lista?.filter((l) => !l.a.retirado_em) ?? []
  const fora = lista?.filter((l) => l.a.retirado_em) ?? []
  return (
    <div className="avisos-adm">
      {msg && <p className="ok">{msg}</p>}{erro && <p className="erro">{erro}</p>}
      <div className="ar-cab"><span className="ar-cab-ic" aria-hidden="true"><Ic n="bell" t={20} /></span><div className="ar-cab-txt"><p className="ar-cap">Nosso Time · ficam na tela até a pessoa fechar</p><h2>Avisos fixados</h2></div></div>
      <div className="ar-nums"><div className="ar-n"><small>No ar</small><b className="verde">{lista ? noAr.length : '…'}</b></div><div className="ar-n"><small>Retirados</small><b>{lista ? fora.length : '…'}</b></div><div className="ar-n"><small>Leitura</small><b>{lista && noAr.length ? Math.round(100 * noAr.reduce((t, l) => t + l.fecharam, 0) / Math.max(1, noAr.reduce((t, l) => t + l.total, 0))) + '%' : '—'}</b><em>fecharam</em></div></div>
      <button className="primario largo ar-novo" onClick={() => setNovo(true)}><Ic n="plus" t={18} l={2.2} />Novo aviso para {cli.nome}</button>
      <p className="dica">O aviso fica na tela de cada pessoa do Nosso Time ao abrir o app, até ela fechar. Quem tem alertas ligados recebe também no celular.</p>
      {lista === null ? <p className="dica">Carregando…</p> : <>
        <h3 className="ar-sub">No ar · {noAr.length}</h3>
        {!noAr.length && <p className="dica">Nenhum aviso no ar neste cliente.</p>}
        {noAr.map((l) => (
          <div key={l.id} className="aviso-linha ar-li">
            <span className={'li-ic ' + (l.a.urgente ? 'ru' : 'ci')} aria-hidden="true"><Ic n="bell" t={18} /></span>
            <div className="li-txt"><b>{l.a.titulo}{l.a.urgente && <em className="tag ru">Urgente</em>}</b><small>{l.a.por_cargo} · {l.a.por_nome} · {quando(l.a.em)} · {l.a.para_nome}</small>
              <small>Fechado por {l.fecharam} de {l.total} {l.total === 1 ? 'pessoa' : 'pessoas'}</small>
              <span className="ar-barra" role="progressbar" aria-valuenow={l.total ? Math.round(100 * l.fecharam / l.total) : 0} aria-valuemin={0} aria-valuemax={100} aria-label="Quantos fecharam"><span className="ar-trilho"><i style={{ width: (l.total ? Math.round(100 * l.fecharam / l.total) : 0) + '%' }} /></span><b>{l.total ? Math.round(100 * l.fecharam / l.total) : 0}%</b></span></div>
            <button className="quieto" onClick={() => void retirar(l)}>Retirar</button>
          </div>
        ))}
        {fora.length > 0 && <h3 className="ar-sub">Retirados · {fora.length}</h3>}
        {fora.slice(0, 20).map((l) => <div key={l.id} className="aviso-linha apagado ar-li fim"><span className="li-ic ci" aria-hidden="true"><Ic n="check" t={18} /></span><div className="li-txt"><b>{l.a.titulo}</b><small>Retirado em {quando(l.a.retirado_em!)} · fechado por {l.fecharam} de {l.total}</small></div></div>)}
      </>}
    </div>
  )
}

function NovoAviso({ cli, irmaos, voltar }: { cli: Cliente; irmaos: Cliente[]; voltar: (ok: boolean) => void }) {
  const [titulo, setTitulo] = useState('')
  const [texto, setTexto] = useState('')
  const [urgente, setUrgente] = useState(false)
  const [todos, setTodos] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const outros = irmaos.filter((x) => x.id !== cli.id)
  async function enviar() {
    setErro('')
    if (!titulo.trim()) { setErro('Escreva o título do aviso.'); return }
    const u = auth.currentUser
    if (!u) { setErro('Entre de novo.'); return }
    try { await pedirSenha(`Mandar o aviso "${titulo.trim()}" para ${todos ? 'todos os órgãos' : cli.nome}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    try {
      const orgs = todos ? irmaos.map((x) => x.id) : [cli.id]
      const id = push(ref(db, caminho(cli, cli.id))).key!
      const aviso = { titulo: titulo.trim(), texto: texto.trim(), ...(urgente ? { urgente: true } : {}), por: u.uid, por_nome: 'Equipe Nosso Time', por_cargo: 'Nosso Time', org: cli.id, para_nome: todos ? 'Todos os órgãos' : cli.nome, em: Date.now() }
      await update(ref(db), Object.fromEntries(orgs.map((o) => [caminho(cli, o, id), aviso])))
      voltar(true)
    } catch (e) { setErro(traduzirErro(e)) } finally { setOcupado(false) }
  }
  return (
    <form className="avisos-adm" onSubmit={(e) => { e.preventDefault(); void enviar() }}>
      <div className="ar-volta"><button type="button" className="ar-voltar" aria-label="Voltar para os avisos" onClick={() => voltar(false)}><Ic n="back" t={20} /></button><span>{cli.nome}</span></div>
      <div className="ar-cab"><span className="ar-cab-ic" aria-hidden="true"><Ic n="bell" t={20} /></span><div className="ar-cab-txt"><p className="ar-cap">Pede a sua senha de 6 dígitos para enviar</p><h2>Novo aviso</h2></div></div>
      {erro && <p className="erro">{erro}</p>}
      <label>Título<input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={140} required /></label>
      <label>Mensagem<textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={4000} rows={4} /></label>
      {outros.length > 0 && <label className="marcar interruptor"><input type="checkbox" role="switch" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Mandar para todos os órgãos de {cli.prefeitura || 'mesma instituição'} ({irmaos.length})</label>}
      <label className="marcar interruptor"><input type="checkbox" role="switch" checked={urgente} onChange={(e) => setUrgente(e.target.checked)} /> Urgente</label>
      <button className="primario largo" disabled={ocupado}>{ocupado ? 'Enviando…' : <><Ic n="bell" t={18} /> Enviar aviso</>}</button>
    </form>
  )
}
