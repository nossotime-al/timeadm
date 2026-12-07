import { useEffect, useMemo, useRef, useState } from 'react'
import { get, ref, remove, set, update } from 'firebase/database'
import { AREAS, type AreaId } from './AreaSecretaria'
import { FormulariosCliente, useFormularios } from './Formularios'
import { CATALOGO, type ModeloFormulario, type Pergunta } from './formulariosCatalogo'
import { auth, carregarUsuarios, db, limpo, marcaDe, salvarCliente, traduzirErro, type Cliente, type Usuario } from './lib'
import { cancelou, pedirSenha } from './PedirSenha'

/*
 * Assistente do dono no Time ADM (dono 07/12, Modelo A "conversa ao lado"), com o CLAUDE (função assistenteAdm).
 * Esquerda: a tela do cliente (Dados do cliente, Área e ambientes, Formulários, Pessoas), editável à mão.
 * Direita: a conversa com o Claude (escrever, anexar foto ou PDF, Falar).
 * Tudo que muda (à mão ou pelo Claude) fica pintado (verde = novo, amarelo = mudou, vermelho = sai) e só é gravado
 * no "Salvar", com a senha de 6 dígitos. Vale SÓ para este cliente (dono 07/12): os outros clientes não mudam.
 */
const URL = 'https://us-central1-timeoperacao-eb6d2.cloudfunctions.net/assistenteAdm'
type CamposCli = { nome?: string; prefeitura?: string; marca_nome?: string; ibge_codigo?: string; area?: AreaId; ambientes?: string[] }
type MudForm = { acao: 'criar' | 'editar' | 'apagar'; f: ModeloFormulario }
type Rascunho = { cliente: CamposCli; formularios: Record<string, MudForm>; acessos: Record<string, boolean> }
export type Anexo = { mime: string; b64: string; nome: string }
type Msg = { papel: 'user' | 'assistant'; texto: string; anexos?: Anexo[]; erro?: boolean }
type PropostaIA = {
  cliente_id: string
  cliente: { [k in keyof CamposCli]: CamposCli[k] | null } | null
  formularios: { acao: MudForm['acao']; id: string; nome: string; descricao: string; local: 'endereco' | 'unidade'; foto: 'obrigatoria' | 'opcional'; cor: string; perguntas: Required<Pergunta>[] }[]
  acessos: { uid: string; formulario: string; liberar: boolean }[]
}
type Aba = 'dados' | 'area' | 'forms' | 'pessoas'
const VAZIO: Rascunho = { cliente: {}, formularios: {}, acessos: {} }
const nMud = (r: Rascunho) => Object.keys(r.cliente).length + Object.keys(r.formularios).length + Object.keys(r.acessos).length
const slugId = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40)
const corOk = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#475569')

export async function chamar(corpo: unknown): Promise<Record<string, unknown>> {
  const tk = await auth.currentUser?.getIdToken()
  const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify(corpo) })
  const j = await r.json().catch(() => ({})) as Record<string, unknown>
  if (!r.ok) throw new Error(String(j.erro || `O assistente não respondeu (${r.status}).`))
  return j
}

export const paraB64 = (b: Blob) => new Promise<string>((ok, nao) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] ?? ''); f.onerror = () => nao(f.error); f.readAsDataURL(b) })
/** Foto grande é reduzida (lado maior 1600 px, JPEG) antes de ir para o Claude. */
export async function fotoLeve(a: File): Promise<Anexo> {
  try {
    const bmp = await createImageBitmap(a)
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k)
    cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height)
    const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/jpeg', 0.85))
    if (blob) return { mime: 'image/jpeg', b64: await paraB64(blob), nome: a.name }
  } catch { /* usa o arquivo como veio */ }
  return { mime: a.type || 'image/jpeg', b64: await paraB64(a), nome: a.name }
}

/** Gravador WAV (16 kHz, mono): formato que o Gemini entende em qualquer navegador. Até 3 minutos. */
export type Gravacao = { parar: () => Promise<Blob | null> }
export async function gravar(): Promise<Gravacao> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const W = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  const ctx = new (W.AudioContext ?? W.webkitAudioContext!)()
  await ctx.resume()
  const fonte = ctx.createMediaStreamSource(stream)
  const proc = ctx.createScriptProcessor(4096, 1, 1)
  const partes: Float32Array[] = []
  proc.onaudioprocess = (e) => { partes.push(new Float32Array(e.inputBuffer.getChannelData(0))) }
  fonte.connect(proc); proc.connect(ctx.destination)
  return {
    parar: async () => {
      proc.disconnect(); fonte.disconnect(); stream.getTracks().forEach((t) => t.stop())
      const taxa = ctx.sampleRate; void ctx.close()
      const total = partes.reduce((n, p) => n + p.length, 0)
      if (!total) return null
      const alvo = 16000, passo = taxa / alvo, n = Math.min(Math.floor(total / passo), alvo * 180)
      const junto = new Float32Array(total); let o = 0
      for (const p of partes) { junto.set(p, o); o += p.length }
      const buf = new ArrayBuffer(44 + n * 2), d = new DataView(buf)
      const txt = (i: number, t: string) => { for (let k = 0; k < t.length; k++) d.setUint8(i + k, t.charCodeAt(k)) }
      txt(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); txt(8, 'WAVE'); txt(12, 'fmt '); d.setUint32(16, 16, true)
      d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, alvo, true); d.setUint32(28, alvo * 2, true)
      d.setUint16(32, 2, true); d.setUint16(34, 16, true); txt(36, 'data'); d.setUint32(40, n * 2, true)
      for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, junto[Math.floor(i * passo)])); d.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true) }
      return new Blob([buf], { type: 'audio/wav' })
    },
  }
}

/** Perguntas que vieram do Claude, limpas para o formato do app. */
function limparPerguntas(ps: Required<Pergunta>[]): Pergunta[] {
  const vistos = new Set<string>()
  return (ps ?? []).filter((p) => p && String(p.texto || '').trim()).map((p) => {
    let id = slugId(p.id || p.texto) || 'p'; while (vistos.has(id)) id += '_2'; vistos.add(id)
    const tipo = ['sim_nao', 'escolha', 'varias', 'numero', 'texto'].includes(p.tipo) ? p.tipo : 'texto'
    const opcoes = tipo === 'sim_nao' ? ['Sim', 'Não'] : (p.opcoes ?? []).map(String).filter(Boolean)
    return limpo({
      id, texto: String(p.texto).trim(), tipo,
      ...((tipo === 'escolha' || tipo === 'varias' || tipo === 'sim_nao') ? { opcoes } : {}),
      ...(p.ruim?.length ? { ruim: p.ruim.filter((x) => opcoes.includes(x)) } : {}),
      ...(p.indice ? { indice: true } : {}), ...(p.opcional ? { opcional: true } : {}),
    }) as Pergunta
  })
}

export function Assistente({ c, fechar, aoMudar }: { c: Cliente; todos: Cliente[]; fechar: () => void; aoMudar: (c: Cliente) => void }) {
  const forms = useFormularios(c)
  const [cfgArea, setCfgArea] = useState<{ area?: AreaId; ambientes?: string[] }>({})
  const [pessoas, setPessoas] = useState<Usuario[]>([])
  const [aba, setAba] = useState<Aba>('forms')
  const [lado, setLado] = useState<'cliente' | 'conversa'>('conversa')
  const [r, setR] = useState<Rascunho>(VAZIO)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [texto, setTexto] = useState('')
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [pensando, setPensando] = useState(false)
  const [gravando, setGravando] = useState(false)
  const [ouvindo, setOuvindo] = useState(false)
  const [maoForms, setMaoForms] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [salvando, setSalvando] = useState(false)
  const rec = useRef<Gravacao | null>(null)
  const fim = useRef<HTMLDivElement>(null)

  async function recarregar() {
    const [a, b] = await Promise.all([get(ref(db, `orgaos/${c.id}/config/area`)), get(ref(db, `orgaos/${c.id}/config/ambientes`))])
    setCfgArea({ area: (a.val() as AreaId | null) ?? c.area, ambientes: (b.val() as string[] | null) ?? c.ambientes })
    setPessoas((await carregarUsuarios(c.id)).filter((p) => p.ativo !== false))
  }
  useEffect(() => { void recarregar().catch(() => undefined) }, [c.id])
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }) }, [msgs.length, pensando])
  useEffect(() => () => { void rec.current?.parar() }, [])

  const area: AreaId = r.cliente.area ?? cfgArea.area ?? c.area ?? 'educacao'
  const ambAtuais = cfgArea.ambientes?.length ? cfgArea.ambientes : AREAS.find((x) => x.id === (cfgArea.area ?? c.area ?? 'educacao'))?.ambientes ?? []
  const ambientes = r.cliente.ambientes ?? ambAtuais
  const proprios = useMemo(() => new Set(forms.filter((f) => f.proprio).map((f) => f.id)), [forms])
  const todosForms = useMemo(() => {
    const l = forms.map((f) => ({ f: r.formularios[f.id]?.acao === 'editar' ? r.formularios[f.id].f : f, mud: r.formularios[f.id]?.acao }))
    for (const m of Object.values(r.formularios)) if (m.acao === 'criar') l.push({ f: m.f, mud: 'criar' })
    return l
  }, [forms, r.formularios])
  const atualCli: Required<Omit<CamposCli, 'area' | 'ambientes'>> = { nome: c.nome, prefeitura: c.prefeitura ?? '', marca_nome: marcaDe(c), ibge_codigo: c.ibge_codigo ?? '' }

  /* ---------------- mudanças à mão */
  const mudarCampo = (k: keyof typeof atualCli, v: string) => setR((x) => {
    const cl = { ...x.cliente }
    if (v === atualCli[k]) delete cl[k]; else cl[k] = v
    return { ...x, cliente: cl }
  })
  const mudarArea = (a: AreaId) => setR((x) => {
    const cl = { ...x.cliente }
    if (a === (cfgArea.area ?? c.area)) delete cl.area; else cl.area = a
    return { ...x, cliente: cl }
  })
  const mudarAmb = (l: string[]) => setR((x) => {
    const cl = { ...x.cliente }
    if (l.join('|') === ambAtuais.join('|')) delete cl.ambientes; else cl.ambientes = l
    return { ...x, cliente: cl }
  })
  const acessoDe = (u: Usuario, f: string) => { const k = `${u.uid}|${f}`; return k in r.acessos ? r.acessos[k] : !!u.formularios?.[f] }
  const mudarAcesso = (u: Usuario, f: string, v: boolean) => setR((x) => {
    const a = { ...x.acessos }; const k = `${u.uid}|${f}`
    if (v === !!u.formularios?.[f]) delete a[k]; else a[k] = v
    return { ...x, acessos: a }
  })
  const tirarForm = (id: string) => setR((x) => { const f = { ...x.formularios }; delete f[id]; return { ...x, formularios: f } })

  /* ---------------- proposta do Claude entra no rascunho (só deste cliente) */
  function aplicarProposta(p: PropostaIA) {
    if (p.cliente_id !== c.id) return
    const irPara: Aba = p.formularios?.length ? 'forms' : p.acessos?.length ? 'pessoas' : (p.cliente?.area || p.cliente?.ambientes?.length) ? 'area' : 'dados'
    setR((x) => {
      const n: Rascunho = { cliente: { ...x.cliente }, formularios: { ...x.formularios }, acessos: { ...x.acessos } }
      if (p.cliente) {
        for (const k of ['nome', 'prefeitura', 'marca_nome', 'ibge_codigo'] as const) {
          const v = p.cliente[k]; if (typeof v === 'string' && v.trim() && v.trim() !== atualCli[k]) { n.cliente[k] = v.trim() }
        }
        if (p.cliente.area && AREAS.some((a) => a.id === p.cliente!.area)) { n.cliente.area = p.cliente.area }
        if (Array.isArray(p.cliente.ambientes) && p.cliente.ambientes.length) { n.cliente.ambientes = p.cliente.ambientes.map(String).filter(Boolean) }
      }
      for (const f of p.formularios ?? []) {
        if (f.acao === 'apagar' || f.acao === 'editar') {
          if (!forms.some((x) => x.id === f.id)) continue
          const base = forms.find((x) => x.id === f.id)!
          n.formularios[f.id] = f.acao === 'apagar' ? { acao: 'apagar', f: base }
            : { acao: 'editar', f: { ...base, nome: f.nome || base.nome, descricao: f.descricao, local: f.local, foto: f.foto, cor: corOk(f.cor), perguntas: limparPerguntas(f.perguntas) } }
        } else {
          let id = `p_${slugId(f.id.replace(/^p_/, '') || f.nome)}`
          if (proprios.has(id) || CATALOGO.some((x) => x.id === id) || (n.formularios[id] && n.formularios[id].acao !== 'criar')) id += '_' + Date.now().toString(36)
          n.formularios[id] = { acao: 'criar', f: { id, nome: f.nome, descricao: f.descricao, area: 'todas', local: f.local, foto: f.foto, cor: corOk(f.cor), perguntas: limparPerguntas(f.perguntas), proprio: true } }
        }
      }
      for (const a of p.acessos ?? []) {
        const u = pessoas.find((x) => x.uid === a.uid)
        const existe = forms.some((x) => x.id === a.formulario) || n.formularios[a.formulario]?.acao === 'criar'
        if (!u || !existe) continue
        const k = `${u.uid}|${a.formulario}`
        if (a.liberar === !!u.formularios?.[a.formulario]) delete n.acessos[k]; else n.acessos[k] = a.liberar
      }
      return n
    })
    setAba(irPara); setLado('cliente')
  }

  /* ---------------- conversa */
  async function enviar() {
    const t = texto.trim()
    if ((!t && !anexos.length) || pensando) return
    const nova: Msg = { papel: 'user', texto: t, ...(anexos.length ? { anexos } : {}) }
    const hist = [...msgs.filter((m) => !m.erro), nova]
    setMsgs([...msgs, nova]); setTexto(''); setAnexos([]); setErro(''); setPensando(true)
    const tela = {
      cliente: { ...atualCli, modelo: c.modelo, area: cfgArea.area ?? c.area ?? null, ambientes: ambAtuais },
      formularios: forms.map((f) => ({ id: f.id, nome: f.nome, proprio: !!f.proprio, pronto_editado: !!f.editado, local: f.local, foto: f.foto ?? 'obrigatoria', descricao: f.descricao ?? '', perguntas: f.perguntas })),
      pessoas: pessoas.map((p) => ({ uid: p.uid, nome: p.nome || p.email, funcao: p.role, formularios: Object.keys(p.formularios ?? {}) })),
      mudancas_ainda_nao_salvas: r,
    }
    try {
      const j = await chamar({ tipo: 'conversar', cliente_id: c.id, tela, mensagens: hist.map((m) => ({ papel: m.papel, texto: m.texto, anexos: m.anexos })) })
      setMsgs((l) => [...l, { papel: 'assistant', texto: String(j.texto || 'Pronto.') }])
      if (j.proposta) aplicarProposta(j.proposta as PropostaIA)
    } catch (x) {
      setMsgs((l) => [...l, { papel: 'assistant', texto: (x as Error).message, erro: true }])
    } finally { setPensando(false) }
  }
  async function anexar(lista: FileList | null, tipo: 'foto' | 'pdf') {
    setErro('')
    for (const a of Array.from(lista ?? []).slice(0, 6)) {
      if (a.size > 10 * 1024 * 1024 && tipo === 'pdf') { setErro(`"${a.name}" passa de 10 MB.`); continue }
      try { const x = tipo === 'foto' ? await fotoLeve(a) : { mime: 'application/pdf', b64: await paraB64(a), nome: a.name }; setAnexos((l) => [...l, x]) } catch { setErro(`Não deu para ler "${a.name}".`) }
    }
  }
  async function falar() {
    setErro('')
    if (gravando) {
      setGravando(false)
      const g = rec.current; rec.current = null
      const blob = g ? await g.parar() : null
      if (!blob) return
      setOuvindo(true)
      try {
        const j = await chamar({ tipo: 'transcrever', audio: { mime: 'audio/wav', b64: await paraB64(blob) } })
        const t = String(j.texto || '').trim()
        if (!t) setErro('Não entendi a fala. Tente de novo mais perto do microfone.')
        else setTexto((v) => (v ? v + ' ' : '') + t) // o dono confere o texto antes de enviar
      } catch (x) { setErro((x as Error).message) } finally { setOuvindo(false) }
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) return setErro('Este navegador não liberou o microfone.')
    try { rec.current = await gravar(); setGravando(true) } catch (x) {
      const n = (x as { name?: string }).name
      setErro(n === 'NotAllowedError' ? 'O microfone está bloqueado para o timeadm.site. Libere no cadeado ao lado do endereço e tente de novo.' : 'Não deu para abrir o microfone.')
    }
  }

  /* ---------------- salvar (com senha), só neste cliente */
  async function salvar() {
    setErro(''); setOk('')
    const n = nMud(r)
    if (!n) return
    try { await pedirSenha(`Salvar ${n} mudança(s) em ${c.nome}. Os outros clientes não mudam.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setSalvando(true)
    try {
      const cl = r.cliente
      if (Object.keys(cl).length) {
        if (cl.nome !== undefined && cl.nome.trim().length < 3) throw new Error('O nome do cliente ficou curto demais.')
        if (cl.ibge_codigo && ![2, 7].includes(cl.ibge_codigo.replace(/\D/g, '').length)) throw new Error('O código IBGE tem 7 números (cidade) ou 2 (estado).')
        const novo: Cliente = {
          ...c,
          ...(cl.nome !== undefined ? { nome: cl.nome.trim() } : {}),
          ...(cl.prefeitura !== undefined ? { prefeitura: cl.prefeitura.trim() || undefined } : {}),
          ...(cl.marca_nome !== undefined ? { marca_nome: cl.marca_nome.trim() || undefined } : {}),
          ...(cl.ibge_codigo !== undefined ? { ibge_codigo: cl.ibge_codigo.replace(/\D/g, '') || undefined } : {}),
          ...(cl.area ? { area: cl.area, cor: AREAS.find((a) => a.id === cl.area)!.cor } : {}),
          ...(cl.ambientes ? { ambientes: cl.ambientes.map((x) => x.trim()).filter(Boolean) } : {}),
        }
        await salvarCliente(novo)
        aoMudar(novo)
      }
      for (const [id, m] of Object.entries(r.formularios)) {
        const caminho = `orgaos/${c.id}/formularios_modelos/${id}`
        // pronto do catálogo: tirar = oculto neste cliente; próprio: apaga
        if (m.acao === 'apagar') { if (CATALOGO.some((x) => x.id === id)) await set(ref(db, caminho), { oculto: true, nome: m.f.nome, em: Date.now() }); else await remove(ref(db, caminho)); continue }
        if (!m.f.nome.trim() || !m.f.perguntas.length) throw new Error(`O formulário "${m.f.nome || id}" precisa de nome e perguntas.`)
        const { proprio: _p, editado: _e, oculto: _o, ...f } = m.f
        await set(ref(db, caminho), limpo({ ...f, id, area: CATALOGO.some((x) => x.id === id) ? f.area : 'todas', criado_em: f.criado_em ?? Date.now() }))
      }
      const acessos: Record<string, true | null> = {}
      for (const [k, v] of Object.entries(r.acessos)) {
        const [uid, f] = k.split('|')
        if (pessoas.some((p) => p.uid === uid)) acessos[`orgaos/${c.id}/usuarios/${uid}/formularios/${f}`] = v ? true : null
      }
      if (Object.keys(acessos).length) await update(ref(db), acessos)
      setR(VAZIO); setOk(`${n} mudança(s) salvas em ${c.nome}.`)
      await recarregar()
    } catch (x) { setErro(traduzirErro(x)) } finally { setSalvando(false) }
  }

  const n = nMud(r)
  const classe = (mudou: boolean) => (mudou ? ' as-muda' : '')
  const nomeForm = (id: string) => todosForms.find((x) => x.f.id === id)?.f.nome ?? id

  return (
    <div className="as-fundo" role="dialog" aria-modal="true" aria-label={`Assistente Claude · ${c.nome}`}>
      <header className="as-topo">
        <span><b>nossotime<i>.</i> ADM</b> <small>· {c.nome} · Assistente Claude</small></span>
        <span className="as-trocar">
          <button className={lado === 'cliente' ? 'on' : ''} onClick={() => setLado('cliente')}>Cliente{n ? ` (${n})` : ''}</button>
          <button className={lado === 'conversa' ? 'on' : ''} onClick={() => setLado('conversa')}>Conversa</button>
        </span>
        <button className="quieto as-fechar" onClick={() => { if (!n || confirm('Fechar sem salvar? As mudanças pintadas serão descartadas.')) fechar() }}>Fechar</button>
      </header>
      <div className={'as-corpo ver-' + lado}>
        <section className="as-cliente">
          <nav className="as-abas">
            {([['dados', 'Dados do cliente'], ['area', 'Área e ambientes'], ['forms', 'Formulários'], ['pessoas', 'Pessoas']] as [Aba, string][]).map(([k, t]) => (
              <button key={k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{t}</button>
            ))}
          </nav>
          <div className="as-conteudo">
            {aba === 'dados' && (
              <div className="as-cart">
                {([['nome', 'Nome do cliente'], ['prefeitura', c.modelo === 'governo' ? 'Governo' : 'Prefeitura'], ['marca_nome', 'Nome junto da marca ("Nosso Time …")'], ['ibge_codigo', 'Código IBGE (7 números cidade, 2 estado)']] as [keyof typeof atualCli, string][]).map(([k, t]) => (
                  <label key={k} className={'as-campo' + classe(k in r.cliente)}>
                    <span className="rot">{t}{k in r.cliente && <em> · antes: {atualCli[k] || 'vazio'}</em>}</span>
                    <input value={r.cliente[k] ?? atualCli[k]} onChange={(e) => mudarCampo(k, e.target.value)} />
                  </label>
                ))}
                <p className="dica">O endereço interno ({c.id}) não muda.</p>
              </div>
            )}
            {aba === 'area' && (
              <div className="as-cart">
                <p className="rot">Área{r.cliente.area && <em> · antes: {AREAS.find((a) => a.id === (cfgArea.area ?? c.area))?.nome ?? 'sem área'}</em>}</p>
                <div className="chips">{AREAS.map((a) => <button key={a.id} className={'chip' + (area === a.id ? ' on' : '') + (r.cliente.area === a.id ? ' as-muda' : '')} onClick={() => mudarArea(a.id)}>{a.nome}</button>)}</div>
                <p className="rot">Ambientes da vistoria</p>
                {ambientes.map((x, i) => (
                  <div key={i} className={'as-amb' + (ambAtuais.includes(x) ? '' : ' as-nova')}>
                    <input value={x} onChange={(e) => mudarAmb(ambientes.map((y, j) => (j === i ? e.target.value : y)))} />
                    <button className="quieto" onClick={() => mudarAmb(ambientes.filter((_, j) => j !== i))}>Tirar</button>
                  </div>
                ))}
                {ambAtuais.filter((x) => !ambientes.includes(x)).map((x) => <div key={x} className="as-amb as-sai"><span>{x}</span><button className="quieto" onClick={() => mudarAmb([...ambientes, x])}>Voltar</button></div>)}
                <button onClick={() => mudarAmb([...ambientes, 'Ambiente novo'])}>+ Ambiente</button>
              </div>
            )}
            {aba === 'forms' && (maoForms
              ? <><button className="quieto" onClick={() => setMaoForms(false)}>Voltar à lista do assistente</button><FormulariosCliente c={c} /></>
              : <>
                {todosForms.map(({ f, mud }) => (
                  <div key={f.id} className={'as-cart as-form' + (mud === 'criar' ? ' as-nova' : mud === 'editar' ? ' as-muda' : mud === 'apagar' ? ' as-sai' : '')} style={{ borderLeftColor: f.cor }}>
                    <div className="as-form-topo">
                      <b>{f.nome}</b>
                      <small>{mud === 'criar' ? 'novo, do assistente' : mud === 'editar' ? 'mudado' : mud === 'apagar' ? 'vai ser apagado' : f.proprio ? 'próprio' : 'pronto'} · {f.perguntas.length} perguntas · {f.local === 'unidade' ? 'numa unidade' : 'num endereço'} · {f.foto === 'opcional' ? 'foto se quiser' : 'foto obrigatória'}</small>
                      {mud && <button className="quieto" onClick={() => tirarForm(f.id)}>Desfazer</button>}
                    </div>
                    {(mud === 'criar' || mud === 'editar') && f.perguntas.map((p) => (
                      <div key={p.id} className="as-perg"><span>{p.texto}</span><em>{p.tipo === 'sim_nao' ? 'Sim / Não' : p.tipo === 'numero' ? 'Número' : p.tipo === 'texto' ? 'Texto' : (p.opcoes ?? []).join(' / ')}{p.ruim?.length ? ` · ruim = ${p.ruim.join(', ')}` : ''}</em></div>
                    ))}
                  </div>
                ))}
                <button onClick={() => setMaoForms(true)}>Criar ou editar à mão</button>
              </>)}
            {aba === 'pessoas' && (
              <div className="as-cart">
                {!pessoas.length && <p className="dica">Ninguém no Time em Campo deste cliente ainda.</p>}
                {pessoas.map((u) => (
                  <details key={u.uid} className="as-pessoa" open={Object.keys(r.acessos).some((k) => k.startsWith(u.uid + '|'))}>
                    <summary><b>{u.nome || u.email}</b> <small>{u.role === 'adm_operacao' ? 'ADM (vê todos)' : `${Object.keys(u.formularios ?? {}).length} formulário(s)`}</small></summary>
                    {u.role !== 'adm_operacao' && todosForms.filter((x) => x.mud !== 'apagar').map(({ f }) => {
                      const k = `${u.uid}|${f.id}`
                      return (
                        <label key={f.id} className={'interruptor' + (k in r.acessos ? (r.acessos[k] ? ' as-nova' : ' as-sai') : '')}>
                          <input type="checkbox" checked={acessoDe(u, f.id)} onChange={(e) => mudarAcesso(u, f.id, e.target.checked)} /><span>{f.nome}</span>
                        </label>
                      )
                    })}
                  </details>
                ))}
              </div>
            )}
          </div>
          <footer className={'as-salvar' + (n ? ' tem' : '')}>
            {n ? <span><b>{n} mudança(s)</b> ainda não salvas. Verde = novo, amarelo = mudou, vermelho = sai.</span> : <span className="dica">Nada para salvar. Peça ao Claude ou mude à mão.</span>}
            {Object.keys(r.acessos).length > 0 && <small className="dica">{Object.entries(r.acessos).map(([k, v]) => `${pessoas.find((p) => p.uid === k.split('|')[0])?.nome ?? ''}: ${v ? 'libera' : 'tira'} ${nomeForm(k.split('|')[1])}`).join(' · ')}</small>}
            <span className="linha">
              <button className="primario as-verde" disabled={!n || salvando} onClick={() => void salvar()}>{salvando ? 'Salvando…' : 'Salvar'}</button>
              <button className="quieto" disabled={!n || salvando} onClick={() => { if (confirm('Descartar todas as mudanças pintadas?')) setR(VAZIO) }}>Descartar</button>
            </span>
            {erro && <p className="erro">{erro}</p>}
            {ok && <p className="ok-txt">{ok}</p>}
          </footer>
        </section>

        <section className="as-conversa">
          <div className="as-msgs">
            {!msgs.length && (
              <div className="as-msg ia"><span className="nome">Claude</span>Olá. Diga o que quer mudar em <b>{c.nome}</b>. Exemplos: "crie um formulário de visita à feira livre com foto", "acrescente o ambiente Brinquedoteca", "libere o formulário da dengue para a Maria". Pode anexar foto ou PDF de uma ficha de papel. Nada é salvo antes do seu Salvar com a senha.</div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={'as-msg ' + (m.papel === 'user' ? 'eu' : 'ia') + (m.erro ? ' erro' : '')}>
                {m.papel === 'assistant' && <span className="nome">Claude</span>}
                {m.anexos?.length ? <span className="as-anexos">{m.anexos.map((a, j) => <i key={j}>{a.mime === 'application/pdf' ? 'PDF' : 'Foto'}: {a.nome}</i>)}</span> : null}
                {m.texto}
              </div>
            ))}
            {pensando && <div className="as-msg ia"><span className="nome">Claude</span>Pensando…</div>}
            <div ref={fim} />
          </div>
          {anexos.length > 0 && <div className="as-anexos fila">{anexos.map((a, i) => <i key={i}>{a.mime === 'application/pdf' ? 'PDF' : 'Foto'}: {a.nome} <button className="quieto" aria-label="Tirar anexo" onClick={() => setAnexos((l) => l.filter((_, j) => j !== i))}>x</button></i>)}</div>}
          {gravando && <p className="as-gravando">Gravando… fale e toque em Parar.</p>}
          {ouvindo && <p className="dica">Transformando a fala em texto…</p>}
          <div className="as-entrada">
            <textarea rows={2} value={texto} placeholder="Peça ao Claude…" onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar() } }} />
            <div className="as-botoes">
              <label className="botao" title="Anexar foto">Foto<input type="file" accept="image/*" multiple hidden onChange={(e) => { void anexar(e.target.files, 'foto'); e.target.value = '' }} /></label>
              <label className="botao" title="Anexar PDF">PDF<input type="file" accept="application/pdf" multiple hidden onChange={(e) => { void anexar(e.target.files, 'pdf'); e.target.value = '' }} /></label>
              <button className={gravando ? 'as-gravando-bt' : ''} disabled={ouvindo} onClick={() => void falar()}>{gravando ? 'Parar' : 'Falar'}</button>
              <button className="primario" disabled={pensando || (!texto.trim() && !anexos.length)} onClick={() => void enviar()}>Enviar</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
