import { useEffect, useState } from 'react'
import { get, ref } from 'firebase/database'
import { useResumos } from './TelaGrande'
import { db, instituicaoDe, type Cliente } from './lib'
import './inicio4.css'

/*
 * B3-19 (dono 07/12, Modelo A "4 cartões limpos"): o início do Time ADM numa tela só, fácil de ler.
 * 4 cartões grandes (Clientes, Pessoas e convites, Ao vivo, IA e gastos), a lista "Precisa de você" e os atalhos.
 * Substitui os três jeitos antigos de ver o início (Comando, Bento e Órbita).
 */
export type Atalho = 'novo' | 'clientes' | 'pessoas' | 'aovivo' | 'ia' | 'relatorios' | 'registro'
const mesAtual = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Maceio' }).slice(0, 7)
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const IC: Record<string, string> = {
  clientes: 'M4 21V5.5A1.5 1.5 0 0 1 5.5 4h7A1.5 1.5 0 0 1 14 5.5V21M14 9h4.5A1.5 1.5 0 0 1 20 10.5V21M3 21h18M7.5 8h3M7.5 12h3M7.5 16h3',
  pessoas: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.5a3.3 3.3 0 0 1 0 6.4M18.5 14.6c1.7.8 2.8 2.6 3 5.4',
  aovivo: 'M3 12h4l2.5-6 4 12 2.5-6H21',
  ia: 'M8 8h8v8H8zM10 3v3M14 3v3M10 18v3M14 18v3M3 10h3M3 14h3M18 10h3M18 14h3',
}
const Ic = ({ k }: { k: string }) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={IC[k]} /></svg>
type Gasto = { reais: number; limite: number; orgs: Record<string, number> }

export function Inicio4({ clientes, abrir, ir, dono }: { clientes: Cliente[]; abrir: (id: string, modo?: string) => void; ir: (a: Atalho) => void; dono: boolean }) {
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
  type Linha = { k: string; t: string; acao: string; cor: '' | 'am' | 'vm'; fazer: () => void }
  const linhas: Linha[] = []
  for (const [i, g] of Object.entries(gastos)) {
    if (g.limite > 0 && g.reais / g.limite >= 0.8) {
      const c = clientes.find((x) => instituicaoDe(x) === i)
      if (c) linhas.push({ k: 'ia' + i, t: `${c.prefeitura || c.nome} · IA em ${Math.round((g.reais / g.limite) * 100)}% do limite`, acao: 'ver limite', cor: 'vm', fazer: () => abrir(c.id, 'editar') })
    }
  }
  for (const c of clientes) {
    const x = r[c.id]
    if (x && x.urgentes > 0) linhas.push({ k: 'u' + c.id, t: `${c.nome} · ${x.urgentes} ${x.urgentes === 1 ? 'chamado urgente' : 'chamados urgentes'}`, acao: 'abrir', cor: 'vm', fazer: () => abrir(c.id) })
  }
  for (const c of clientes) {
    const x = r[c.id]
    if (c.status === 'implantando') linhas.push({ k: 'i' + c.id, t: `${c.nome} · implantando${x && x.pessoas === 0 ? ', ninguém entrou ainda' : ''}`, acao: x && x.pessoas === 0 ? 'convidar' : 'abrir', cor: 'am', fazer: () => abrir(c.id, x && x.pessoas === 0 ? 'convite' : undefined) })
    else if (c.status === 'ativo' && x && x.pessoas === 0) linhas.push({ k: 'p' + c.id, t: `${c.nome} · ativo sem ninguém dentro`, acao: 'convidar', cor: 'am', fazer: () => abrir(c.id, 'convite') })
    if (x && x.atrasados >= 5) linhas.push({ k: 'a' + c.id, t: `${c.nome} · ${x.atrasados} comandos atrasados`, acao: 'abrir', cor: '', fazer: () => abrir(c.id) })
  }
  for (const c of clientes.filter((x) => x.status === 'suspenso')) linhas.push({ k: 's' + c.id, t: `${c.nome} · suspenso`, acao: 'ver', cor: '', fazer: () => abrir(c.id, 'modulos') })

  const n = (v: number) => (carregando && v === 0 ? '…' : v.toLocaleString('pt-BR'))
  return (
    <div className="i4">
      <div className="i4-cartoes">
        <button className="i4-c" onClick={() => ir('clientes')}><span className="i4-ic i4-clientes"><Ic k="clientes" /></span><h3>Clientes</h3><b>{clientes.length}</b>
          <small>{insts.size - governos > 0 ? `${insts.size - governos} ${insts.size - governos === 1 ? 'prefeitura' : 'prefeituras'} · ` : ''}{governos ? `${governos} ${governos === 1 ? 'governo' : 'governos'} · ` : ''}{ativos} ativos{implantando ? ` · ${implantando} implantando` : ''}</small></button>
        <button className="i4-c" onClick={() => ir('pessoas')}><span className="i4-ic i4-pessoas"><Ic k="pessoas" /></span><h3>Pessoas e convites</h3><b>{n(soma('pessoas'))}</b><small>{n(soma('online'))} online agora</small></button>
        <button className="i4-c" onClick={() => ir('aovivo')}><span className="i4-ic i4-aovivo"><Ic k="aovivo" /></span><h3>Ao vivo</h3><b>{n(soma('chamados'))}</b><small>chamados abertos · {n(soma('urgentes'))} urgentes · {n(soma('inspMes'))} inspeções no mês</small></button>
        <button className="i4-c" onClick={() => ir(dono ? 'ia' : 'relatorios')}><span className="i4-ic i4-ia"><Ic k="ia" /></span><h3>IA e gastos</h3><b>{reais(totalIa)}</b><small>no mês{maior ? ` · maior: ${maior}` : ''}</small></button>
      </div>
      <div className="i4-baixo">
        <section className="i4-caixa">
          <h4>Precisa de você{linhas.length ? <i>{linhas.length}</i> : null}</h4>
          {carregando && !linhas.length && <p className="dica">Conferindo os clientes…</p>}
          {!carregando && !linhas.length && <p className="dica">Nada pendente agora.</p>}
          {linhas.slice(0, 8).map((l) => <button key={l.k} className="i4-l" onClick={l.fazer}><span>{l.t}</span><em className={l.cor}>{l.acao}</em></button>)}
          {linhas.length > 8 && <p className="dica">E mais {linhas.length - 8}. Veja em Clientes.</p>}
        </section>
        <section className="i4-caixa">
          <h4>Atalhos</h4>
          <div className="i4-atalhos">
            <button onClick={() => ir('novo')}>Novo cliente</button>
            <button onClick={() => ir('pessoas')}>Convidar pessoa</button>
            <button onClick={() => ir('relatorios')}>Relatórios</button>
            <button onClick={() => ir('registro')}>Registro e lixeira</button>
          </div>
          <p className="dica">Ler documento, Setores, Formulários e Fábrica ficam dentro de cada cliente.</p>
        </section>
      </div>
    </div>
  )
}
