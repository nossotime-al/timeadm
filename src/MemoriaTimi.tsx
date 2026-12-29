import { useEffect, useMemo, useState } from 'react'
import { instituicaoDe, traduzirErro, type Cliente } from './lib'
import { ASSUNTOS, buscarPlacar, buscarSabe, daRodada, MINIMO, pct, quantos, resumoDoTimi, type Grupo, type Placar, type Sabe } from './memoriaTimi'
import { salvar } from './Relatorios'
import { Ic } from './icones'
import './memoriaTimi.css'

/*
 * Time ADM > IA > Memória do Timi (dono 28/12 11h39): "Tudo que o Timi já sabe fazer, quantos %... e o cartãozinho, tudo que ele já aprendeu
 * com o Gemini... até chegar em 100%". Dois cartões, cada um com a lista inteira e o PDF. Só o dono vê (App.tsx, aba 'ia').
 */
const num = (n: number) => n.toLocaleString('pt-BR')
const dataHora = (ms: number | string) => new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
type Linha = { p: string; r?: string; nota?: string }
type GrupoTela = { nome: string; itens: Linha[] }
const NA_HORA = (de: string) => `Ele busca na hora: ${de}.`
const daLista = (l: Grupo[], antes = ''): GrupoTela[] => l.map((g) => ({ nome: antes + g.nome, itens: g.itens.map((i) => ({ p: i.p, r: i.r, nota: i.de && NA_HORA(i.de) })) }))
export const tudoQueSabe = (s: Sabe): GrupoTela[] => [
  { nome: 'O que ele faz', itens: s.acoes.map((a) => ({ p: a.charAt(0).toUpperCase() + a.slice(1) })) },
  ...daLista(s.perguntas), ...daLista(s.funcoes, 'Como funciona: '), ...daLista(s.pedidos, 'Pedidos que ele entende: '),
]

/** Lista com busca, um assunto aberto de cada vez. */
function Lista({ grupos, vazio }: { grupos: GrupoTela[]; vazio: string }) {
  const [q, setQ] = useState(''), b = semAcento(q.trim())
  const l = useMemo(() => grupos.map((g) => ({ ...g, itens: b ? g.itens.filter((i) => semAcento(`${i.p} ${i.r ?? ''}`).includes(b)) : g.itens })).filter((g) => g.itens.length), [grupos, b])
  if (!grupos.some((g) => g.itens.length)) return <p className="dica">{vazio}</p>
  return (
    <div className="mt-tudo">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pergunta ou resposta" aria-label="Buscar pergunta ou resposta" />
      {!l.length && <p className="dica">Nada com "{q}".</p>}
      {l.map((g) => <details key={g.nome} open={b || l.length === 1 ? true : undefined}><summary><span>{g.nome}</span><small>{num(g.itens.length)}</small></summary>
        <ul>{g.itens.map((i, k) => <li key={k}><b>{i.p}</b>{i.r && <span>{i.r}</span>}{i.nota && <small>{i.nota}</small>}</li>)}</ul></details>)}
    </div>
  )
}
function Barra({ nome, v, de }: { nome: string; v: number; de: string }) {
  return <li><span>{nome}</span><b>{v}%</b><i role="img" aria-label={`${nome}: ${v}%, ${de}`} title={de}><u style={{ width: `${v}%` }} /></i></li>
}

export function MemoriaTimi({ clientes, exemplo }: { clientes: Cliente[]; /** só as travas usam */ exemplo?: { placar: Placar; sabe: Sabe } }) {
  const [placar, setPlacar] = useState<Placar | null>(exemplo?.placar ?? null), [sabe, setSabe] = useState<Sabe | null>(exemplo?.sabe ?? null)
  const [erro, setErro] = useState(''), [erroSabe, setErroSabe] = useState(''), [vez, setVez] = useState(0), [sel, setSel] = useState(''), [aberta, setAberta] = useState<'' | 'sabe' | 'gemini'>(''), [gerando, setGerando] = useState(''), [aviso, setAviso] = useState('')
  // demonstração e cliente de teste não entram na conta: quem pergunta ali é o robô
  const insts = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of clientes) { const i = instituicaoDe(c); if (c.modulos.nosso_time && !c.demo && !/(^|-)teste(-|$)/.test(i) && !m.has(i)) m.set(i, c.prefeitura || c.nome) }
    return [...m].map(([id, nome]) => ({ id, nome }))
  }, [clientes]), ids = insts.map((i) => i.id).join()
  useEffect(() => {
    if (exemplo || !ids) return
    let vivo = true; setErro(''); setErroSabe('')
    void buscarPlacar(ids.split(',')).then((p) => { if (vivo) setPlacar(p) }, (e) => { if (vivo) setErro(traduzirErro(e)) })
    void buscarSabe().then((s) => { if (vivo) setSabe(s) }, () => { if (vivo) setErroSabe('A lista do que ele sabe não abriu.') })
    return () => { vivo = false }
  }, [ids, vez])
  const r = useMemo(() => placar && resumoDoTimi(placar, sel ? [sel] : insts.map((i) => i.id)), [placar, sel, insts])
  const nomeInst = (i: string) => insts.find((x) => x.id === i)?.nome ?? i, onde = sel ? nomeInst(sel) : 'Todos os clientes'
  const aprendidas = useMemo<GrupoTela[]>(() => {
    const m = new Map<string, Linha[]>()
    for (const a of r?.aprendeu ?? []) m.set(a.inst, [...(m.get(a.inst) ?? []), { p: a.pergunta, r: a.resposta, nota: `Aprendeu em ${dataHora(a.em)}` }])
    return [...m].map(([i, itens]) => ({ nome: nomeInst(i), itens }))
  }, [r, insts])
  const conhece = useMemo(() => (sabe ? tudoQueSabe(sabe) : []), [sabe])
  if (!insts.length) return null
  if (!r) return <section className="mt"><div className="mt-cab"><h3>Memória do Timi</h3></div>{erro ? <><p className="erro">{erro}</p><button type="button" className="mt-bt" onClick={() => setVez((v) => v + 1)}>Tentar de novo</button></> : <p className="dica">Abrindo a memória…</p>}</section>

  const treino = placar!.treino, ultima = treino[treino.length - 1]
  const notaDe = [...treino].reverse().find((t) => t.juntos), duas = notaDe ? daRodada(notaDe) : null
  const baixar = async (qual: 'sabe' | 'gemini') => {
    setGerando(qual); setAviso('')
    try {
      const { pdfMemoria } = await import('./pdfMemoria'), hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Maceio' }), feito = `Feito em ${dataHora(Date.now())}`
      const bytes = await pdfMemoria(qual === 'sabe' ? {
        titulo: 'Memória do Timi: o que ele já sabe', sub: `${onde}. ${feito}.`, vazio: '', grupos: conhece,
        numeros: [{ v: `${r.sabe}%`, t: r.uso ? 'das perguntas ele respondeu sozinho, em 30 dias' : 'de acerto de primeira na última prova' }, ...(duas ? [{ v: `${duas.juntos!.pct}%`, t: 'de acerto na prova, com o Gemini junto' }] : []), { v: num(quantos(sabe!.perguntas)), t: 'perguntas treinadas' }, { v: num(quantos(sabe!.pedidos)), t: 'jeitos de pedir que ele entende' }, { v: num(quantos(sabe!.funcoes)), t: 'funções do app que ele explica' }],
      } : {
        titulo: 'Memória do Timi: o que aprendeu com o Gemini', sub: `${onde}. ${feito}.`, vazio: 'Ele ainda não guardou nenhuma resposta do Gemini.', grupos: aprendidas,
        numeros: [{ v: num(r.aprendeu.length), t: 'respostas guardadas na memória' }, { v: `${r.doGemini}%`, t: 'das perguntas o Gemini respondeu por ele, em 30 dias' }, { v: `${r.jaAprendeu}%`, t: 'do que ele não sabia já responde de memória' }],
      })
      salvar(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `timi-${qual === 'sabe' ? 'o-que-sabe' : 'aprendeu-com-o-gemini'}-${hoje}.pdf`)
    } catch { setAviso('Não deu para fazer o PDF. Tente de novo.') } finally { setGerando('') }
  }
  const botoes = (qual: 'sabe' | 'gemini', trava: boolean) => (
    <div className="mt-botoes">
      <button type="button" className="mt-bt" disabled={trava} aria-expanded={aberta === qual} onClick={() => setAberta(aberta === qual ? '' : qual)}>{aberta === qual ? 'Fechar a lista' : 'Ver tudo'}</button>
      <button type="button" className="mt-bt" disabled={trava || gerando !== ''} onClick={() => void baixar(qual)}><Ic n="doc" t={18} />{gerando === qual ? 'Fazendo…' : 'Baixar PDF'}</button>
    </div>
  )
  const partes = [{ k: 'ele', nome: 'Sabia de treino', n: r.sozinho }, { k: 'lem', nome: 'Já tinha aprendido', n: r.lembrou }, { k: 'gem', nome: 'O Gemini respondeu', n: r.gemini }, { k: 'nao', nome: 'Ficou sem resposta', n: r.nao }]
  return (
    <section className="mt" aria-label="Memória do Timi">
      <div className="mt-cab"><h3>Memória do Timi</h3>
        {insts.length > 1 && <select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Cliente"><option value="">Todos os clientes</option>{insts.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</select>}</div>
      {duas && <div className="mt-notas"><h4>As duas notas da prova de {dataHora(notaDe!.em)}</h4>
        <div className="mt-par">
          <p className="mt-num"><strong>Timi sozinho</strong><b>{duas.pct}%</b><span>{duas.certas} de {duas.total} certas de primeira</span></p>
          <p className="mt-num junto"><strong>Timi com o Gemini</strong><b>{duas.juntos!.pct}%</b><span>{duas.juntos!.certas} de {duas.juntos!.total} certas de primeira. É o que a pessoa recebe</span></p>
        </div></div>}
      <div className="mt-dois">
        <article className="mt-cartao">
          <h4>O que ele já sabe</h4>
          <p className="mt-num"><b>{r.sabe}%</b><span>{r.uso ? `Respondeu sozinho ${num(r.ele)} de ${num(r.total)} perguntas nos últimos 30 dias` : `Acertou de primeira ${r.prova!.certas} de ${r.prova!.total} frases novas na prova de ${dataHora(ultima.em)}`}</span></p>
          <div className="mt-meta" role="img" aria-label={`${r.sabe}% do caminho até 100%`}><u style={{ width: `${r.sabe}%` }} /></div>
          <p className="mt-eixo"><span>0%</span><span>Meta: 100%</span></p>
          {ultima && <><p className="mt-rot">Por assunto, na última prova</p>
            <ul className="mt-barras">{ASSUNTOS.map(({ k, nome }) => <Barra key={k} nome={nome} v={pct(...ultima[k])} de={`${ultima[k][0]} de ${ultima[k][1]}`} />)}</ul></>}
          {sabe ? <p className="mt-treino"><span>Já treinado:</span><span><b>{num(quantos(sabe.perguntas))}</b> perguntas</span><span><b>{num(quantos(sabe.pedidos))}</b> jeitos de pedir</span><span><b>{num(quantos(sabe.funcoes))}</b> funções</span></p> : <p className="dica">{erroSabe || 'Abrindo a lista…'}</p>}
          {botoes('sabe', !sabe)}
        </article>
        <article className="mt-cartao">
          <h4>O que aprendeu com o Gemini</h4>
          <p className="mt-num"><b>{num(r.aprendeu.length)}</b><span>{r.aprendeu.length === 1 ? 'resposta guardada' : 'respostas guardadas'} na memória dele</span></p>
          {r.total > 0 && <ul className="mt-barras">
            <Barra nome="Perguntas que o Gemini respondeu por ele" v={r.doGemini} de={`${r.gemini} de ${r.total}`} />
            <Barra nome="Do que ele não sabia, já responde de memória" v={r.jaAprendeu} de={`${r.lembrou} de ${r.lembrou + r.gemini}`} />
          </ul>}
          <p className="mt-rot">Últimas que aprendeu</p>
          {r.aprendeu.length ? <ul className="mt-ultimas">{r.aprendeu.slice(0, 4).map((a, k) => <li key={k}><b>{a.pergunta}</b><small>{dataHora(a.em)}{!sel && insts.length > 1 && ` · ${nomeInst(a.inst)}`}</small></li>)}</ul> : <p className="dica">Nenhuma ainda. Quando alguém perguntar algo novo do Nosso Time, a resposta entra aqui sozinha.</p>}
          {botoes('gemini', false)}
        </article>
      </div>
      {aberta && <div className="mt-lista"><h4>{aberta === 'sabe' ? 'Tudo que ele já sabe' : 'Tudo que aprendeu com o Gemini'}</h4><Lista key={aberta + sel} grupos={aberta === 'sabe' ? conhece : aprendidas} vazio="Ele ainda não guardou nenhuma resposta do Gemini." /></div>}
      {aviso && <p className="erro" role="status">{aviso}</p>}
      <div className="mt-quem">
        <h4>Quem respondeu nos últimos 30 dias</h4>
        {r.total ? <><div className="mt-pilha" role="img" aria-label={partes.map((p) => `${p.nome}: ${p.n}`).join(', ')}>{partes.map((p) => p.n > 0 && <i key={p.k} className={p.k} style={{ flexGrow: p.n }} />)}</div>
          <ul className="mt-legenda">{partes.map((p) => <li key={p.k}><i className={p.k} /><span>{p.nome}</span><b>{pct(p.n, r.total)}%</b><small>{num(p.n)}</small></li>)}</ul></>
          : <p className="dica">A contagem começa agora, com as próximas perguntas.</p>}
      </div>
      {treino.length > 1 && <div className="mt-quem"><h4>Evolução nas provas</h4>
        <ol className="mt-provas" style={{ gridTemplateColumns: `repeat(${Math.min(12, treino.length)}, 1fr)` }}>{treino.slice(-12).map((t) => { const x = daRodada(t); return <li key={t.em}><b>{x.pct}%{x.juntos && <em> e {x.juntos.pct}%</em>}</b><span className="mt-cols"><i><u style={{ height: `${x.pct}%` }} /></i>{x.juntos && <i className="junto"><u style={{ height: `${x.juntos.pct}%` }} /></i>}</span><small>{dataHora(t.em)}</small></li> })}</ol>
        {duas && <ul className="mt-legenda"><li><i className="ele" /><span>Timi sozinho</span></li><li><i className="lem" /><span>Timi com o Gemini</span></li></ul>}</div>}
      <p className="dica">{!r.uso && `A porcentagem passa a ser a do uso de verdade quando houver ${MINIMO} perguntas. `}Na prova, ele recebe frases que nunca viu. Pergunta de fora do Nosso Time não entra na conta{r.fora > 0 && ` (${num(r.fora)} em 30 dias)`}. Resposta do Gemini sobre a vida de uma pessoa é dada e não fica guardada.</p>
    </section>
  )
}
