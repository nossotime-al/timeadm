import { Ic } from './icones'
import { useEffect, useState } from 'react'
import { get, ref, update } from 'firebase/database'
import { db, instituicaoDe, traduzirErro, type Cliente } from './lib'
import { cancelou, pedirSenha } from './PedirSenha'
import { CustosTimi } from './CustosTimi'
import { GastoChamadas, ResumoChamadas } from './GastoChamadas'

/*
 * Painel "IA dos apps" (dono 07/12, Modelo A: tabela de todos os clientes).
 * Em cada cliente e em cada parte, Gemini ou Claude. Grava orgaos/{cliente}/config/ia_modelo/{parte} (sem valor = Gemini).
 * O servidor (functions/ia.js do nossotime) lê essa escolha. O áudio vira texto sempre pelo Gemini.
 * O limite de gasto é da prefeitura/governo (Editar dados > Limite de IA) e soma as duas IAs. Salvar pede a senha.
 */
type Ia = 'gemini' | 'claude'
type Parte = 'vistoria' | 'analise' | 'reuniao' | 'auditoria'
const PARTES: { id: Parte; nome: string; precisa: 'inspecao' | 'nosso_time' }[] = [
  { id: 'vistoria', nome: 'Notas da vistoria', precisa: 'inspecao' },
  { id: 'analise', nome: 'Análise dos dados', precisa: 'nosso_time' },
  { id: 'reuniao', nome: 'Reunião com técnicos', precisa: 'nosso_time' },
  { id: 'auditoria', nome: 'Diligência', precisa: 'nosso_time' },
]
const mesAtual = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Maceio' }).slice(0, 7)
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
type MesInst = { reais?: number; orgs?: Record<string, { reais?: number; gemini?: number; claude?: number }>; por_ia?: Record<Ia, { reais?: number; chamadas?: number }> }
type Assist = { chamadas?: number; entrada?: number; saida?: number; cache_lido?: number; cache_gravado?: number }
const DOLAR = 6

export function IaDosApps({ clientes }: { clientes: Cliente[] }) {
  const [atual, setAtual] = useState<Record<string, Partial<Record<Parte, Ia>>>>({})
  const [mud, setMud] = useState<Record<string, Partial<Record<Parte, Ia>>>>({})
  const [gastos, setGastos] = useState<Record<string, { mes: MesInst | null; limite: number }>>({})
  const [assist, setAssist] = useState<Assist | null>(null)
  const [erro, setErro] = useState(''); const [ok, setOk] = useState(''); const [ocupado, setOcupado] = useState(false)

  async function carregar() {
    const a: typeof atual = {}
    await Promise.all(clientes.map(async (c) => { a[c.id] = ((await get(ref(db, `orgaos/${c.id}/config/ia_modelo`))).val() ?? {}) as Partial<Record<Parte, Ia>> }))
    setAtual(a)
    const insts = [...new Set(clientes.map(instituicaoDe))]
    const g: typeof gastos = {}
    await Promise.all(insts.map(async (i) => {
      const [m, l] = await Promise.all([get(ref(db, `instituicoes_extensoes/${i}/consumo_ia/meses/${mesAtual()}`)), get(ref(db, `instituicoes_extensoes/${i}/consumo_ia/limite_reais`))])
      g[i] = { mes: m.val() as MesInst | null, limite: typeof l.val() === 'number' ? l.val() as number : 50 }
    }))
    setGastos(g)
    setAssist(((await get(ref(db, `timeadm/consumo_claude/${mesAtual()}`)).catch(() => null))?.val() ?? null) as Assist | null)
  }
  useEffect(() => { void carregar().catch((x) => setErro(traduzirErro(x))) }, [clientes.length])

  const valor = (c: string, p: Parte): Ia => mud[c]?.[p] ?? atual[c]?.[p] ?? 'gemini'
  const trocar = (c: string, p: Parte, v: Ia) => setMud((m) => {
    const n = { ...m, [c]: { ...(m[c] ?? {}) } }
    if (v === (atual[c]?.[p] ?? 'gemini')) delete n[c][p]; else n[c][p] = v
    if (!Object.keys(n[c]).length) delete n[c]
    return n
  })
  const qtd = Object.values(mud).reduce((n, x) => n + Object.keys(x).length, 0)

  async function salvar() {
    setErro(''); setOk('')
    const nomes = Object.keys(mud).map((id) => clientes.find((c) => c.id === id)?.nome ?? id)
    try { await pedirSenha(`Trocar a IA em ${qtd} parte(s) de: ${nomes.join(', ')}. Os outros clientes não mudam.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    try {
      const u: Record<string, Ia> = {}
      for (const [c, ps] of Object.entries(mud)) for (const [p, v] of Object.entries(ps)) u[`orgaos/${c}/config/ia_modelo/${p}`] = v as Ia
      await update(ref(db), u)
      setMud({}); setOk('Escolha salva. Vale a partir do próximo uso.')
      await carregar()
    } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
  }

  const totalIa = (ia: Ia) => Object.values(gastos).reduce((n, g) => n + (g.mes?.por_ia?.[ia]?.reais ?? 0), 0)
  const assistReais = assist ? (((assist.entrada ?? 0) * 4 + (assist.cache_gravado ?? 0) * 5 + (assist.cache_lido ?? 0) * 0.2 + (assist.saida ?? 0) * 20) / 1e6) * DOLAR : 0

  return (
    <section className="ia-apps">
      <div className="ar-cab"><span className="ar-cab-ic" aria-hidden="true"><Ic n="chip" t={20} /></span><div className="ar-cab-txt"><p className="ar-cap">Só você vê esta tela</p><h2>IA e gastos</h2></div></div>
      <CustosTimi clientes={clientes} />
      <p className="dica">Escolha, cliente por cliente, qual IA cada parte usa. O Claude custa mais que o Gemini. O áudio vira texto sempre pelo Gemini. O limite de gasto de cada prefeitura soma as duas IAs.</p>
      <div className="ia-resumo">
        <span><small>Gemini no mês</small><b>{reais(totalIa('gemini'))}</b></span>
        <span><small>Claude no mês (apps)</small><b>{reais(totalIa('claude'))}</b></span>
        <span><small>Seu assistente Claude no mês</small><b>~{reais(assistReais)}</b><small>{assist?.chamadas ?? 0} pedidos</small></span>
        <ResumoChamadas />
      </div>
      <div className="ia-tabela-rolar">
        <table className="ia-tabela">
          <thead><tr><th>Cliente</th>{PARTES.map((p) => <th key={p.id}>{p.nome}</th>)}<th>Gasto do mês</th></tr></thead>
          <tbody>
            {clientes.map((c) => {
              const g = gastos[instituicaoDe(c)]
              const meu = g?.mes?.orgs?.[c.id]
              return (
                <tr key={c.id}>
                  <td><b>{c.nome}</b><small>limite {reais(g?.limite ?? 50)} da {c.modelo === 'governo' ? 'instituição' : 'prefeitura'}</small></td>
                  {PARTES.map((p) => !c.modulos[p.precisa]
                    ? <td key={p.id} className="dica">{p.precisa === 'inspecao' ? 'não tem vistoria' : 'sem Nosso Time'}</td>
                    : (
                      <td key={p.id}>
                        <span className={'ia-troca' + (mud[c.id]?.[p.id] ? ' mudou' : '')} role="radiogroup" aria-label={`${p.nome} em ${c.nome}`}>
                          {(['gemini', 'claude'] as Ia[]).map((v) => <button key={v} role="radio" aria-checked={valor(c.id, p.id) === v} className={valor(c.id, p.id) === v ? 'on ' + v : ''} onClick={() => trocar(c.id, p.id, v)}>{v === 'gemini' ? 'Gemini' : 'Claude'}</button>)}
                        </span>
                      </td>
                    ))}
                  <td><b>{reais(meu?.reais ?? 0)}</b>{meu?.claude ? <small>Claude {reais(meu.claude)}</small> : null}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="linha ia-salvar aj-salvar">
        <span><b>{qtd ? `${qtd} ${qtd === 1 ? 'troca' : 'trocas'}` : 'Nada mudou'}</b><small>pede a sua senha de 6 dígitos</small></span>
        <button className="primario" disabled={!qtd || ocupado} onClick={() => void salvar()}><Ic n="lock" t={18} />{ocupado ? 'Salvando…' : qtd ? 'Salvar com senha' : 'Salvar'}</button>
        {qtd > 0 && <button className="quieto" disabled={ocupado} onClick={() => setMud({})}>Desfazer</button>}
      </div>
      {erro && <p className="erro">{erro}</p>}
      {ok && <p className="ok-txt">{ok}</p>}
      <GastoChamadas />
      <p className="dica">O gasto do mês por cliente começa a ser contado a partir de hoje. O valor do assistente é estimado pelo preço do Claude (US$ 4 entrada e US$ 20 saída por milhão de tokens, dólar a R$ 6).</p>
    </section>
  )
}
