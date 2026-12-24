import { useEffect, useState } from 'react'
import type { Aparencia } from './Aparencia'
import { Ic as Icone } from './icones'
import { get, onValue, ref } from 'firebase/database'
import { useResumos } from './TelaGrande'
import { db, instituicaoDe, type Cliente } from './lib'
import './inicio4.css'
import type { Layout } from './layout'
import { CenaInicio } from './cine/CenaInicio'
import type { Caso, ClienteCena, Numero } from './cine/pecas'

/*
 * Início do Time ADM nas três aparências (dono, 13/12). Os dados e as ações são os mesmos de antes (B3-19):
 * os 4 números (Clientes, Pessoas, Chamados, IA no mês), "Precisa de você" e os atalhos.
 *  Aurora: saudação, "Precisa de você" num cartão de vidro e os números em cartões.
 *  Cockpit: números densos em primeiro plano e a fila de atenção com etiquetas.
 *  Marca: faixa azul com "N coisas precisam de você hoje"; no celular, uma de cada vez.
 */
export type Atalho = 'novo' | 'clientes' | 'pessoas' | 'aovivo' | 'ia' | 'relatorios' | 'registro'
const mesAtual = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Maceio' }).slice(0, 7)
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
type Gasto = { reais: number; limite: number; orgs: Record<string, number> }

export function Inicio4({ clientes: todos, abrir, ir, dono, nome = '', ap = 'marca', layout = 'hoje' }: { clientes: Cliente[]; abrir: (id: string, modo?: string) => void; ir: (a: Atalho) => void; dono: boolean; nome?: string; ap?: Aparencia; layout?: Layout }) {
  // sugestão 46: a demonstração para vendas não entra nos números nem em "Precisa de você"
  const clientes = todos.filter((c) => !c.demo)
  const [vez, setVez] = useState(0)
  const { r } = useResumos(clientes)
  const [gastos, setGastos] = useState<Record<string, Gasto>>({})
  useEffect(() => {
    let vivo = true
    const insts = [...new Set(clientes.map(instituicaoDe))]
    void Promise.all(insts.map(async (i) => {
      const [m, l] = await Promise.all([get(ref(db, `instituicoes_extensoes/${i}/consumo_ia/meses/${mesAtual()}`)), get(ref(db, `instituicoes_extensoes/${i}/consumo_ia/limite_reais`))])
      const v = (m.val() ?? {}) as { reais?: number; orgs?: Record<string, { reais?: number }> }
      return [i, { reais: v.reais ?? 0, limite: typeof l.val() === 'number' ? l.val() as number : 50, orgs: Object.fromEntries(Object.entries(v.orgs ?? {}).map(([k, x]) => [k, x.reais ?? 0])) }] as const
    })).then((l) => { if (vivo) setGastos(Object.fromEntries(l)) }).catch(() => undefined)
    return () => { vivo = false }
  }, [clientes.map((c) => c.id).join(',')])

  // servidor das chamadas (Cloudflare): avisa aqui quando passa de 80% do teto do mês
  const [usoCh, setUsoCh] = useState<{ b: number; teto: number } | null>(null)
  useEffect(() => {
    if (!dono) return
    let b = 0, teto = 1000
    const f1 = onValue(ref(db, `chamadas_uso_total/${mesAtual()}/b`), (x) => { b = Number(x.val()) || 0; setUsoCh({ b, teto }) }, () => undefined)
    const f2 = onValue(ref(db, 'chamadas_config/limite_gb'), (x) => { teto = typeof x.val() === 'number' ? (x.val() as number) : 1000; setUsoCh({ b, teto }) }, () => undefined)
    return () => { f1(); f2() }
  }, [dono])
  const soma = (k: 'pessoas' | 'online' | 'chamados' | 'urgentes' | 'inspMes' | 'atrasados') => Object.values(r).reduce((t, x) => t + (x?.[k] ?? 0), 0)
  const carregando = clientes.some((c) => !(c.id in r))
  const grupo = (c: Cliente) => (c.prefeitura || c.nome).trim().toLowerCase()
  const insts = new Set(clientes.filter((c) => c.modelo !== 'secretaria').map(grupo))
  const governos = new Set(clientes.filter((c) => c.modelo === 'governo').map(grupo)).size
  const ativos = clientes.filter((c) => c.status === 'ativo').length
  const implantando = clientes.filter((c) => c.status === 'implantando').length
  const totalIa = Object.values(gastos).reduce((t, g) => t + g.reais, 0)
  const porOrg = Object.values(gastos).flatMap((g) => Object.entries(g.orgs)).sort((a, b) => b[1] - a[1])
  const maior = porOrg[0] && porOrg[0][1] > 0 ? clientes.find((c) => c.id === porOrg[0][0])?.nome : ''

  // "Precisa de você": o que pede ação agora, do mais grave ao mais leve
  type Linha = { k: string; quem: string; det: string; acao: string; cor: '' | 'am' | 'vm'; v: string; rot: string; manchete: string; fazer: () => void }
  const linhas: Linha[] = []
  for (const [i, g] of Object.entries(gastos)) {
    if (g.limite > 0 && g.reais / g.limite >= 0.8) {
      const c = clientes.find((x) => instituicaoDe(x) === i)
      if (c) linhas.push({ k: 'ia' + i, quem: c.prefeitura || c.nome, det: `IA em ${Math.round((g.reais / g.limite) * 100)}% do limite do mês`, acao: 'Ver limite', v: `${Math.round((g.reais / g.limite) * 100)}%`, rot: 'do limite de IA do mês', manchete: `${c.prefeitura || c.nome} já usou ${Math.round((g.reais / g.limite) * 100)}% do limite de IA`, cor: 'vm', fazer: () => abrir(c.id, 'editar') })
    }
  }
  if (usoCh && usoCh.teto > 0 && usoCh.b / 1e9 / usoCh.teto >= 0.8) {
    const pct = Math.round((usoCh.b / 1e9 / usoCh.teto) * 100)
    linhas.push({ k: 'chamadas', quem: 'Chamadas de voz e vídeo', det: pct >= 100 ? 'Servidor da Cloudflare no teto do mês: só ligação direta' : `Servidor da Cloudflare em ${pct}% do teto do mês`, acao: 'Ver gasto', v: `${pct}%`, rot: 'do teto do servidor no mês', manchete: `As chamadas já usaram ${pct}% do teto do mês`, cor: pct >= 100 ? 'vm' : 'am', fazer: () => ir('ia') })
  }
  for (const c of clientes) {
    const x = r[c.id]
    if (x && x.urgentes > 0) linhas.push({ k: 'u' + c.id, quem: c.nome, det: `${x.urgentes} ${x.urgentes === 1 ? 'chamado urgente' : 'chamados urgentes'}`, acao: 'Abrir', v: String(x.urgentes), rot: x.urgentes === 1 ? 'chamado urgente' : 'chamados urgentes', manchete: `${x.urgentes} ${x.urgentes === 1 ? 'chamado urgente' : 'chamados urgentes'} em ${c.nome}`, cor: 'vm', fazer: () => abrir(c.id) })
  }
  for (const c of clientes) {
    const x = r[c.id]
    const gente = x ? x.pessoas.toLocaleString('pt-BR') : '…'
    if (c.status === 'implantando') linhas.push({ k: 'i' + c.id, quem: c.nome, det: `Implantando${x && x.pessoas === 0 ? ', ninguém entrou ainda' : ''}`, acao: x && x.pessoas === 0 ? 'Convidar' : 'Abrir', v: gente, rot: x?.pessoas === 1 ? 'pessoa, implantando' : 'pessoas, implantando', manchete: x && x.pessoas === 0 ? `${c.nome} ainda está sem ninguém` : `${c.nome} está em implantação`, cor: 'am', fazer: () => abrir(c.id, x && x.pessoas === 0 ? 'convite' : undefined) })
    else if (c.status === 'ativo' && x && x.pessoas === 0) linhas.push({ k: 'p' + c.id, quem: c.nome, det: 'Ativo sem ninguém dentro', acao: 'Convidar', v: '0', rot: 'pessoas, e já está ativo', manchete: `Ninguém entrou ainda em ${c.nome}`, cor: 'am', fazer: () => abrir(c.id, 'convite') })
    if (x && x.atrasados >= 5) linhas.push({ k: 'a' + c.id, quem: c.nome, det: `${x.atrasados} comandos atrasados`, acao: 'Abrir', v: String(x.atrasados), rot: 'comandos atrasados', manchete: `${x.atrasados} comandos atrasados em ${c.nome}`, cor: '', fazer: () => abrir(c.id) })
  }
  for (const c of clientes.filter((x) => x.status === 'suspenso')) linhas.push({ k: 's' + c.id, quem: c.nome, det: 'Suspenso', acao: 'Ver', v: (r[c.id]?.pessoas ?? 0).toLocaleString('pt-BR'), rot: r[c.id]?.pessoas === 1 ? 'pessoa, suspenso' : 'pessoas, suspenso', manchete: `${c.nome} está suspenso`, cor: '', fazer: () => abrir(c.id, 'modulos') })

  const n = (v: number) => (carregando && v === 0 ? '…' : v.toLocaleString('pt-BR'))
  const agora = new Date()
  const hora = Number(agora.toLocaleString('pt-BR', { timeZone: 'America/Maceio', hour: '2-digit', hour12: false }))
  const ola = (hora < 5 ? 'Boa noite' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite') + (nome ? `, ${nome}` : '')
  const dia = agora.toLocaleDateString('pt-BR', { timeZone: 'America/Maceio', weekday: 'long', day: 'numeric', month: 'long' })
  const ROTULO = { vm: 'Urgente', am: 'Atenção', '': 'Aviso' } as const
  const total = linhas.length
  const atual = Math.min(vez, Math.max(total - 1, 0))
  const urg = soma('urgentes')
  const nums: { k: Atalho; t: string; v: string; s: string; alerta?: boolean; ic: 'building' | 'users' | 'pulse' | 'chip' }[] = [
    { k: 'clientes', ic: 'building', t: 'Clientes', v: clientes.length.toLocaleString('pt-BR'), s: `${insts.size - governos > 0 ? `${insts.size - governos} ${insts.size - governos === 1 ? 'prefeitura' : 'prefeituras'} · ` : ''}${governos ? `${governos} ${governos === 1 ? 'governo' : 'governos'} · ` : ''}${ativos} ativos${implantando ? ` · ${implantando} implantando` : ''}` },
    { k: 'pessoas', ic: 'users', t: 'Pessoas', v: n(soma('pessoas')), s: `${n(soma('online'))} online agora` },
    { k: 'aovivo', ic: 'pulse', t: 'Chamados', v: n(soma('chamados')), s: `${n(urg)} ${urg === 1 ? 'urgente' : 'urgentes'} · ${n(soma('inspMes'))} inspeções no mês`, alerta: urg > 0 },
    { k: dono ? 'ia' : 'relatorios', ic: 'chip', t: 'IA no mês', v: reais(totalIa), s: maior ? `maior gasto: ${maior}` : 'gasto dos apps' },
  ]
  if (layout !== 'hoje') {
    const casos: Caso[] = linhas.map((l) => ({ ...l, tom: l.cor === 'vm' ? 'r' : l.cor === 'am' || l.k.startsWith('a') ? 'y' : 'a' }))
    const curtos = [`${ativos} ${ativos === 1 ? 'ativo' : 'ativos'}${implantando ? ` · ${implantando} implantando` : ''}`, nums[1].s, `${n(urg)} ${urg === 1 ? 'urgente' : 'urgentes'}`, 'gasto dos apps']
    const tons = ['a', 'g', 'r', 'v'] as const
    const numeros: Numero[] = nums.map((x, i) => ({ v: x.v, t: x.t, s: x.s, c: curtos[i], tom: i === 2 && !x.alerta ? 'c' : tons[i], fazer: () => ir(x.k) }))
    // cada cliente: quantas pessoas, quem está online e o que mais pesa nele agora
    const lista: ClienteCena[] = clientes.map((c): ClienteCena => {
      const x = r[c.id], g = gastos[instituicaoDe(c)], uso = g && g.limite > 0 ? Math.round((g.reais / g.limite) * 100) : 0
      const [tom, s]: [ClienteCena['tom'], string] = c.status === 'suspenso' ? ['r', 'Suspenso']
        : x === undefined ? ['a', 'Conferindo…'] : x === null ? ['y', 'Não deu para ler agora']
        : x.urgentes ? ['r', `${x.urgentes} ${x.urgentes === 1 ? 'chamado urgente' : 'chamados urgentes'}`]
        : uso >= 80 && (g.orgs[c.id] ?? 0) > 0 && g.orgs[c.id] === Math.max(...Object.values(g.orgs)) ? ['r', `IA em ${uso}% do limite`]
        : c.status === 'implantando' ? ['a', 'Implantando'] : x.pessoas === 0 ? ['y', 'Ninguém entrou']
        : x.atrasados ? ['y', `${x.atrasados} ${x.atrasados === 1 ? 'comando atrasado' : 'comandos atrasados'}`] : ['g', 'Tudo em dia']
      const vazio = Boolean(x && x.pessoas === 0)
      return { id: c.id, nome: c.nome, lido: Boolean(x), p: x?.pessoas ?? 0, o: x?.online ?? 0, h: x?.chamados ?? 0, tom, s, ia: reais(g?.orgs[c.id] ?? 0), acao: vazio ? 'Convidar' : 'Abrir', fazer: () => abrir(c.id, vazio ? 'convite' : undefined) }
    }).sort((a, b) => b.p - a.p || a.nome.localeCompare(b.nome, 'pt-BR'))
    return <CenaInicio layout={layout} casos={casos} numeros={numeros} clientes={lista} carregando={carregando} pessoas={n(soma('pessoas'))} online={n(soma('online'))} verClientes={() => ir('clientes')} convidar={() => ir('pessoas')} dia={dia} />
  }
  const titulo = ap === 'cockpit'
    ? <><p className="i4-cap">{dia}</p><h1 className="i4-h1">Visão geral</h1></>
    : ap === 'aurora'
      ? <><p className="i4-dia">{dia}</p><h1 className="i4-h1">{ola}</h1></>
      : <><p className="i4-dia">{ola}.</p><h1 className="i4-h1">{total ? <><em>{total} {total === 1 ? 'coisa' : 'coisas'}</em> {total === 1 ? 'precisa' : 'precisam'} de você hoje</> : carregando ? 'Conferindo os clientes…' : 'Nada precisa de você agora'}</h1></>
  const numeros = (
    <div className="i4-nums">
      {nums.map((x) => (
        <button key={x.t} type="button" className={'i4-n' + (x.alerta ? ' alerta' : '')} onClick={() => ir(x.k)}>
          <span className="i4-n-ic"><Icone n={x.ic} t={20} /></span>
          <span className="i4-n-t">{x.t}</span>
          <b className="i4-n-v">{x.v}</b>
          <small className="i4-n-s">{x.s}</small>
        </button>
      ))}
    </div>
  )
  const lista = (
    <section className={'i4-precisa' + (total > 1 ? ' varios' : '')} aria-label="Precisa de você">
      <div className="i4-precisa-cab">
        <h2>{ap === 'cockpit' ? 'Fila de atenção' : 'Precisa de você'}{total ? <i>{total}</i> : null}</h2>
        {total > 1 && <span className="i4-passo" aria-live="polite"><span className="i4-conta">{atual + 1} de {total}</span><span className="i4-pontos" aria-hidden="true">{linhas.slice(0, 6).map((l, k) => <i key={l.k} className={k === atual ? 'on' : ''} />)}</span></span>}
      </div>
      {carregando && !total && <p className="dica">Conferindo os clientes…</p>}
      {!carregando && !total && <p className="dica">Nada pendente agora.</p>}
      <div className="i4-itens">
        {linhas.slice(0, 8).map((l, k) => (
          <button key={l.k} type="button" className={'i4-p' + (k === atual ? ' on' : '')} onClick={l.fazer}>
            <span className={'i4-tag ' + (l.cor || 'av')}>{ROTULO[l.cor]}</span>
            <span className="i4-p-txt"><b>{l.quem}</b><span>{l.det}</span></span>
            <em className="i4-p-acao">{l.acao}<Icone n="arrow" t={16} l={2.2} /></em>
          </button>
        ))}
      </div>
      {total > 1 && <button type="button" className="i4-prox" onClick={() => setVez((atual + 1) % total)}>Próximo</button>}
      {total > 8 && <p className="dica i4-mais">E mais {total - 8}. Veja em Clientes.</p>}
    </section>
  )
  return (
    <div className={'i4 i4-' + ap}>
      <header className="i4-ola">
        <div className="i4-ola-txt">{titulo}</div>
        {ap === 'marca' && numeros}
        {ap === 'aurora' && <div className="i4-ola-acoes"><button type="button" onClick={() => ir('pessoas')}><Icone n="mailplus" t={18} />Convidar</button><button type="button" className="primario" onClick={() => ir('novo')}><Icone n="plus" t={18} l={2.2} />Novo cliente</button></div>}
      </header>
      {/* 13/12: na Marca os números ficam só no topo escuro (antes saíam duas vezes) */}
      {ap === 'marca' ? lista : <>{numeros}{lista}</>}
      <section className="i4-atalhos-caixa" aria-label="Atalhos">
        <div className="i4-atalhos">
          <button type="button" onClick={() => ir('novo')}><span className="i4-at-ic"><Icone n="building" t={20} /></span><span><b>Novo cliente</b><small>Prefeitura, governo ou avulso</small></span></button>
          <button type="button" onClick={() => ir('pessoas')}><span className="i4-at-ic"><Icone n="mailplus" t={20} /></span><span><b>Convidar pessoa</b><small>Link com secretarias e vistorias</small></span></button>
          <button type="button" onClick={() => ir('relatorios')}><span className="i4-at-ic"><Icone n="chart" t={20} /></span><span><b>Relatórios</b><small>Por cliente e por mês</small></span></button>
          <button type="button" onClick={() => ir('registro')}><span className="i4-at-ic"><Icone n="trash" t={20} /></span><span><b>Lixeira</b><small>Clientes apagados, para restaurar</small></span></button>
        </div>
        <p className="dica">Ler documento, Setores, Formulários e Fábrica ficam dentro de cada cliente.</p>
      </section>
    </div>
  )
}
