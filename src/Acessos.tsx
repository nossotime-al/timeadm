import { Ic } from './icones'
import { useEffect, useMemo, useState } from 'react'
import { cancelou, pedirSenha } from './PedirSenha'
import { EscolherFormularios, useFormularios } from './Formularios'
import { carregarPessoas, NOME_NT, type Pessoa } from './Torre'
import { agrupar } from './TelaGrande'
import {
  apagarPessoaOp, darAcessoNT, mudarCobraApoio, darAcessoOp, editarMembroNT, editarPessoaOp, marcarOutroOrgao, mudarAtivo, principalOp, ativoOp, trocarPrincipalOp, setoresNT, traduzirErro,
  type Cliente, type ModulosEquipe,
} from './lib'
import './acessos.css'

/*
 * Acessos por pessoa (dono 08/12, Modelo B · Grade de caixinhas).
 * Escolhe a prefeitura/governo e a pessoa; cada linha é uma secretaria ou gabinete, cada coluna o que ela pode usar.
 * O que ela preencher vai para os dados da secretaria da linha (o Time em Campo troca de secretaria sozinho).
 * O convite continua curto: os acessos extras se dão aqui, a qualquer hora, sem convite novo.
 */
/** apoio (dono 21/12): pode pedir (cobrar) apoio de outra secretaria no Time em Campo; só quem tem esta autoridade consegue pedir */
type Linha = { nt: boolean; insp: boolean; cham: boolean; apoio: boolean; forms: Record<string, boolean> }
const vazia: Linha = { nt: false, insp: false, cham: false, apoio: false, forms: {} }
const igual = (a: Linha, b: Linha) => a.nt === b.nt && a.insp === b.insp && a.cham === b.cham && a.apoio === b.apoio && JSON.stringify(Object.keys(a.forms).sort()) === JSON.stringify(Object.keys(b.forms).sort())
const temOp = (l: Linha) => l.insp || l.cham || Object.keys(l.forms).length > 0
type Gente = { uid: string; nome: string; email?: string; onde: Map<string, Pessoa> }

function linhaDe(p?: Pessoa): Linha {
  if (!p) return vazia
  const op = p.op && p.op.ativo !== false ? p.op : undefined
  const m = op?.modulos
  return {
    nt: Boolean(p.nt && p.nt.ativo !== false),
    insp: Boolean(op && (m?.inspecao ?? op.role === 'inspetor')),
    cham: Boolean(op && (m?.abrir || m?.resolver || (!m && op.role === 'operador_chamados'))),
    apoio: Boolean(op?.cobra_apoio),
    forms: { ...(op?.formularios ?? {}) },
  }
}

export function Acessos({ clientes }: { clientes: Cliente[] }) {
  const grupos = useMemo(() => agrupar(clientes).filter((g) => g.clientes.length > 0), [clientes])
  const [grupo, setGrupo] = useState(() => { try { return localStorage.getItem('adm-acessos-grupo') ?? '' } catch { return '' } })
  const g = grupos.find((x) => x.nome === grupo) ?? grupos[0]
  const [gente, setGente] = useState<Gente[] | null>(null)
  const [busca, setBusca] = useState('')
  const [uid, setUid] = useState('')
  const [n, setN] = useState(0)
  const [salvo, setSalvo] = useState('')
  useEffect(() => {
    if (!g) return
    setGente(null)
    let vivo = true
    void Promise.all(g.clientes.map((c) => carregarPessoas(c).then((l) => [c.id, l] as const).catch(() => [c.id, [] as Pessoa[]] as const))).then((r) => {
      if (!vivo) return
      const m = new Map<string, Gente>()
      for (const [cid, l] of r) for (const p of l) {
        const x = m.get(p.uid) ?? { uid: p.uid, nome: p.nome, email: p.email, onde: new Map() }
        x.email ||= p.email; x.onde.set(cid, p); m.set(p.uid, x)
      }
      setGente([...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
    })
    return () => { vivo = false }
  }, [g?.nome, n])
  if (!g) return <p className="dica">Nenhum cliente ainda.</p>
  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const achados = (gente ?? []).filter((x) => !busca || norm(`${x.nome} ${x.email ?? ''}`).includes(norm(busca)))
  const pessoa = gente?.find((x) => x.uid === uid) ?? null
  return (
    <div className="acessos">
      <div className="ar-cab"><span className="ar-cab-ic" aria-hidden="true"><Ic n="acess" t={20} /></span><div className="ar-cab-txt"><p className="ar-cap">{g.nome}</p><h2>Acessos por pessoa</h2></div></div>
      <p className="dica">Dê a qualquer pessoa os formulários e vistorias de qualquer secretaria ou gabinete. O que ela preencher vai para os dados da secretaria da linha.</p>
      <div className="ac-topo">
        <label className="campo"><span className="rot">Prefeitura ou governo</span>
          <select value={g.nome} onChange={(e) => { setGrupo(e.target.value); setUid(''); try { localStorage.setItem('adm-acessos-grupo', e.target.value) } catch { /* */ } }}>
            {grupos.map((x) => <option key={x.nome} value={x.nome}>{x.nome} ({x.clientes.length})</option>)}
          </select>
        </label>
        <label className="campo ac-busca"><span className="rot">Pessoa</span>
          <input aria-label="Buscar pessoa pelo nome ou e-mail" value={busca} placeholder="Buscar pelo nome ou e-mail" onChange={(e) => { setBusca(e.target.value); setUid('') }} />
        </label>
      </div>
      {!pessoa && (gente === null ? <p className="dica">Carregando pessoas…</p> : (
        <div className="ac-lista">
          {!achados.length && <p className="dica">Ninguém com esse nome.</p>}
          {achados.slice(0, 40).map((x) => (
            <button key={x.uid} type="button" className="ac-pessoa" onClick={() => { setSalvo(''); setUid(x.uid) }}>
              <span className="ac-av">{x.nome.split(/\s+/).slice(0, 2).map((y) => y[0]).join('').toUpperCase()}</span>
              <span className="ac-pn"><b>{x.nome}</b><small>{[...x.onde.keys()].map((cid) => g.clientes.find((c) => c.id === cid)?.nome ?? cid).join(' · ')}</small></span>
            </button>
          ))}
        </div>
      ))}
      {pessoa && <Grade key={pessoa.uid + n} g={g.clientes} pessoa={pessoa} trocar={() => setUid('')} pronto={(t) => { setSalvo(t); setN((x) => x + 1) }} />}
      {salvo && <p className="ok-txt" onClick={() => setSalvo('')}>{salvo}</p>}
    </div>
  )
}

function Grade({ g, pessoa, trocar, pronto }: { g: Cliente[]; pessoa: Gente; trocar: () => void; pronto: (aviso: string) => void }) {
  const inicial = useMemo(() => Object.fromEntries(g.map((c) => [c.id, linhaDe(pessoa.onde.get(c.id))])) as Record<string, Linha>, [g, pessoa])
  const [v, setV] = useState<Record<string, Linha>>(inicial)
  const [principal, setPrincipal] = useState<string | null>(null)
  const [aberto, setAberto] = useState('')
  const [erro, setErro] = useState(''); const [aviso, setAviso] = useState(''); const [ocupado, setOcupado] = useState(false)
  useEffect(() => { void principalOp(pessoa.uid).then(setPrincipal) }, [pessoa.uid])
  const mudou = g.filter((c) => !igual(v[c.id], inicial[c.id]))
  const mudar = (cid: string, l: Partial<Linha>) => setV((x) => ({ ...x, [cid]: { ...x[cid], ...l } }))

  async function salvar() {
    setErro(''); setAviso('')
    if (!mudou.length) return setAviso('Nada mudou.')
    const tiraPrincipal = principal && mudou.find((c) => c.id === principal && !temOp(v[c.id]) && temOp(inicial[c.id]))
    if (tiraPrincipal && g.some((c) => c.id !== principal && temOp(v[c.id]))) return setErro(`${tiraPrincipal.nome} é a secretaria principal de ${pessoa.nome} no Time em Campo. Para tirar tudo de lá, primeiro tire os acessos das outras secretarias, ou desative a pessoa em Pessoas.`)
    try { await pedirSenha(`Mudar os acessos de ${pessoa.nome} em ${mudou.length} ${mudou.length === 1 ? 'secretaria' : 'secretarias'}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    let base = principal ?? ''
    try {
      // Dono 10/12: a principal pode ter sido apagada ou desativada (pessoa apagada e liberada de novo).
      // Aí ela não vale mais: a primeira secretaria liberada agora vira a principal (antes o acesso ia para a antiga e não chegava).
      const inicio = base
      if (base && !(g.some((c) => c.id === base) && temOp(v[base])) && (await ativoOp(base, pessoa.uid)) === false) base = ''
      // sem principal anotada mas já ativa no Time em Campo de uma secretaria (ex.: SEMED): ela é a principal, e não a marcada agora
      if (!base) {
        const ja = g.find((c) => { const op = pessoa.onde.get(c.id)?.op; return op && op.ativo !== false && (op.role === 'adm_operacao' || temOp(v[c.id])) })
        if (ja) { base = ja.id; await trocarPrincipalOp(pessoa.uid, inicio, ja.id) }
      }
      // a principal (ou quem vai virar principal) primeiro, para as outras ficarem anotadas nela
      const ordem = [...mudou].sort((a, b) => Number(b.id === base) - Number(a.id === base))
      for (const c of ordem) {
        const a = inicial[c.id], b = v[c.id], p = pessoa.onde.get(c.id)
        const quem = { uid: pessoa.uid, nome: pessoa.nome, email: pessoa.email }
        // Time em Campo
        const ehAdmOp = p?.op?.role === 'adm_operacao'
        if (!ehAdmOp && !igual({ ...a, nt: false, apoio: false }, { ...b, nt: false, apoio: false })) {
          const antigos = p?.op?.modulos
          const mods: ModulosEquipe = { inspecao: b.insp, abrir: b.cham, resolver: b.cham && Boolean(antigos?.resolver ?? true) }
          if (temOp(b)) {
            if (p?.op) await editarPessoaOp(c.id, pessoa.uid, false, mods, b.forms)
            else await darAcessoOp(c, quem, false, mods, b.forms)
            if (p?.op && p.op.ativo === false) await mudarAtivo(c.id, pessoa.uid, true)
            if (!base) { base = c.id; if (inicio !== c.id) await trocarPrincipalOp(pessoa.uid, inicio, c.id) }
            else if (base !== c.id) await marcarOutroOrgao(base, pessoa.uid, c.id, c.nome)
          } else if (p?.op) {
            if (c.id === base) await mudarAtivo(c.id, pessoa.uid, false)
            else { await apagarPessoaOp(c.id, pessoa.uid); if (base) await marcarOutroOrgao(base, pessoa.uid, c.id, null) }
          }
        }
        // Autoridade para cobrar apoio (dono 21/12): só vale para quem fica no Time em Campo desta secretaria
        if (!ehAdmOp && a.apoio !== b.apoio && temOp(b)) await mudarCobraApoio(c.id, pessoa.uid, b.apoio)
        // Nosso Time
        if (a.nt !== b.nt) {
          if (p?.nt) await editarMembroNT(c, pessoa.uid, { ativo: b.nt })
          else if (b.nt) {
            const ss = await setoresNT(c)
            const s = ss.find((x) => x.id === 'gabinete') ?? ss[0] ?? { id: 'gabinete', nome: 'Gabinete' }
            await darAcessoNT(c, quem, c.gabinete ? 'gabinete_prefeito' : 'setor', false, s)
          }
        }
      }
      pronto(`Acessos de ${pessoa.nome} salvos. Vale na hora: se ela estiver com o app aberto, basta atualizar a tela.`)
    } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
  }

  return (
    <div className="ac-grade">
      <div className="ac-cab">
        <span className="ac-av g">{pessoa.nome.split(/\s+/).slice(0, 2).map((y) => y[0]).join('').toUpperCase()}</span>
        <span className="ac-pn"><b>{pessoa.nome}</b><small>{pessoa.email ?? ''}{principal ? ` · principal no Time em Campo: ${g.find((c) => c.id === principal)?.nome ?? principal}` : ''}</small></span>
        <button type="button" className="quieto ac-trocar" onClick={trocar}>Trocar pessoa</button>
      </div>
      <div className="ac-tab" role="table">
        <div className="ac-tr ac-th" role="row"><span>Secretaria / gabinete</span><span>Nosso Time</span><span>Inspeção</span><span>Chamados</span><span>Cobrar apoio</span><span>Formulários e vistorias</span></div>
        {g.map((c) => (
          <LinhaGrade key={c.id} c={c} l={v[c.id]} p={pessoa.onde.get(c.id)} principal={principal === c.id} mudou={!igual(v[c.id], inicial[c.id])}
            aberto={aberto === c.id} abrir={() => setAberto(aberto === c.id ? '' : c.id)} mudar={(l) => mudar(c.id, l)} />
        ))}
      </div>
 <p className="ac-nota">O que {pessoa.nome.split(' ')[0]} preencher vai para a secretaria da linha. No Time em Campo ela troca de secretaria no botão Trocar. Cobrar apoio: só quem tem essa autoridade consegue pedir apoio de outra secretaria numa vistoria do Time em Campo (o ADM da secretaria já tem).</p>
      <div className="ac-pe aj-salvar">
        <span><b>{mudou.length ? `${mudou.length} ${mudou.length === 1 ? 'secretaria mudou' : 'secretarias mudaram'}` : 'Nada mudou'}</b><small>nada muda até salvar</small></span>
        <button className="primario" disabled={ocupado || !mudou.length || principal === null} onClick={() => void salvar()}><Ic n="lock" t={18} />{ocupado ? 'Salvando…' : 'Salvar com senha'}</button>
      </div>
      {aviso && <p className="ok-txt">{aviso}</p>}
      {erro && <p className="erro">{erro}</p>}
    </div>
  )
}

function LinhaGrade({ c, l, p, principal, mudou, aberto, abrir, mudar }: {
  c: Cliente; l: Linha; p?: Pessoa; principal: boolean; mudou: boolean; aberto: boolean; abrir: () => void; mudar: (l: Partial<Linha>) => void
}) {
  const forms = useFormularios(c)
  const admOp = p?.op?.role === 'adm_operacao'
  const podeOp = Boolean(c.modulos.inspecao || c.modulos.chamados || p?.op)
  const podeNt = Boolean(c.modulos.nosso_time || p?.nt)
  const nForms = forms.filter((f) => l.forms[f.id]).length
  const Caixa = ({ k, rot, pode }: { k: 'nt' | 'insp' | 'cham' | 'apoio'; rot: string; pode: boolean }) => pode
    ? <label className="ac-cx"><input type="checkbox" aria-label={`${rot} em ${c.nome}`} checked={l[k]} onChange={(e) => mudar({ [k]: e.target.checked })} /><em>{rot}</em></label>
    : <span className="ac-nada"><em>{rot}</em>—</span>
  return (
    <>
      <div className={'ac-tr' + (mudou ? ' mudou' : '')} role="row">
        <span className="ac-nome"><b>{c.nome}</b>{principal && <em className="tag ok">Principal</em>}{mudou && <em className="tag al">Mudou</em>}{p?.nt && <small>{NOME_NT[p.nt.tipo] ?? p.nt.tipo}</small>}</span>
        <Caixa k="nt" rot="Nosso Time" pode={podeNt} />
        {admOp ? <><span className="ac-nada"><em>Inspeção</em>ADM</span><span className="ac-nada"><em>Chamados</em>ADM</span><span className="ac-nada"><em>Cobrar apoio</em>ADM</span><span className="ac-nada"><em>Formulários</em>todos</span></> : <>
          <Caixa k="insp" rot="Inspeção" pode={podeOp && Boolean(c.modulos.inspecao || p?.op)} />
          <Caixa k="cham" rot="Chamados" pode={podeOp && Boolean(c.modulos.chamados || p?.op)} />
          <Caixa k="apoio" rot="Cobrar apoio" pode={podeOp && temOp(l)} />
          {podeOp && forms.length ? <button type="button" className={'ac-forms' + (aberto ? ' on' : '')} onClick={abrir}><em>Formulários</em>{nForms} de {forms.length}</button> : <span className="ac-nada"><em>Formulários</em>—</span>}
        </>}
      </div>
      {aberto && !admOp && <div className="ac-sub"><EscolherFormularios c={c} valor={l.forms} mudar={(f) => mudar({ forms: f })} /></div>}
    </>
  )
}
