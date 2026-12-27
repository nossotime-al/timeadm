import { useEffect, useMemo, useState } from 'react'
import { get, onValue, ref, update } from 'firebase/database'
import { db, instituicaoDe, traduzirErro, type Cliente } from './lib'
import { cancelou, pedirSenha } from './PedirSenha'
import './custosTimi.css'

/*
 * Custos do Timi (dono 26/12: "Crie no Time ADM um monitoramento dos custos do Timi" e "a conexão do Nosso Time ao Muse da Meta").
 * O servidor (functions/ia.js do nossotime, somaTimi) soma cada pedido em
 * instituicoes_extensoes/{inst}/consumo_ia/meses/{AAAA-MM}/timi = { reais, chamadas, dias/d01.., pessoas/{uid}, orgs/{org} }.
 * Conexão: orgaos/{cliente}/config/ia_modelo/timi. Só 'meta' liga a IA da Meta; qualquer outro valor, ou nenhum, é desligada
 * (dono 27/12 0h54: "deixar ela configurada, mas desligada. Só volta com o meu comando"). Desligada, o Timi continua, pelo agente de regras.
 * Botão geral (dono 27/12 0h30): liga ou desliga em todos os clientes de uma vez.
 */
type Soma = { reais?: number; chamadas?: number }
export type GastoTimi = Soma & { /** igual à conta da Meta */ dolares?: number; dias?: Record<string, Soma>; pessoas?: Record<string, Soma & { org?: string }>; orgs?: Record<string, Soma> }
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const pedidos = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pedido' : 'pedidos'}`
export const mesDoTimi = (atras: number, agora = Date.now()) => {
  const [a, m] = new Date(agora).toLocaleDateString('sv-SE', { timeZone: 'America/Maceio' }).split('-').map(Number)
  return new Date(Date.UTC(a, m - 1 - atras, 1)).toISOString().slice(0, 7)
}
const nomeMes = (m: string) => new Date(m + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })

/** Junta o gasto de todas as instituições: total, um valor por dia do mês, por cliente e por pessoa. */
export function juntarTimi(l: GastoTimi[], mes: string) {
  const [a, m] = mes.split('-').map(Number), dias = Array.from({ length: new Date(Date.UTC(a, m, 0)).getUTCDate() }, () => ({ reais: 0, chamadas: 0 }))
  const orgs: Record<string, Required<Soma>> = {}, pessoas: Record<string, Required<Soma> & { org: string }> = {}, total = { reais: 0, chamadas: 0, dolares: 0 }
  for (const g of l) {
    total.reais += g.reais ?? 0; total.chamadas += g.chamadas ?? 0; total.dolares += g.dolares ?? 0
    for (const [d, x] of Object.entries(g.dias ?? {})) { const q = dias[Number(d.slice(1)) - 1]; if (q) { q.reais += x.reais ?? 0; q.chamadas += x.chamadas ?? 0 } }
    for (const [o, x] of Object.entries(g.orgs ?? {})) { const q = orgs[o] ??= { reais: 0, chamadas: 0 }; q.reais += x.reais ?? 0; q.chamadas += x.chamadas ?? 0 }
    for (const [u, x] of Object.entries(g.pessoas ?? {})) { const q = pessoas[u] ??= { reais: 0, chamadas: 0, org: x.org ?? '' }; q.reais += x.reais ?? 0; q.chamadas += x.chamadas ?? 0 }
  }
  return { total, dias, orgs, pessoas: Object.entries(pessoas).map(([uid, x]) => ({ uid, ...x })).sort((x, y) => y.reais - x.reais) }
}

export function CustosTimi({ clientes }: { clientes: Cliente[] }) {
  const [atras, setAtras] = useState(0), mes = mesDoTimi(atras)
  const [gastos, setGastos] = useState<Record<string, GastoTimi>>({}), [nomes, setNomes] = useState<Record<string, string>>({})
  const [conexao, setConexao] = useState<Record<string, string>>({}), [ver, setVer] = useState<'clientes' | 'pessoas'>('clientes'), [todos, setTodos] = useState(false), [msg, setMsg] = useState('')
  const comNt = clientes.filter((c) => c.modulos.nosso_time), insts = [...new Set(comNt.map(instituicaoDe))].join(), ids = comNt.map((c) => c.id).join()
  useEffect(() => {
    setGastos({})
    const l = insts.split(',').filter(Boolean).map((i) => onValue(ref(db, `instituicoes_extensoes/${i}/consumo_ia/meses/${mes}/timi`), (s) => setGastos((g) => ({ ...g, [i]: (s.val() ?? {}) as GastoTimi })), (e) => setMsg(traduzirErro(e))))
    return () => l.forEach((parar) => parar())
  }, [insts, mes])
  useEffect(() => {
    const l = ids.split(',').filter(Boolean).map((c) => onValue(ref(db, `orgaos/${c}/config/ia_modelo/timi`), (s) => setConexao((x) => ({ ...x, [c]: String(s.val() ?? '') })), () => undefined))
    return () => l.forEach((parar) => parar())
  }, [ids])
  const j = useMemo(() => juntarTimi(Object.values(gastos), mes), [gastos, mes])
  const faltam = j.pessoas.slice(0, todos ? undefined : 5).filter((p) => p.org && !nomes[p.uid]).map((p) => p.uid + '|' + p.org).join()
  useEffect(() => {
    for (const x of faltam.split(',').filter(Boolean)) {
      const [uid, org] = x.split('|'), c = clientes.find((y) => y.id === org)
      if (c) void get(ref(db, `instituicoes/${instituicaoDe(c)}/orgaos/${org}/membros/${uid}/nome`)).then((s) => setNomes((n) => ({ ...n, [uid]: String(s.val() ?? 'Pessoa que saiu') })), () => undefined)
    }
  }, [faltam])
  const usam = comNt.filter((c) => conexao[c.id] === 'meta'), ligada = usam.length > 0
  const mudar = (l: Cliente[], liga: boolean, onde: string) => {
    setMsg('')
    void pedirSenha(`${liga ? 'Ligar' : 'Desligar'} a IA da Meta em ${onde}.`)
      .then(() => update(ref(db), Object.fromEntries(l.map((c) => [`orgaos/${c.id}/config/ia_modelo/timi`, liga ? 'meta' : 'desligada']))))
      .then(() => setMsg(`IA da Meta ${liga ? 'ligada' : 'desligada'} em ${onde}.`), (e) => { if (!cancelou(e)) setMsg('Não deu para salvar. Tente de novo.') })
  }
  const maior = Math.max(...j.dias.map((d) => d.reais), 0.0001), porCliente = [...comNt].sort((a, b) => (j.orgs[b.id]?.reais ?? 0) - (j.orgs[a.id]?.reais ?? 0))
  const lista = ver === 'clientes' ? porCliente.length : j.pessoas.length, corta = todos ? undefined : 5
  return (
    <section className="ct" aria-label="Custos do Timi">
      <div className={'ct-geral' + (ligada ? '' : ' desligado')}><span><h3>IA da Meta {ligada ? 'ligada' : 'desligada'}</h3><small>{!ligada ? 'O Timi continua funcionando' : usam.length === comNt.length ? 'Em todos os clientes' : `Em ${usam.length} de ${comNt.length} clientes`}</small></span>
        <button type="button" role="switch" className="ct-chave" aria-checked={ligada} aria-label="IA da Meta em todos os clientes" onClick={() => mudar(comNt, !ligada, 'todos os clientes')}><i /></button></div>
      <div className="ct-cab"><h3>Gastos do Timi</h3>
        <div className="ct-troca" role="group" aria-label="Mês">{[0, 1].map((k) => <button key={k} type="button" aria-pressed={atras === k} onClick={() => setAtras(k)}>{nomeMes(mesDoTimi(k))}</button>)}</div></div>
      <p className="ct-total"><b>{reais(j.total.reais)}</b><span>{pedidos(j.total.chamadas)}{j.total.chamadas > 0 && ` · ${reais(j.total.reais / j.total.chamadas)} cada`}</span></p>
      <p className="ct-meta"><span>Na conta da Meta</span><b>US$ {j.total.dolares.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></p>
      <div className="ct-dias" role="img" aria-label={`Gasto por dia em ${nomeMes(mes)}`}>{j.dias.map((d, k) => <i key={k} title={`Dia ${k + 1}: ${reais(d.reais)}, ${pedidos(d.chamadas)}`}><u style={{ height: `${d.reais ? Math.max(4, (d.reais / maior) * 100) : 0}%` }} /></i>)}</div>
      <p className="ct-eixo"><span>dia 1</span><span>dia {j.dias.length}</span></p>
      <div className="ct-troca" role="group" aria-label="Ver por"><button type="button" aria-pressed={ver === 'clientes'} onClick={() => { setVer('clientes'); setTodos(false) }}>Por cliente</button><button type="button" aria-pressed={ver === 'pessoas'} onClick={() => { setVer('pessoas'); setTodos(false) }}>Por pessoa</button></div>
      <ul className="ct-lista">
        {ver === 'clientes' ? porCliente.slice(0, corta).map((c) => <li key={c.id}><span><b>{c.nome}</b><small>{c.prefeitura && c.prefeitura !== c.nome && `${c.prefeitura} · `}{pedidos(j.orgs[c.id]?.chamadas ?? 0)}</small></span><strong>{reais(j.orgs[c.id]?.reais ?? 0)}</strong>
          <button type="button" role="switch" className="ct-chave" aria-checked={conexao[c.id] === 'meta'} aria-label={`IA da Meta em ${c.nome}`} onClick={() => mudar([c], conexao[c.id] !== 'meta', c.nome)}><i /></button></li>)
          : j.pessoas.slice(0, corta).map((p) => <li key={p.uid}><span><b>{nomes[p.uid] ?? '…'}</b><small>{clientes.find((c) => c.id === p.org)?.nome ?? 'Sem cliente'} · {pedidos(p.chamadas)}</small></span><strong>{reais(p.reais)}</strong></li>)}
        {ver === 'pessoas' && !j.pessoas.length && <li><span><small>Ninguém usou o Timi neste mês.</small></span></li>}
      </ul>
      {!todos && lista > 5 && <button type="button" className="ct-mais" onClick={() => setTodos(true)}>Ver todos ({lista})</button>}
      <p className="dica">{ver === 'clientes' ? 'A chave liga ou desliga a IA da Meta em cada cliente. ' : ''}Preço da Meta, no dólar do dia do Banco Central com o IOF de 3,5%. Conta desde 27/12. Testes e outros usos da mesma chave só aparecem na Meta.</p>
      {msg && <p className="dica" role="status">{msg}</p>}
    </section>
  )
}
