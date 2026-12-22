import { useEffect, useRef, useState } from 'react'
import { Ic } from './icones'
import { AREAS, ProntoEPrevia, type AreaId } from './AreaSecretaria'
import { chamar, fotoLeve, gravar, paraB64, type Anexo, type Gravacao } from './Assistente'
import { cancelou, pedirSenha } from './PedirSenha'
import {
  MODELOS, auth, chefeDe, criarSetorNT, ehDono, enviarLogo, existeOrgao, garantirGabinete, instituicaoDe, marcaDe, mesmaInstituicao, nomeDaMarca, salvarCliente, slug, traduzirErro,
  type Cliente, type ModeloId,
} from './lib'

/*
 * Novo cliente (dono 07/12): tudo numa tela só.
 * - Criar com o assistente (Claude): pedido escrito, foto, PDF (organograma, lei de estrutura) ou fala. Ele preenche a tela; nada é
 *   criado sem o dono conferir e digitar a senha.
 * - Prefeitura ou Governo: marca VÁRIAS secretarias e cria todas de uma vez, junto com o Gabinete do Prefeito/Governador.
 * - Cada secretaria: nome, área, ambientes e setores (B3-13: setores do organograma, só os marcados ficam ativos), tudo editável.
 * - Dono 08/12: "Nova secretaria" dentro de uma prefeitura/governo que já existe (instituicao): a prefeitura, a marca e a logo
 *   vêm dela, e a área não é obrigatória ("Outra área" serve para qualquer secretaria).
 */
type Linha = { k: number; marcada: boolean; nome: string; area: AreaId; ambientes: string[] | null; setores: { nome: string; ativo: boolean }[]; aberta?: boolean }
type Msg = { papel: 'user' | 'assistant'; texto: string; anexos?: Anexo[] }
type ClienteIA = { modelo: ModeloId; prefeitura: string; marca_nome: string; secretarias: { nome: string; area: AreaId; ambientes: string[]; setores: string[] }[] }
let seq = 1
const nomePadrao = (modelo: ModeloId, a: AreaId, lugar: string) => {
  const n = AREAS.find((x) => x.id === a)!.nome
  const de = a === 'saude' || a === 'educacao' ? (modelo === 'governo' ? 'da' : 'de') : 'de'
  return modelo === 'governo' ? `Secretaria de Estado ${de} ${n}` : `Secretaria Municipal ${de} ${n}${lugar ? ` de ${lugar}` : ''}`
}
const linhaVazia = (): Linha => ({ k: seq++, marcada: true, nome: '', area: 'outra', ambientes: null, setores: [] })
const linhasPadrao = (modelo: ModeloId, lugar: string): Linha[] => AREAS.filter((a) => a.id !== 'outra').map((a) => ({ k: seq++, marcada: false, nome: nomePadrao(modelo, a.id, lugar), area: a.id, ambientes: null, setores: [] }))

export function NovoCliente({ modeloInicial, clientes, fechar, instituicao, dentroDe }: { modeloInicial: ModeloId; clientes: Cliente[]; fechar: (criados?: Cliente[]) => void; instituicao?: Cliente; dentroDe?: (c: Cliente) => void }) {
  // dono 22/12: primeiro passo do Novo cliente — cliente novo ou dentro de um cliente já ativo
  const [jeito, setJeito] = useState<'' | 'novo' | 'dentro'>('')
  // dono 22/12: ao criar, escolher se o cliente entra como Ativo ou Implantando
  const [situacao, setSituacao] = useState<'ativo' | 'implantando'>('implantando')
  const inst = instituicao && instituicao.modelo !== 'secretaria' ? instituicao : undefined
  const [modelo, setModelo] = useState<ModeloId>(inst?.modelo ?? modeloInicial)
  const grupo = modelo !== 'secretaria'
  const [prefeitura, setPrefeitura] = useState(inst?.prefeitura ?? '')
  const [marca, setMarca] = useState(inst ? marcaDe(inst) : '')
  const lugar = (marca.trim() || nomeDaMarca(prefeitura)).trim()
  const [linhas, setLinhas] = useState<Linha[]>(() => inst || modeloInicial === 'secretaria' ? [linhaVazia()] : linhasPadrao(modeloInicial, ''))
  const [mexeuNomes, setMexeuNomes] = useState(Boolean(inst))
  const daInst = inst ? clientes.filter((c) => mesmaInstituicao(c, inst)) : []
  const [logo, setLogo] = useState<File | null>(null)
  const [erro, setErro] = useState('')
  const [passo, setPasso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const m = MODELOS.find((x) => x.id === modelo)!
  const prefeituras = [...new Set(clientes.map((c) => c.prefeitura).filter(Boolean) as string[])]
  const existentes = new Set((inst ? daInst : clientes.filter((c) => grupo && c.prefeitura?.trim().toLowerCase() === prefeitura.trim().toLowerCase())).map((c) => c.nome.trim().toLowerCase()))
  const jaTemGabinete = inst ? daInst.some((c) => c.gabinete) : clientes.some((c) => c.gabinete && c.prefeitura?.trim().toLowerCase() === prefeitura.trim().toLowerCase())

  // nomes padrão acompanham o nome do lugar até o dono mexer neles
  useEffect(() => { if (grupo && !mexeuNomes) setLinhas((l) => l.map((x) => ({ ...x, nome: nomePadrao(modelo, x.area, lugar) }))) }, [lugar, modelo])

  function trocarModelo(n: ModeloId) {
    setModelo(n); setMexeuNomes(false)
    setLinhas(n === 'secretaria' ? [linhaVazia()] : linhasPadrao(n, lugar))
  }
  const mudar = (k: number, p: Partial<Linha>) => setLinhas((l) => l.map((x) => (x.k === k ? { ...x, ...p } : x)))
  const marcadas = linhas.filter((x) => x.marcada && x.nome.trim())

  /** O assistente preencheu: troca o que está na tela (o dono confere antes de criar). */
  function preencher(c: ClienteIA) {
    // dentro de uma prefeitura que já existe, a prefeitura e a marca não mudam: só entram as secretarias
    if (!inst) { setModelo(c.modelo); setPrefeitura(c.prefeitura || ''); setMarca(c.marca_nome || '') }
    setMexeuNomes(true)
    const l = c.secretarias.map((s) => ({ k: seq++, marcada: true, nome: s.nome, area: s.area, ambientes: s.ambientes?.length ? s.ambientes : null, setores: (s.setores ?? []).map((n) => ({ nome: n, ativo: true })) }))
    setLinhas(l.length ? l : inst || c.modelo === 'secretaria' ? [linhaVazia()] : linhasPadrao(c.modelo, c.marca_nome))
  }

  async function criar() {
    setErro('')
    if (grupo && prefeitura.trim().length < 3) return setErro(modelo === 'governo' ? 'Escreva o governo.' : 'Escreva a prefeitura.')
    if (!marcadas.length) return setErro(grupo ? 'Marque pelo menos uma secretaria.' : 'Escreva o nome do cliente.')
    if (marcadas.some((x) => x.nome.trim().length < 3)) return setErro('Toda secretaria marcada precisa de nome.')
    const repetida = marcadas.find((x) => existentes.has(x.nome.trim().toLowerCase()))
    if (repetida) return setErro(`"${repetida.nome}" já existe nesta ${modelo === 'governo' ? 'instituição' : 'prefeitura'}. Desmarque ou mude o nome.`)
    const lista = marcadas.map((x) => x.nome.trim()).join(', ')
    try { await pedirSenha(grupo ? `Criar ${marcadas.length} ${marcadas.length === 1 ? 'secretaria' : 'secretarias'} em ${prefeitura.trim()}${jaTemGabinete ? '' : ' e o Gabinete'}: ${lista}.` : `Criar o cliente ${lista}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    const criados: Cliente[] = []
    try {
      let logoUrl = ''
      for (const [i, x] of marcadas.entries()) {
        setPasso(`Criando ${i + 1} de ${marcadas.length}: ${x.nome.trim()}`)
        const base = slug(grupo && lugar && !slug(x.nome).includes(slug(lugar)) ? `${x.nome} ${lugar}` : x.nome)
        let id = base, n = 2
        while (criados.some((c) => c.id === id) || await existeOrgao(id)) id = `${base.slice(0, 36)}-${n++}`
        const padrao = AREAS.find((a) => a.id === x.area)!
        const c: Cliente = {
          id, nome: x.nome.trim(), modelo, status: situacao, criado_em: Date.now(),
          modulos: Object.fromEntries(m.modulos.map((y) => [y, true])), prefeitura: grupo ? prefeitura.trim() : undefined,
          area: x.area, cor: padrao.cor, ...(x.ambientes && x.ambientes.join('|') !== padrao.ambientes.join('|') ? { ambientes: x.ambientes } : {}),
          ...(marca.trim() ? { marca_nome: marca.trim() } : {}),
          // entra na MESMA instituição da prefeitura escolhida (Maceió usa o identificador fixo prefeitura-maceio)
          ...(inst ? { instituicao: instituicaoDe(inst) } : {}),
        }
        if (logo && !logoUrl) logoUrl = await enviarLogo(c.id, logo)
        if (logoUrl) c.logo_url = logoUrl
        else if (inst?.logo_url) c.logo_url = inst.logo_url
        await salvarCliente(c)
        criados.push(c)
        if (c.modulos.nosso_time) for (const s of x.setores.filter((y) => y.ativo && y.nome.trim().length > 1)) await criarSetorNT(c, s.nome).catch(() => undefined)
      }
      if (grupo) {
        setPasso(`Criando o Gabinete do ${chefeDe(criados[0])}`)
        const g = await garantirGabinete(criados[0], clientes).catch(() => null)
        if (g) criados.push(g)
      }
      fechar(criados)
    } catch (x) {
      setErro(traduzirErro(x) + (criados.length ? ` (já criadas: ${criados.map((c) => c.nome).join(', ')})` : ''))
      setOcupado(false); setPasso('')
      if (criados.length) fechar(criados)
    }
  }

  if (!instituicao && dentroDe && jeito !== 'novo') {
    // só prefeituras e governos ativos (com a prefeitura/governo como dona das secretarias)
    const ativos = clientes.filter((c) => c.status !== 'suspenso' && c.modelo !== 'secretaria' && c.prefeitura)
    const grupos = [...new Map(ativos.map((c) => [instituicaoDe(c), c])).values()]
      .map((c) => ({ c, n: clientes.filter((x) => mesmaInstituicao(x, c)).length }))
      .sort((a, b) => (a.c.prefeitura ?? '').localeCompare(b.c.prefeitura ?? ''))
    return (
      <section className="painel form novo-cliente nc nc-jeito">
        <div className="nc-cab"><button className="ar-voltar" aria-label={jeito === 'dentro' ? 'Voltar' : 'Fechar novo cliente'} onClick={() => (jeito === 'dentro' ? setJeito('') : fechar())}><Ic n="back" t={20} /></button><div className="ar-cab-txt"><p className="ar-cap">Clientes · primeiro passo</p><h2>{jeito === 'dentro' ? 'Dentro de qual cliente?' : 'Novo cliente'}</h2></div></div>
        {jeito === '' && <>
          <p className="rot nc-rot"><span className="cv-num">01</span>O que você vai criar?</p>
          <div className="nc-jeitos">
            <button type="button" className="nc-jeito-op" onClick={() => setJeito('novo')}><Ic n="plus" t={22} /><span><b>Cliente novo</b><small>Uma prefeitura, um governo ou um órgão que ainda não está aqui</small></span></button>
            <button type="button" className="nc-jeito-op" disabled={!grupos.length} onClick={() => setJeito('dentro')}><Ic n="doc" t={22} /><span><b>Dentro de um cliente ativo</b><small>{grupos.length ? `Uma secretaria nova num dos ${grupos.length} clientes ativos` : 'Ainda não há prefeitura ou governo ativo'}</small></span></button>
          </div>
        </>}
        {jeito === 'dentro' && <div className="nc-jeitos">
          {grupos.map(({ c, n }) => (
            <button key={instituicaoDe(c)} type="button" className="nc-jeito-op" onClick={() => dentroDe(c)}><Ic n="doc" t={22} /><span><b>{c.prefeitura}</b><small>{n} {n === 1 ? 'órgão' : 'órgãos'}</small></span></button>
          ))}
        </div>}
      </section>
    )
  }

  return (
    <section className="painel form novo-cliente nc">
      <div className="nc-cab"><button className="ar-voltar" aria-label="Fechar novo cliente" onClick={() => fechar()}><Ic n="back" t={20} /></button><div className="ar-cab-txt"><p className="ar-cap">{inst ? 'Clientes · nova secretaria' : grupo ? `${modelo === 'governo' ? 'Governo' : 'Prefeitura'} · ${marcadas.length} ${marcadas.length === 1 ? 'secretaria' : 'secretarias'}` : 'Clientes'}</p><h2>{inst ? `Nova secretaria ${/^(prefeitura|governo)/i.test(inst.prefeitura ?? '') ? (/^governo/i.test(inst.prefeitura ?? '') ? 'no' : 'na') + ' ' + inst.prefeitura : 'em ' + (inst.prefeitura || marcaDe(inst))}` : 'Novo cliente'}</h2></div></div>
      {inst && <p className="dica">A secretaria entra {inst.modelo === 'governo' ? 'no governo' : 'na prefeitura'} que já existe ({daInst.length} {daInst.length === 1 ? 'órgão' : 'órgãos'}: {daInst.map((c) => c.nome).join(', ')}). Logo e nome da marca vêm de lá.</p>}
      {ehDono(auth.currentUser) && <CriarComAssistente preencher={preencher} emInst={Boolean(inst)} />}
      {!inst && <>
      <p className="rot nc-rot"><span className="cv-num">01</span>Instituição</p>
      <div className="chips filtros nc-modelo" role="group" aria-label="Modelo">{MODELOS.filter((x) => x.ativo).map((x) => (
        <button key={x.id} aria-pressed={modelo === x.id} className={'chip' + (modelo === x.id ? ' on' : '')} onClick={() => trocarModelo(x.id)}>{x.nome}</button>
      ))}</div>
      {grupo && (
        <>
          <p className="rot">{modelo === 'governo' ? 'Governo' : 'Prefeitura'}</p>
          <input value={prefeitura} onChange={(e) => setPrefeitura(e.target.value)} placeholder={modelo === 'governo' ? 'Ex.: Governo de Alagoas' : 'Ex.: Prefeitura de Arapiraca'} list="prefs" />
          <datalist id="prefs">{prefeituras.map((p) => <option key={p} value={p} />)}</datalist>
          {existentes.size > 0 && <p className="dica">Esta {modelo === 'governo' ? 'instituição' : 'prefeitura'} já existe: as secretarias marcadas entram nela.</p>}
        </>
      )}
      <p className="rot">Nome junto da marca ("Nosso Time …")</p>
      <input value={marca} onChange={(e) => setMarca(e.target.value)} placeholder={grupo ? `Ex.: ${nomeDaMarca(prefeitura) || 'Arapiraca'}` : 'Ex.: Arapiraca'} />
      </>}

      <p className="rot nc-rot">{!inst && <span className="cv-num">02</span>}{grupo && !inst ? `Secretarias · ${marcadas.length} de ${linhas.length}` : ''}{grupo && !inst ? <small> marque quantas quiser</small> : inst ? 'Secretarias novas (nome e área; a área pode ser "Outra área")' : grupo ? 'Secretarias que nascem agora (marque quantas quiser)' : 'Cliente'}</p>
      <div className="nc-linhas">
        {linhas.map((x) => {
          const ja = existentes.has(x.nome.trim().toLowerCase())
          const padrao = AREAS.find((a) => a.id === x.area)!
          return (
            <div key={x.k} className={'nc-linha' + (x.marcada ? ' on' : '')}>
              <div className="nc-topo">
                {grupo && <input type="checkbox" aria-label={'Criar ' + x.nome} checked={x.marcada} onChange={(e) => mudar(x.k, { marcada: e.target.checked })} />}
                <input className="nc-nome" value={x.nome} onChange={(e) => { setMexeuNomes(true); mudar(x.k, { nome: e.target.value, ...(x.marcada || !grupo ? {} : { marcada: true }) }) }} placeholder={grupo ? 'Nome da secretaria' : 'Ex.: SEMED Arapiraca'} />
                <select value={x.area} onChange={(e) => mudar(x.k, { area: e.target.value as AreaId, ambientes: null })} aria-label="Área">
                  {AREAS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                </select>
                <button className="quieto" onClick={() => mudar(x.k, { aberta: !x.aberta })}>{x.aberta ? 'Fechar' : 'Ambientes e setores'}</button>
                {((grupo && !inst) || linhas.length > 1) && <button className="quieto nc-tirar" aria-label={'Tirar ' + x.nome} onClick={() => setLinhas((l) => l.filter((y) => y.k !== x.k))}><Ic n="x" t={18} /></button>}
              </div>
              {ja && <p className="erro">Já existe nesta {modelo === 'governo' ? 'instituição' : 'prefeitura'}.</p>}
              <small className="dica">{padrao.sub}{x.ambientes ? ` · ${x.ambientes.length} ambientes (editados)` : ''}{x.setores.length ? ` · ${x.setores.filter((s) => s.ativo).length} de ${x.setores.length} setores ativos` : ''}</small>
              {x.aberta && (
                <div className="nc-detalhe">
                  <ProntoEPrevia area={x.area} ambientes={x.ambientes ?? padrao.ambientes} mudar={(l) => mudar(x.k, { ambientes: l })} marca={lugar || padrao.nome} temNT={m.modulos.includes('nosso_time')} />
                  {m.modulos.includes('nosso_time') && <Setores l={x.setores} mudar={(s) => mudar(x.k, { setores: s })} />}
                </div>
              )}
            </div>
          )
        })}
        {grupo && <button className="quieto nc-mais" onClick={() => setLinhas((l) => [...l, linhaVazia()])}><Ic n="plus" t={18} />{inst ? 'Mais uma secretaria' : 'Outra secretaria'}</button>}
        {grupo && <p className="dica">{jaTemGabinete ? `O Gabinete do ${modelo === 'governo' ? 'Governador' : 'Prefeito'} desta ${modelo === 'governo' ? 'instituição' : 'prefeitura'} já existe.` : `O Gabinete do ${modelo === 'governo' ? 'Governador' : 'Prefeito'} nasce junto, sozinho.`} Tudo pode ser editado ou apagado depois.</p>}
      </div>

      {!inst && <>
      <p className="rot nc-rot"><span className="cv-num">03</span>Brasão / logo oficial</p>
      <label className="botao nc-logo"><Ic n="palette" t={18} />{logo ? logo.name : 'Escolher imagem'}<input hidden type="file" accept="image/*" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} /></label>
      </>}
      <p className="rot nc-rot">Entra como</p>
      <div className="chips filtros nc-situacao" role="group" aria-label="Entra como">{([['ativo', 'Ativo'], ['implantando', 'Implantando']] as const).map(([v, t]) => (
        <button key={v} type="button" aria-pressed={situacao === v} className={'chip' + (situacao === v ? ' on' : '')} onClick={() => setSituacao(v)}>{t}</button>
      ))}</div>
      {erro && <p className="erro">{erro}</p>}
      {passo && <p className="ok-txt">{passo}</p>}
      <div className="aj-salvar nc-criar"><span><b>{grupo ? `${marcadas.length} ${marcadas.length === 1 ? 'secretaria' : 'secretarias'}${jaTemGabinete ? '' : ' + Gabinete'}` : 'Cliente novo'}</b><small>pede a sua senha de 6 dígitos</small></span>
      <button className="primario" disabled={ocupado || !marcadas.length} onClick={() => void criar()}>
        <Ic n="lock" t={18} />{ocupado ? 'Criando…' : grupo ? `Criar ${marcadas.length || ''} ${marcadas.length === 1 ? 'secretaria' : 'secretarias'}${jaTemGabinete ? '' : ' + Gabinete'}` : 'Criar cliente'}
      </button></div>
    </section>
  )
}

/** B3-13: setores do organograma. Só os marcados nascem ativos; dá para somar, renomear e tirar. */
function Setores({ l, mudar }: { l: { nome: string; ativo: boolean }[]; mudar: (l: { nome: string; ativo: boolean }[]) => void }) {
  const [novo, setNovo] = useState('')
  const somar = () => { const t = novo.trim(); if (t.length > 1 && !l.some((x) => x.nome.toLowerCase() === t.toLowerCase())) mudar([...l, { nome: t, ativo: true }]); setNovo('') }
  return (
    <div className="nc-setores">
      <p className="rot">Setores do Nosso Time (só os marcados ficam ativos)</p>
      {!l.length && <p className="dica">Nenhum setor. Some à mão ou mande o organograma em PDF para o assistente.</p>}
      {l.map((s, i) => (
        <label key={i} className="interruptor">
          <input type="checkbox" checked={s.ativo} onChange={(e) => mudar(l.map((x, j) => (j === i ? { ...x, ativo: e.target.checked } : x)))} />
          <input value={s.nome} onChange={(e) => mudar(l.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} />
          <button type="button" className="quieto" aria-label={'Tirar ' + s.nome} onClick={() => mudar(l.filter((_, j) => j !== i))}><Ic n="x" t={16} /></button>
        </label>
      ))}
      <div className="ar-somar"><input value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); somar() } }} placeholder="Novo setor" /><button type="button" onClick={somar}>Adicionar</button></div>
    </div>
  )
}

/** Caixa do assistente: escrever, anexar foto/PDF ou falar. A resposta preenche a tela de cima a baixo. */
function CriarComAssistente({ preencher, emInst }: { preencher: (c: ClienteIA) => void; emInst?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [texto, setTexto] = useState('')
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [pensando, setPensando] = useState(false)
  const [gravando, setGravando] = useState(false)
  const [erro, setErro] = useState('')
  const rec = useRef<Gravacao | null>(null)
  useEffect(() => () => { void rec.current?.parar() }, [])
  if (!aberto) return <button className="as-abrir largo" onClick={() => setAberto(true)}>{emInst ? 'Criar secretarias com o assistente (texto, foto, PDF ou fala)' : 'Criar com o assistente (texto, foto, PDF ou fala)'}</button>
  async function anexar(f: FileList | null, tipo: 'foto' | 'pdf') {
    for (const a of Array.from(f ?? [])) {
      try { const x = tipo === 'foto' ? await fotoLeve(a) : { mime: 'application/pdf', b64: await paraB64(a), nome: a.name }; setAnexos((l) => [...l, x]) } catch { setErro(`Não deu para ler "${a.name}".`) }
    }
  }
  async function falar() {
    setErro('')
    if (!gravando) { try { rec.current = await gravar(); setGravando(true) } catch { setErro('Não deu para usar o microfone.') } return }
    setGravando(false)
    const blob = await rec.current?.parar(); rec.current = null
    if (!blob) return
    try { const j = await chamar({ tipo: 'transcrever', audio: { mime: 'audio/wav', b64: await paraB64(blob) } }); setTexto((t) => (t ? t + ' ' : '') + String(j.texto || '')) } catch (x) { setErro(traduzirErro(x)) }
  }
  async function enviar() {
    if (!texto.trim() && !anexos.length) return
    const nova: Msg[] = [...msgs, { papel: 'user', texto: texto.trim(), anexos }]
    setMsgs(nova); setTexto(''); setAnexos([]); setPensando(true); setErro('')
    try {
      const j = await chamar({ tipo: 'novo_cliente', mensagens: nova })
      setMsgs([...nova, { papel: 'assistant', texto: String(j.texto || '') }])
      if (j.cliente) preencher(j.cliente as ClienteIA)
    } catch (x) { setErro(traduzirErro(x)); setMsgs(msgs) } finally { setPensando(false) }
  }
  return (
    <div className="nc-assistente">
      <p className="rot">Criar com o assistente</p>
      <p className="dica">{emInst ? 'Escreva quais secretarias quer criar (ex.: "Secretaria de Turismo e Secretaria de Cultura")' : 'Escreva o pedido (ex.: "Prefeitura de Arapiraca com Educação, Saúde e Obras")'} ou mande o organograma, a lei de estrutura ou uma foto. Ele preenche a tela abaixo; você confere, muda o que quiser e só então cria com a senha.</p>
      {msgs.map((x, i) => <p key={i} className={x.papel === 'user' ? 'nc-eu' : 'nc-ele'}>{x.texto || (x.anexos?.length ? x.anexos.map((a) => a.nome).join(', ') : '')}</p>)}
      {pensando && <p className="dica">Lendo…</p>}
      <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva o pedido" />
      {anexos.length > 0 && <div className="as-anexos fila">{anexos.map((a, i) => <i key={i}>{a.mime === 'application/pdf' ? 'PDF' : 'Foto'}: {a.nome} <button className="quieto" aria-label="Tirar anexo" onClick={() => setAnexos((l) => l.filter((_, j) => j !== i))}>x</button></i>)}</div>}
      <div className="linha">
        <label className="botao">Foto<input type="file" accept="image/*" multiple hidden onChange={(e) => { void anexar(e.target.files, 'foto'); e.target.value = '' }} /></label>
        <label className="botao">PDF<input type="file" accept="application/pdf" multiple hidden onChange={(e) => { void anexar(e.target.files, 'pdf'); e.target.value = '' }} /></label>
        <button className={gravando ? 'suspender' : ''} onClick={() => void falar()}>{gravando ? 'Parar' : 'Falar'}</button>
        <button className="primario" disabled={pensando || (!texto.trim() && !anexos.length)} onClick={() => void enviar()}>Preencher</button>
      </div>
      {erro && <p className="erro">{erro}</p>}
    </div>
  )
}
