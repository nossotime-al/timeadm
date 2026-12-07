import { useEffect, useState } from 'react'
import { onValue, ref, remove, set } from 'firebase/database'
import { auth, db, ehDono, limpo, type Cliente } from './lib'
import { chamar } from './Assistente'
import { cancelou, pedirSenha } from './PedirSenha'
import { CATALOGO, formulariosDaArea, type ModeloFormulario, type Pergunta, type TipoPergunta } from './formulariosCatalogo'

/*
 * B3-04 (dono 07/12): formulários das equipes do Time em Campo, um por assunto.
 * - Liberar para cada pessoa: no convite e em Pessoas > Editar acesso (orgaos/{org}/usuarios/{uid}/formularios).
 * - Formulário próprio do cliente: colar lista, anexar PDF (o texto vira perguntas, sem IA) ou digitar.
 *   Fica em orgaos/{org}/formularios_modelos/{id}. Sem IA nesses formulários por enquanto (pedido do dono).
 */
export function useFormularios(c: Cliente, comOcultos = false) {
  const [proprios, setProprios] = useState<ModeloFormulario[]>([])
  useEffect(() => onValue(ref(db, `orgaos/${c.id}/formularios_modelos`), (s) => {
    setProprios(Object.entries((s.val() ?? {}) as Record<string, ModeloFormulario>).map(([id, f]) => ({ ...f, id })))
  }, () => setProprios([])), [c.id])
  return formulariosDaArea(c.area, proprios, comOcultos)
}

/** Caixinhas dos formulários (convite e Editar acesso). */
export function EscolherFormularios({ c, valor, mudar }: { c: Cliente; valor: Record<string, boolean>; mudar: (v: Record<string, boolean>) => void }) {
  const lista = useFormularios(c)
  if (!lista.length) return null
  return (
    <div className="forms-escolher">
      <p className="dica">Formulários das equipes (cada um é um assunto; a pessoa só vê os marcados)</p>
      {lista.map((f) => (
        <label key={f.id} className="interruptor" style={{ borderLeft: `4px solid ${f.cor}`, paddingLeft: 8 }}>
          <input type="checkbox" checked={!!valor[f.id]} onChange={(e) => { const n = { ...valor }; if (e.target.checked) n[f.id] = true; else delete n[f.id]; mudar(n) }} />
          <span><b>{f.nome}</b>{f.descricao ? <small> {f.descricao}</small> : null}{f.proprio ? <small> · próprio</small> : null}</span>
        </label>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ montar perguntas a partir de texto */
const ehPronto = (id: string) => CATALOGO.some((f) => f.id === id)
const slug = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'p'

/** Cada linha vira uma pergunta. "Pergunta?" = Sim/Não; "Pergunta: A / B / C" = escolha; "quantos/quantidade/número" = número. */
export function perguntasDoTexto(txt: string): Pergunta[] {
  const vistas = new Set<string>()
  return txt.split(/\r?\n/).map((l) => l.replace(/^\s*(?:\d+[.)-]|[-•*▪●○□☐]|\([ x]?\))\s*/i, '').replace(/[_.]{3,}.*$/, '').trim()).filter((l) => l.length >= 3).map((l) => {
    let texto = l, tipo: TipoPergunta = 'texto', opcoes: string[] | undefined
    const m = l.match(/^(.+?)[:–-]\s*(.+[/;|].+)$/)
    if (m) { texto = m[1].trim(); opcoes = m[2].split(/\s*[/;|]\s*/).map((x) => x.trim()).filter(Boolean); tipo = 'escolha' }
    else if (/\(\s*\)\s*sim.*\(\s*\)\s*n[ãa]o/i.test(l) || /\bsim\s*\/\s*n[ãa]o\b/i.test(l)) { texto = l.replace(/\(\s*\)|sim\s*\/?\s*n[ãa]o/gi, '').replace(/\s{2,}/g, ' ').trim(); tipo = 'sim_nao' }
    else if (/\b(quant[oa]s?|quantidade|n[úu]mero de|n[ºo°]\s+de|total de|%|porcentagem)\b/i.test(l)) tipo = 'numero'
    else if (/\?$/.test(l)) tipo = 'sim_nao'
    let id = slug(texto); while (vistas.has(id)) id += '_2'; vistas.add(id)
    return { id, texto, tipo, ...(tipo === 'sim_nao' ? { opcoes: ['Sim', 'Não'], ruim: ['Não'], indice: true } : {}), ...(opcoes ? { opcoes, indice: true } : {}), ...(tipo === 'numero' ? { indice: true } : {}) } as Pergunta
  })
}

/** Lê o texto do PDF no próprio navegador (sem IA, sem enviar para fora). */
async function textoDoPdf(arq: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await arq.arrayBuffer()) }).promise
  const linhas: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const pg = await doc.getPage(i)
    const tc = await pg.getTextContent()
    let atual = '', y: number | null = null
    for (const it of tc.items as { str: string; transform: number[]; hasEOL?: boolean }[]) {
      const ny = Math.round(it.transform[5])
      if (y !== null && Math.abs(ny - y) > 3) { linhas.push(atual); atual = '' }
      atual += (atual && !atual.endsWith(' ') ? ' ' : '') + it.str; y = ny
      if (it.hasEOL) { linhas.push(atual); atual = ''; y = null }
    }
    if (atual) linhas.push(atual)
  }
  return linhas.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
}

const TIPOS: [TipoPergunta, string][] = [['sim_nao', 'Sim / Não'], ['escolha', 'Uma escolha'], ['varias', 'Várias escolhas'], ['numero', 'Número'], ['texto', 'Texto curto']]
const CORES = ['#0f6b4f', '#1d4ed8', '#7c3aed', '#b45309', '#c2620a', '#0891b2', '#db2777', '#dc2626', '#475569', '#16a34a']

/** Tela do cliente: formulários prontos da área + próprios; criar por colar lista, PDF ou digitar. */
export function FormulariosCliente({ c }: { c: Cliente }) {
  const lista = useFormularios(c, true)
  /** dono 07/12: tudo é editável. Pronto editado = cópia do cliente com o mesmo id; tirar = oculto; voltar = apagar a cópia. */
  const mexer = async (motivo: string, f: () => Promise<void>) => {
    setErro(''); setAviso('')
    try { await pedirSenha(motivo) } catch (x) { if (!cancelou(x)) setErro((x as Error).message); return }
    try { await f() } catch (x) { setErro((x as Error).message) }
  }
  const caminhoF = (id: string) => ref(db, `orgaos/${c.id}/formularios_modelos/${id}`)
  const [novo, setNovo] = useState<ModeloFormulario | null>(null)
  const [colar, setColar] = useState('')
  const [fab, setFab] = useState('')
  const [erro, setErro] = useState(''); const [aviso, setAviso] = useState(''); const [ocupado, setOcupado] = useState(false)
  const comecar = (perguntas: Pergunta[] = []) => setNovo({ id: '', nome: '', area: 'todas', cor: CORES[lista.length % CORES.length], local: 'endereco', foto: 'obrigatoria', perguntas })
  const mudarP = (i: number, p: Partial<Pergunta>) => novo && setNovo({ ...novo, perguntas: novo.perguntas.map((x, j) => (j === i ? { ...x, ...p } : x)) })

  async function salvar() {
    if (!novo) return
    if (novo.nome.trim().length < 3) return setErro('Dê um nome ao formulário.')
    if (!novo.perguntas.length) return setErro('Coloque pelo menos uma pergunta.')
    const ruins = novo.perguntas.filter((p) => (p.tipo === 'escolha' || p.tipo === 'varias') && (p.opcoes?.length ?? 0) < 2)
    if (ruins.length) return setErro(`A pergunta "${ruins[0].texto}" precisa de pelo menos 2 opções.`)
    try { await pedirSenha(`Salvar o formulário "${novo.nome.trim()}" em ${c.nome}.`) } catch (x) { if (!cancelou(x)) setErro((x as Error).message); return }
    setOcupado(true); setErro('')
    try {
      const id = novo.id || `p_${slug(novo.nome)}_${Date.now().toString(36)}`
      const { proprio: _p, editado: _e, oculto: _o, ...sem } = novo
      await set(ref(db, `orgaos/${c.id}/formularios_modelos/${id}`), limpo({ ...sem, id, area: ehPronto(id) ? novo.area : 'todas', criado_em: novo.criado_em ?? Date.now() }))
      setNovo(null); setColar(''); setAviso('Formulário salvo. Agora libere para as pessoas em Pessoas > Editar acesso, ou no convite.')
    } catch (x) { setErro(String((x as Error).message)) } finally { setOcupado(false) }
  }

  if (novo) return (
    <div className="sub forms-editor">
      <p className="rot">{novo.id ? 'Editar formulário' : 'Novo formulário'}</p>
      <input className="largo" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} placeholder="Nome (ex.: Visita à feira livre)" />
      <input className="largo" value={novo.descricao ?? ''} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} placeholder="Para que serve (opcional)" />
      <div className="linha quebra">
        <label className="campo"><span className="rot">Onde acontece</span>
          <select value={novo.local} onChange={(e) => setNovo({ ...novo, local: e.target.value as ModeloFormulario['local'] })}><option value="endereco">Num endereço (GPS)</option><option value="unidade">Numa unidade cadastrada</option></select></label>
        <label className="campo"><span className="rot">Fotos além da entrada</span>
          <select value={novo.foto ?? 'obrigatoria'} onChange={(e) => setNovo({ ...novo, foto: e.target.value as 'obrigatoria' | 'opcional' })}><option value="obrigatoria">Pelo menos 1 obrigatória</option><option value="opcional">Só se quiser</option></select></label>
      </div>
      <div className="forms-cores">{CORES.map((k) => <button key={k} type="button" aria-label={'Cor ' + k} className={novo.cor === k ? 'on' : ''} style={{ background: k }} onClick={() => setNovo({ ...novo, cor: k })} />)}</div>
      <p className="dica">A foto de entrada do local com GPS é sempre obrigatória, como na vistoria.</p>
      {novo.perguntas.map((p, i) => (
        <div key={i} className="forms-perg" style={{ borderLeftColor: novo.cor }}>
          <input value={p.texto} onChange={(e) => mudarP(i, { texto: e.target.value })} placeholder="Pergunta" />
          <div className="linha quebra">
            <select value={p.tipo} onChange={(e) => { const t = e.target.value as TipoPergunta; mudarP(i, { tipo: t, ...(t === 'sim_nao' ? { opcoes: ['Sim', 'Não'], ruim: p.ruim ?? ['Não'] } : {}) }) }}>{TIPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            {(p.tipo === 'escolha' || p.tipo === 'varias') && <input value={(p.opcoes ?? []).join(' / ')} onChange={(e) => mudarP(i, { opcoes: e.target.value.split('/').map((x) => x.trim()).filter(Boolean) })} placeholder="Opções separadas por /  (ex.: Bom / Regular / Ruim)" />}
            {(p.tipo === 'escolha' || p.tipo === 'varias' || p.tipo === 'sim_nao') && <input value={(p.ruim ?? []).join(' / ')} onChange={(e) => mudarP(i, { ruim: e.target.value.split('/').map((x) => x.trim()).filter(Boolean) })} placeholder="Resposta ruim (fica vermelha)" />}
          </div>
          <div className="linha quebra">
            <label className="interruptor"><input type="checkbox" checked={!!p.indice} onChange={(e) => mudarP(i, { indice: e.target.checked })} /><span>Vai para "Outros dados" do chefe</span></label>
            <label className="interruptor"><input type="checkbox" checked={!!p.opcional} onChange={(e) => mudarP(i, { opcional: e.target.checked })} /><span>Pode ficar em branco</span></label>
            <button type="button" className="quieto" onClick={() => setNovo({ ...novo, perguntas: novo.perguntas.filter((_, j) => j !== i) })}>Tirar</button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => setNovo({ ...novo, perguntas: [...novo.perguntas, { id: `p${Date.now().toString(36)}`, texto: '', tipo: 'sim_nao', opcoes: ['Sim', 'Não'], ruim: ['Não'], indice: true }] })}>+ Pergunta</button>
      <div className="linha"><button className="primario" disabled={ocupado} onClick={() => void salvar()}>Salvar formulário</button><button className="quieto" onClick={() => setNovo(null)}>Cancelar</button></div>
      {erro && <p className="erro">{erro}</p>}
    </div>
  )

  return (
    <div className="sub forms-cliente">
      <p className="dica">Formulários das equipes técnicas (trabalho de campo que não é a vistoria do prédio). Cada um é um assunto e só aparece para quem for liberado.</p>
      {lista.map((f) => (
        <div key={f.id} className={'forms-item' + (f.oculto ? ' forms-oculto' : '')} style={{ borderLeftColor: f.cor }}>
          <span><b>{f.nome}</b><small>{f.perguntas.length} perguntas · {f.local === 'unidade' ? 'numa unidade' : 'num endereço'} · {f.foto === 'opcional' ? 'foto se quiser' : 'foto obrigatória'}{f.proprio ? ' · próprio' : f.oculto ? ' · tirado deste cliente' : f.editado ? ' · pronto, editado' : ' · pronto'}</small></span>
          <span className="linha">
            {f.oculto
              ? <button className="quieto" onClick={() => void mexer(`Voltar o formulário "${f.nome}" para ${c.nome}.`, () => remove(caminhoF(f.id)))}>Voltar a usar</button>
              : <>
                <button className="quieto" onClick={() => setNovo({ ...f })}>Editar</button>
                {f.editado && <button className="quieto" onClick={() => { if (confirm(`Voltar "${f.nome}" ao original pronto? As mudanças deste cliente saem.`)) void mexer(`Voltar "${f.nome}" ao original em ${c.nome}.`, () => remove(caminhoF(f.id))) }}>Voltar ao original</button>}
                <button className="quieto" onClick={() => { if (confirm(f.proprio ? `Apagar o formulário "${f.nome}"? As respostas já enviadas continuam guardadas.` : `Tirar "${f.nome}" de ${c.nome}? Some para a equipe; dá para voltar depois. As respostas continuam guardadas.`)) void mexer(f.proprio ? `Apagar o formulário "${f.nome}" de ${c.nome}.` : `Tirar o formulário "${f.nome}" de ${c.nome}.`, () => (f.proprio ? remove(caminhoF(f.id)) : set(caminhoF(f.id), { oculto: true, nome: f.nome, em: Date.now() }))) }}>{f.proprio ? 'Apagar' : 'Tirar'}</button>
              </>}
          </span>
        </div>
      ))}
      {ehDono(auth.currentUser) && <>
        {/* IA Extra 7: Fábrica de Secretarias e Modelos. Nome da pasta + uma frase; a IA monta e o ADM edita antes de salvar. */}
        <p className="rot">Fábrica de formulários (IA)</p>
        <div className="linha quebra">
          <input className="largo" value={fab} onChange={(e) => setFab(e.target.value)} placeholder="Ex.: Defesa Civil: fiscaliza áreas de risco e encostas" />
          <button className="as-abrir" disabled={ocupado || fab.trim().length < 3} onClick={async () => {
            setErro(''); setAviso(''); setOcupado(true)
            try {
              const j = await chamar({ tipo: 'fabrica', pedido: fab.trim() })
              const f = j.formulario as (Omit<ModeloFormulario, 'id' | 'area' | 'cor' | 'perguntas'> & { perguntas: Omit<Pergunta, 'id'>[] }) | null
              if (!f) { setAviso(String(j.texto || 'O assistente não montou o formulário.')); return }
              setNovo({ id: '', nome: f.nome, descricao: f.descricao, area: 'todas', cor: CORES[lista.length % CORES.length], local: f.local, foto: f.foto,
                perguntas: f.perguntas.map((p, i) => ({ id: 'p' + (i + 1), texto: p.texto, tipo: p.tipo, ...(p.opcoes?.length ? { opcoes: p.opcoes } : {}), ...(p.ruim?.length ? { ruim: p.ruim } : {}), ...(p.indice ? { indice: true } : {}), ...(p.opcional ? { opcional: true } : {}) })) })
              setAviso(String(j.texto || '') + ' Confira, mude o que quiser e salve.')
            } catch (x) { setErro((x as Error).message) } finally { setOcupado(false) }
          }}>{ocupado ? 'Montando…' : 'Montar com IA'}</button>
        </div>
      </>}
      <p className="rot">Criar formulário</p>
      <textarea className="largo" rows={5} value={colar} onChange={(e) => setColar(e.target.value)} placeholder={'Cole aqui a lista de perguntas, uma por linha. Exemplos:\nO local estava limpo?\nCondição do banheiro: Bom / Regular / Ruim\nQuantas pessoas atendidas'} />
      <div className="linha quebra">
        <button disabled={!colar.trim()} onClick={() => comecar(perguntasDoTexto(colar))}>Montar da lista colada</button>
        <label className="botao">Anexar PDF<input type="file" accept="application/pdf" hidden onChange={async (e) => {
          const a = e.target.files?.[0]; e.target.value = ''; if (!a) return
          setErro(''); setOcupado(true)
          try { const t = await textoDoPdf(a); const ps = perguntasDoTexto(t); if (!ps.length) throw new Error('Não achei perguntas no PDF (pode ser um PDF de imagem). Cole a lista ou digite.'); comecar(ps.slice(0, 80)); setNovo((n) => n && { ...n, nome: a.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ') }) } catch (x) { setErro((x as Error).message) } finally { setOcupado(false) }
        }} /></label>
        <button onClick={() => comecar()}>Digitar do zero</button>
      </div>
      {ocupado && <p className="dica">{fab ? 'Montando…' : 'Lendo o PDF…'}</p>}
      {aviso && <p className="ok">{aviso}</p>}
      {erro && <p className="erro">{erro}</p>}
    </div>
  )
}
