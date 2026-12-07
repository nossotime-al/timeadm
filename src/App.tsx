import { AREAS, ListaAreas, ProntoEPrevia, areaPeloNome, type AreaId } from './AreaSecretaria'
import { Relatorios } from './Relatorios'
import { BarraComando, type AcaoComando } from './BarraComando'
import { ColunasFase } from './ColunasFase'
import { Insights } from './Insights'
import { Bento, Orbita, SeletorLayout, useLayoutAdm } from './Layouts'
import { useEffect, useRef, useState } from 'react'
import iconeNT from './icone-nt.svg'
import logoNT from './nossotime-logo.svg'
import { AvisoVersao, BotaoAtualizar, definirNumeros } from './Atualizar'
import { BotaoAparencia } from './Aparencia'
import { BotaoSuporte } from './Suporte'
import { AoVivo, Registro, Torre, type Area, type Foco } from './Torre'
import { Seletor } from './Seletor'
import { Arvore, CartoesGrupos, CartoesSecretarias, Caminho, Coluna, Funcoes, agrupar, grupoDe, nomeFuncao, useTela, useTelaGrande, type Grupo } from './TelaGrande'
import type { MultiFactorResolver, User } from 'firebase/auth'
import { TelaCodigo } from './DuasEtapas'
import { TelasPadrao } from './TelasPadrao'
import { LugarIbge } from './LugarIbge'
import { LimiteIa } from './LimiteIa'
import { UnidadesCnes, ehClienteSaude } from './UnidadesCnes'
import { EscolherFormularios, FormulariosCliente } from './Formularios'
import { EntrarConviteAdm, EquipeAdm } from './EquipeAdm'
import { temAcesso, tokenDoLink } from './equipeAdm'
import { celularDoLogin, confirmarLogin, mandarCodigoLogin } from './segundaEtapa'
import {
  MODELOS, MODULOS, nomeDaMarca, aoMudarSessao, apagarCliente, chefeDe, criarSetorNT, setoresNT, carregarApagados, restaurarCliente, dadosEquipe, rotuloModulos, apagarConvite, carregarClientes, corrigirMaceio, garantirGabinete, niveisGabinete, carregarConvites, criarConvite, NIVEIS_CONVITE,
  ehDono, enviarLogo, marcaDe, mesmaInstituicao, salvarLogoInstituicao, entrar, existeOrgao, redefinirSenha, revogarConvite, sair, salvarCliente, situacaoConvite, slug, traduzirErro,
  type Cliente, type ClienteApagado, type Convite, type ModeloId, type ModulosEquipe, type Status,
} from './lib'
import { importarSaude, ORGAO_SAUDE, type ConviteEquipe, type Resultado } from './importarSaude'
import { confirmarPin as confirmarPinDb, criarPin as criarPinDb, formatoPin, temPin as temPinDb } from './pin'
import { get, ref } from 'firebase/database'
import { auth, db } from './lib'
import { CaixasPin, JanelaSenha, cancelou, pedirSenha } from './PedirSenha'
import { Assistente } from './Assistente'
import { IaDosApps } from './IaDosApps'
const temPin = () => temPinDb(db, auth.currentUser?.uid ?? '')
const criarPin = (pin: string) => criarPinDb(db, auth.currentUser?.uid ?? '', pin)
const confirmarPin = (pin: string) => confirmarPinDb(db, auth.currentUser?.uid ?? '', pin)

/* Cartão do perfil: criar a senha de 6 dígitos (aparece no topo até o dono criar). */
function SenhaPin() {
  const [tem, setTem] = useState<boolean | null>(null)
  const [pin, setPin] = useState('')
  const [repete, setRepete] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { void temPin().then(setTem).catch(() => setTem(false)) }, [])
  if (tem === null) return null
  return (
    <section className="cartao-pin">
      <p className="secao">Senha de 6 dígitos</p>
      <p className="dica">{tem ? 'Pedida antes de apagar, suspender ou restaurar. Você pode trocar quando quiser.' : 'Crie agora. Ela é pedida antes de apagar, suspender ou restaurar. É diferente da senha de login.'}</p>
      <CaixasPin valor={pin} onChange={setPin} disabled={ocupado} />
      <p className="dica">Digite de novo para confirmar</p>
      <CaixasPin valor={repete} onChange={setRepete} disabled={ocupado} />
      {erro && <p className="erro">{erro}</p>}
      {ok && <p className="ok-txt">{ok}</p>}
      <button className="primario" disabled={ocupado || !formatoPin(pin) || !formatoPin(repete)} onClick={async () => {
        setErro(''); setOk('')
        if (pin !== repete) return setErro('As duas senhas não batem. Digite de novo.')
        setOcupado(true)
        try { await criarPin(pin); setTem(true); setPin(''); setRepete(''); setOk('Senha de 6 dígitos salva.') } catch (x) { setErro(x instanceof Error ? x.message : traduzirErro(x)) } finally { setOcupado(false) }
      }}>{tem ? 'Trocar senha de 6 dígitos' : 'Criar senha de 6 dígitos'}</button>
    </section>
  )
}

/*
 * Time ADM · Modelo 2 "Executivo claro" (escolhido pelo dono em 29/11).
 * Abas: Clientes, Modelos, Convites, Auditoria. Mínima digitação: quase tudo é toque.
 */
type Aba = 'clientes' | 'aovivo' | 'convites' | 'modelos' | 'relatorios' | 'registro' | 'ia'
const STATUS: Record<Status, { t: string; c: string }> = {
  ativo: { t: 'Ativo', c: 'st-ok' }, implantando: { t: 'Implantando', c: 'st-imp' }, suspenso: { t: 'Suspenso', c: 'st-sus' },
}
const quando = (ms?: number) => (ms ? new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '')

function Logo({ c, grande }: { c: Pick<Cliente, 'logo_url' | 'nome'>; grande?: boolean }) {
  return c.logo_url
    ? <img className={'logo-cli' + (grande ? ' g' : '')} src={c.logo_url} alt={'Brasão ' + c.nome} />
    : <div className={'logo-cli vazio' + (grande ? ' g' : '')} aria-hidden="true">🏛️</div>
}

/* ------------------------------------------------------------------ entrada (o dono e a equipe do Time ADM) */
function Entrar({ usuario }: { usuario: User | null }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [resolvedor, setResolvedor] = useState<MultiFactorResolver | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  if (usuario) return (
    <main className="entrada"><div className="cartao">
      <img className="marca" src={iconeNT} alt="Nosso Time" />
      <h1>Sem acesso</h1><p className="dica">Esta conta não tem acesso.</p>
      <button onClick={() => void sair()}>Sair</button>
    </div></main>
  )
  if (resolvedor) return (
    <main className="entrada">
      <TelaCodigo marca={<img className="logo-nt" src={logoNT} alt="Nosso Time" />} destino={celularDoLogin(resolvedor)} enviar={() => mandarCodigoLogin(resolvedor)}
        confirmar={(vid, c) => confirmarLogin(resolvedor, vid, c)} voltar={() => setResolvedor(null)} />
    </main>
  )
  return (
    <main className="entrada">
      <form className="cartao" onSubmit={async (e) => {
        e.preventDefault(); setErro(''); setOcupado(true)
        try { const r = await entrar(email, senha); if (r) setResolvedor(r) } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
      }}>
        <img className="logo-nt" src={logoNT} alt="Nosso Time" />
        <h1>ADM</h1>
        <label>E-mail<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Senha<input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required /></label>
        {erro && <p className="erro">{erro}</p>}
        {aviso && <p className="ok-txt">{aviso}</p>}
        <button className="primario" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
        <button type="button" className="link" onClick={async () => {
          if (!email.trim()) return setErro('Escreva o e-mail primeiro.')
          try { await redefinirSenha(email); setAviso('Se o e-mail estiver certo, o link de nova senha chegou na caixa de entrada.') } catch (x) { setErro(traduzirErro(x)) }
        }}>Esqueci a senha</button>
      </form>
    </main>
  )
}

/* ------------------------------------------------------------------ novo cliente a partir de modelo */
function NovoCliente({ modeloInicial, prefeituras, fechar }: { modeloInicial: ModeloId; prefeituras: string[]; fechar: (c?: Cliente) => void }) {
  const [modelo, setModelo] = useState<ModeloId>(modeloInicial)
  const [nome, setNome] = useState('')
  const [prefeitura, setPrefeitura] = useState('')
  const [id, setId] = useState('')
  const [mexeuId, setMexeuId] = useState(false)
  const [logo, setLogo] = useState<File | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const m = MODELOS.find((x) => x.id === modelo)!
  const idFinal = mexeuId ? id : slug(nome)
  const grupo = modelo === 'prefeitura' || modelo === 'governo'
  // B3-01: área da secretaria (Modelo B); vem do nome até o ADM escolher
  const [areaEsc, setAreaEsc] = useState<AreaId | null>(null)
  const area = areaEsc ?? areaPeloNome(nome)
  const [ambEd, setAmbEd] = useState<string[] | null>(null)
  const padraoAmb = AREAS.find((x) => x.id === area)!.ambientes
  const ambientes = ambEd ?? padraoAmb
  return (
    <section className="painel form novo-cliente">
      <div className="linha"><h2>Novo cliente</h2><button className="quieto" onClick={() => fechar()}>✕</button></div>
      <p className="rot">Modelo</p>
      <div className="chips">{MODELOS.map((x) => (
        <button key={x.id} disabled={!x.ativo} className={'chip' + (modelo === x.id ? ' on' : '')} onClick={() => setModelo(x.id)}>{x.nome}{!x.ativo && ' (futuro)'}</button>
      ))}</div>
      <p className="dica">{m.desc}</p>
      {grupo && (
        <>
          <p className="rot">{modelo === 'governo' ? 'Governo' : 'Prefeitura'}</p>
          <input value={prefeitura} onChange={(e) => setPrefeitura(e.target.value)} placeholder={modelo === 'governo' ? 'Ex.: Governo de Alagoas' : 'Ex.: Prefeitura de Maceió'} list="prefs" />
          <datalist id="prefs">{prefeituras.map((p) => <option key={p} value={p} />)}</datalist>
        </>
      )}
      <p className="rot">Área</p>
      <ListaAreas area={area} escolher={(a) => { setAreaEsc(a); setAmbEd(null) }} />
      <ProntoEPrevia area={area} ambientes={ambientes} mudar={setAmbEd} marca={grupo ? nomeDaMarca(prefeitura) : nomeDaMarca(nome)} temNT={m.modulos.includes('nosso_time')} />
      <p className="rot">{grupo ? 'Secretaria / órgão' : 'Nome do cliente'}</p>
      <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder={modelo === 'governo' ? 'Ex.: Secretaria de Estado da Educação' : modelo === 'prefeitura' ? 'Ex.: Secretaria de Saúde de Maceió' : 'Ex.: SEMED Arapiraca'} />
      <p className="rot">Endereço interno</p>
      <input value={idFinal} onChange={(e) => { setMexeuId(true); setId(slug(e.target.value)) }} />
      <p className="dica">Vai no link do convite (?orgao={idFinal || '…'}). Não muda depois.</p>
      <p className="rot">Brasão / logo oficial</p>
      <label className="botao">🖼️ {logo ? logo.name : 'Escolher imagem'}<input hidden type="file" accept="image/*" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} /></label>
      {erro && <p className="erro">{erro}</p>}
      <button className="primario" disabled={ocupado} onClick={async () => {
        setErro('')
        if (nome.trim().length < 3) return setErro('Escreva o nome.')
        if (grupo && prefeitura.trim().length < 3) return setErro(modelo === 'governo' ? 'Escreva o governo.' : 'Escreva a prefeitura.')
        if (idFinal.length < 3) return setErro('Endereço interno muito curto.')
        try { await pedirSenha(`Criar o cliente ${nome.trim()}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
        setOcupado(true)
        try {
          if (await existeOrgao(idFinal)) throw new Error('Já existe um cliente com esse endereço interno. Mude o nome ou o endereço.')
          const c: Cliente = {
            id: idFinal, nome: nome.trim(), modelo, status: 'implantando', criado_em: Date.now(),
            modulos: Object.fromEntries(m.modulos.map((x) => [x, true])), prefeitura: grupo ? prefeitura.trim() : undefined,
            area, cor: AREAS.find((x) => x.id === area)!.cor, ...(ambientes.join('|') !== padraoAmb.join('|') ? { ambientes } : {}),
          }
          if (logo) c.logo_url = await enviarLogo(c.id, logo)
          await salvarCliente(c)
          // prefeitura ou governo: cria junto o Gabinete do Prefeito (ou do Governador), se ainda não existir
          await garantirGabinete(c, []).catch(() => undefined)
          fechar(c)
        } catch (x) { setErro(traduzirErro(x)); setOcupado(false) }
      }}>{ocupado ? 'Criando…' : 'Criar cliente'}</button>
    </section>
  )
}

/* ------------------------------------------------------------------ convite de ADM (master ou não; o link aparece uma vez) */
function GerarConvite({ c, aoGerar }: { c: Cliente; aoGerar?: () => void }) {
  // Com Nosso Time: um convite só, pelos perfis fixos (regra do dono 30/11). Secretaria: Secretário, Gabinete do Secretário e Servidor;
  // Gabinete do Prefeito: Prefeito, Vice e Gabinete. O acesso ao Time Operação vai junto, no mesmo link, se marcado.
  const app: 'op' | 'nt' = c.modulos.nosso_time ? 'nt' : 'op'
  const niveis = app === 'nt' ? (c.gabinete ? niveisGabinete(c) : NIVEIS_CONVITE.nt) : NIVEIS_CONVITE.op
  const [nivelId, setNivelId] = useState(niveis[0].id)
  const nivel = niveis.find((n) => n.id === nivelId) ?? niveis[0]
  const [link, setLink] = useState('')
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [adm, setAdm] = useState(false)
  // B2-18: quem cuida da antessala do chefe maior (Prefeito ou Governador, pelo tipo de cliente)
  const [antessala, setAntessala] = useState(false)
  // B2-23/24 (dono, 06/12): o setor do servidor é escolhido aqui (ou "Entrar sem setor"); o Time ADM pode criar setor
  const servidorNT = app === 'nt' && nivel.dados.tipo === 'setor'
  const [setores, setSetores] = useState<{ id: string; nome: string }[]>([])
  const [setorId, setSetorId] = useState('')
  const [novoSetor, setNovoSetor] = useState('')
  const [semSetor, setSemSetor] = useState(false)
  useEffect(() => { if (servidorNT) void setoresNT(c).then(setSetores) }, [servidorNT, c])
  const chefe = chefeDe(c)
  const temOp = app === 'nt' && !c.gabinete && Boolean(c.modulos.inspecao || c.modulos.chamados)
  const [opAdm, setOpAdm] = useState(false)
  const [mods, setMods] = useState<ModulosEquipe>({ inspecao: false, abrir: false, resolver: false })
  // B3-04: formulários das equipes liberados no convite
  const [forms, setForms] = useState<Record<string, boolean>>({})
  const equipe = nivel.id === 'op-equipe'
  const nomeMods = [mods.inspecao && 'Inspeção', mods.abrir && 'Abrir chamado', mods.resolver && 'Resolver chamados'].filter(Boolean).join(' + ')
  const nomeApp = app === 'op' ? 'Time Operação' : `Nosso Time ${marcaDe(c)}`
  const rotulo = (equipe ? nomeMods : nivel.t + (adm ? ' · ADM' : '')) + (app === 'nt' && antessala ? ' · Antessala' : '')
  if (link) return (
    <div className="convite-pronto">
      <p><b>Link de {rotulo} de {c.nome} no {nomeApp}</b>{temOp && (opAdm || nomeMods) ? ` (com Time Operação: ${opAdm ? 'ADM' : nomeMods})` : ''} (uso único, vence em 72 h). Ele só aparece agora: copie e mande.</p>
      <code>{link}</code>
      <div className="linha">
        <button className="primario" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => undefined); setCopiado(true) }}>{copiado ? '✓ Copiado' : 'Copiar link'}</button>
        <a className="botao" href={`https://wa.me/?text=${encodeURIComponent(`Seu acesso (${rotulo}) ao ${nomeApp} (uso único, vence em 72 h): ` + link)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <button onClick={() => { setLink(''); setNome(''); setCopiado(false); setAntessala(false) }}>Fechar</button>
      </div>
    </div>
  )
  return (
    <div className="convite-form">
      <p className="dica">Tipo de acesso</p>
      <div className="niveis-convite">
        {niveis.map((n) => (
          <button key={n.id} className={'nivel-convite' + (n.id === nivel.id ? ' on' : '')} onClick={() => setNivelId(n.id)}>
            <b>{n.t}</b><span>{n.desc}</span>
          </button>
        ))}
      </div>
      {app === 'nt' && nivel.dados.master !== true && (
        <label className="interruptor"><input type="checkbox" checked={adm} onChange={(e) => setAdm(e.target.checked)} /><span><b>Também é ADM do Nosso Time deste órgão</b> (convida pessoas e cuida dos setores)</span></label>
      )}
      {app === 'nt' && (
        <label className="interruptor"><input type="checkbox" checked={antessala} onChange={(e) => setAntessala(e.target.checked)} /><span><b>Cuida da antessala do(a) {chefe}(a)</b> (TV da sala de espera, recado e agenda do(a) {chefe.toLowerCase()}(a))</span></label>
      )}
      {servidorNT && <div className="niveis-convite">
        <p className="dica">Setor da pessoa</p>
        <select className="largo" value={setorId} disabled={semSetor} onChange={(e) => setSetorId(e.target.value)}>
          <option value="">Escolha o setor…</option>{setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}<option value="_novo">+ Criar setor novo</option></select>
        {setorId === '_novo' && !semSetor && <input className="largo" value={novoSetor} onChange={(e) => setNovoSetor(e.target.value)} placeholder="Setor novo (ex.: Infraestrutura)" />}
        <label className="interruptor"><input type="checkbox" checked={semSetor} onChange={(e) => setSemSetor(e.target.checked)} /><span><b>Entrar sem setor</b> (o setor é colocado depois, em Pessoas)</span></label>
        <p className="dica">A pessoa não escolhe nem cria setor no cadastro: já entra no setor marcado aqui.</p>
      </div>}
      {temOp && <>
        <p className="dica">Acesso ao Time Operação (opcional, no mesmo link)</p>
        <div className="niveis-convite">
          <label className="interruptor"><input type="checkbox" checked={opAdm} onChange={(e) => setOpAdm(e.target.checked)} /><span><b>ADM do Time Operação</b></span></label>
          {!opAdm && ([['inspecao', 'Inspeção'], ['abrir', 'Abrir chamado'], ['resolver', 'Resolver chamados']] as [keyof ModulosEquipe, string][]).map(([k, t]) => (
            <label key={k} className="interruptor"><input type="checkbox" checked={mods[k]} onChange={(e) => setMods({ ...mods, [k]: e.target.checked })} /><span><b>{t}</b></span></label>
          ))}
          {!opAdm && <EscolherFormularios c={c} valor={forms} mudar={setForms} />}
        </div>
      </>}
      {equipe && (
        <div className="niveis-convite">
          {([['inspecao', 'Inspeção'], ['abrir', 'Abrir chamado'], ['resolver', 'Resolver chamados']] as [keyof ModulosEquipe, string][]).map(([k, t]) => (
            <label key={k} className="interruptor"><input type="checkbox" checked={mods[k]} onChange={(e) => setMods({ ...mods, [k]: e.target.checked })} /><span><b>{t}</b></span></label>
          ))}
          <EscolherFormularios c={c} valor={forms} mudar={setForms} />
        </div>
      )}
      <div className="linha quebra">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome de quem vai receber (opcional)" />
        <button className="primario" onClick={async () => {
          const temForms = Object.keys(forms).length > 0
          if (equipe && !mods.inspecao && !mods.abrir && !mods.resolver && !temForms) return setErro('Marque pelo menos uma permissão ou um formulário.')
          const n0 = equipe ? { ...nivel, t: nomeMods || 'Formulários', dados: { ...dadosEquipe(mods), ...(temForms ? { formularios: forms } : {}) } } : adm ? { ...nivel, dados: { ...nivel.dados, adm: true } } : nivel
          const n1 = app === 'nt' && antessala ? { ...n0, t: `${n0.t} · Antessala`, dados: { ...n0.dados, antessala: true } } : n0
          if (servidorNT && !semSetor && !setorId) return setErro('Escolha o setor da pessoa ou marque "Entrar sem setor".')
          if (servidorNT && !semSetor && setorId === '_novo' && novoSetor.trim().length < 2) return setErro('Escreva o nome do setor novo.')
          try {
            let n = n1
            if (servidorNT) {
              const sid = semSetor ? '' : setorId === '_novo' ? (await criarSetorNT(c, novoSetor)).id : setorId
              n = { ...n1, dados: { ...n1.dados, ...(sid ? { setor_id: sid } : { sem_setor: true }) } }
            }
            setLink(await criarConvite(c, app, n, nome.trim(), 72, temOp ? { adm: opAdm, mods, formularios: forms } : undefined)); aoGerar?.(); setForms({}); setSetorId(''); setNovoSetor(''); setSemSetor(false) } catch (x) { setErro(traduzirErro(x)) }
        }}>✉️ Gerar convite</button>
      </div>
      {erro && <p className="erro">{erro}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ cartão do cliente */
type ModoCartao = '' | 'logo' | 'modulos' | 'convite' | 'editar' | 'apagar' | 'telas' | 'cnes' | 'formularios' | 'assistente'
function CartaoCliente({ c, todos, aoMudar, inicio = '', apagado }: { c: Cliente; todos: Cliente[]; aoMudar: (c: Cliente) => void; inicio?: string; apagado?: (id: string) => void }) {
  const [modo, setModo] = useState<ModoCartao>(inicio as ModoCartao)
  // B1-08: área do cliente no Time Operação ("saude" mostra o botão das unidades do CNES)
  const [areaOp, setAreaOp] = useState<string | null>(null)
  useEffect(() => { void get(ref(db, `orgaos/${c.id}/config/area`)).then((s) => setAreaOp(s.val() as string | null)).catch(() => undefined) }, [c.id])
  const [ed, setEd] = useState({ nome: c.nome, prefeitura: c.prefeitura ?? '', marca: marcaDe(c), modelo: c.modelo, ibge: c.ibge_codigo ?? '' })
  const [senhaApagar, setSenhaApagar] = useState('')
  const [nomeApagar, setNomeApagar] = useState('')
  const [senhaSusp, setSenhaSusp] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const m = MODELOS.find((x) => x.id === c.modelo)
  /** Dono 07/12: toda alteração grande no Time ADM pede a senha de 6 dígitos (a suspensão já pediu antes). */
  async function gravar(n: Cliente, motivo = `Salvar a alteração em ${c.nome}.`, jaConfirmou = false) {
    setErro('')
    try { if (!jaConfirmou) await pedirSenha(motivo) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    try { await salvarCliente(n); aoMudar(n) } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
  }
  return (
    <article className="cartao-cli">
      <div className="cli-topo">
        <Logo c={c} />
        <div className="cli-info">
          <b>{c.nome}</b>
          <span className="dica">App: <b>Nosso Time {marcaDe(c)}</b></span>
          <span className="dica">{c.prefeitura ? `${c.prefeitura} · ` : ''}{m?.nome}</span>
          <span className={'status ' + STATUS[c.status].c}>● {STATUS[c.status].t}</span>
          <span className="mods">{MODULOS.filter((x) => c.modulos[x.id]).map((x) => <i key={x.id}>{x.nome}</i>)}</span>
        </div>
      </div>
      <div className="acoes3">
        {c.status === 'suspenso'
          ? <button className="reativar" disabled={ocupado} onClick={() => void gravar({ ...c, status: 'ativo' })}>▶️ Reativar</button>
          : <button className={'primario' + (modo === 'convite' ? ' on' : '')} onClick={() => setModo(modo === 'convite' ? '' : 'convite')}>✉️ Convidar</button>}
        <button className={modo === 'logo' ? 'on' : ''} onClick={() => setModo(modo === 'logo' ? '' : 'logo')}>🖼️ Logo</button>
        <button className={modo === 'modulos' ? 'on' : ''} onClick={() => setModo(modo === 'modulos' ? '' : 'modulos')}>⚙️ Ajustes</button>
      </div>
      <div className="acoes3 dois">
        <button className={modo === 'editar' ? 'on' : ''} onClick={() => setModo(modo === 'editar' ? '' : 'editar')}>✏️ Editar dados</button>
        <button className={'suspender' + (modo === 'apagar' ? ' on' : '')} onClick={() => setModo(modo === 'apagar' ? '' : 'apagar')}>🗑️ Apagar cliente</button>
      </div>
      {c.modulos.nosso_time && <div className="acoes3 dois"><button className={modo === 'telas' ? 'on' : ''} onClick={() => setModo(modo === 'telas' ? '' : 'telas')}>Telas padrão do painel</button></div>}
      {modo === 'telas' && <TelasPadrao c={c} todos={todos} confirmarPin={confirmarPin} />}
      {c.modulos.inspecao && ehClienteSaude(c, areaOp) && <div className="acoes3 dois"><button className={modo === 'cnes' ? 'on' : ''} onClick={() => setModo(modo === 'cnes' ? '' : 'cnes')}>Unidades do CNES</button></div>}
      {modo === 'cnes' && <UnidadesCnes c={c} />}
      {c.modulos.inspecao && !c.gabinete && <div className="acoes3 dois"><button className={modo === 'formularios' ? 'on' : ''} onClick={() => setModo(modo === 'formularios' ? '' : 'formularios')}>Formulários das equipes</button></div>}
      {modo === 'formularios' && <FormulariosCliente c={c} />}
      {ehDono(auth.currentUser) && <div className="acoes3 dois"><button className={'as-abrir' + (modo === 'assistente' ? ' on' : '')} onClick={() => setModo('assistente')}>Assistente Claude · editar este cliente</button></div>}
      {modo === 'assistente' && <Assistente c={c} todos={todos} fechar={() => setModo('')} aoMudar={aoMudar} />}
      {modo === 'editar' && (
        <div className="sub">
          <p className="rot">Nome do cliente</p>
          <input value={ed.nome} onChange={(e) => setEd({ ...ed, nome: e.target.value })} />
          <p className="rot">Modelo</p>
          <div className="chips">{MODELOS.filter((x) => x.ativo).map((x) => <button key={x.id} className={'chip' + (ed.modelo === x.id ? ' on' : '')} onClick={() => setEd({ ...ed, modelo: x.id })}>{x.nome}</button>)}</div>
          {ed.modelo !== 'secretaria' && <><p className="rot">{ed.modelo === 'governo' ? 'Governo' : 'Prefeitura'}</p><input value={ed.prefeitura} onChange={(e) => setEd({ ...ed, prefeitura: e.target.value })} placeholder={ed.modelo === 'governo' ? 'Ex.: Governo de Alagoas' : 'Ex.: Prefeitura de Maceió'} /></>}
          <p className="rot">Nome junto da marca ("Nosso Time …")</p>
          <input value={ed.marca} onChange={(e) => setEd({ ...ed, marca: e.target.value })} />
          <p className="rot">Código IBGE ({ed.modelo === 'governo' ? 'estado' : ed.modelo === 'secretaria' ? 'cidade, ou estado se for secretaria estadual' : 'cidade'}, opcional)</p>
          <input value={ed.ibge} inputMode="numeric" maxLength={7} onChange={(e) => setEd({ ...ed, ibge: e.target.value.replace(/\D/g, '') })} placeholder={ed.modelo === 'governo' ? 'Ex.: Alagoas = 27' : ed.modelo === 'secretaria' ? 'Ex.: Maceió = 2704302 ou Alagoas = 27' : 'Ex.: Maceió = 2704302'} />
          <LugarIbge c={c} />
          <LimiteIa c={c} />
          <p className="dica">O endereço interno ({c.id}) não muda, para os convites e links continuarem valendo.</p>
          <button className="primario" disabled={ocupado} onClick={() => {
            if (ed.nome.trim().length < 3) return setErro('Escreva o nome.')
            if (ed.modelo !== 'secretaria' && ed.prefeitura.trim().length < 3) return setErro('Escreva a prefeitura ou o governo.')
            if (ed.ibge && ![2, 7].includes(ed.ibge.length)) return setErro('O código IBGE tem 7 números (cidade) ou 2 (estado).')
            void gravar({ ...c, nome: ed.nome.trim(), modelo: ed.modelo, prefeitura: ed.modelo === 'secretaria' ? undefined : ed.prefeitura.trim(), marca_nome: ed.marca.trim() || undefined, ibge_codigo: ed.ibge || undefined }).then(() => setModo(''))
          }}>Salvar</button>
        </div>
      )}
      {modo === 'apagar' && (
        <form className="confirma-senha" onSubmit={async (e) => {
          e.preventDefault(); setErro('')
          if (nomeApagar.trim() !== c.nome) return setErro(`Escreva o nome exatamente: ${c.nome}`)
          if (!formatoPin(senhaApagar)) return setErro('Digite as 6 números da sua senha.')
          setOcupado(true)
          try { await confirmarPin(senhaApagar); await apagarCliente(c); apagado?.(c.id) } catch (x) { setErro(traduzirErro(x)); setOcupado(false) }
        }}>
          <p className="dica">Apagar <b>{c.nome}</b>? Todos desse cliente perdem o acesso na hora. Ele vai para a <b>lixeira de clientes</b> (aba Registro) e pode ser restaurado em até 30 dias; inspeções, chamados e comandos ficam guardados.</p>
          <input value={nomeApagar} onChange={(e) => setNomeApagar(e.target.value)} placeholder={`Escreva: ${c.nome}`} />
          <p className="dica">Digite a sua senha de 6 dígitos:</p>
          <CaixasPin valor={senhaApagar} onChange={setSenhaApagar} disabled={ocupado} />
          <div className="linha"><button className="suspender" disabled={ocupado}>🗑️ Apagar cliente</button><button type="button" className="quieto" onClick={() => setModo('')}>Cancelar</button></div>
        </form>
      )}
      {modo === 'convite' && <div className="sub"><GerarConvite c={c} /></div>}
      {modo === 'logo' && (
        <div className="sub">
          <Logo c={c} grande />
          <p className="rot">Nome junto da marca (o app instalado se chama "Nosso Time …")</p>
          <div className="linha"><input defaultValue={marcaDe(c)} id={'marca-' + c.id} placeholder="Ex.: Maceió" />
            <button disabled={ocupado} onClick={() => { const v = (document.getElementById('marca-' + c.id) as HTMLInputElement).value.trim(); if (v.length < 2) return setErro('Escreva o nome (ex.: Maceió).'); void gravar({ ...c, marca_nome: v }) }}>Salvar nome</button></div>
          <p className="dica">A logo é da prefeitura: vale para {todos.filter((x) => mesmaInstituicao(x, c)).length > 1 ? `as ${todos.filter((x) => mesmaInstituicao(x, c)).length} secretarias dela` : 'todas as secretarias dela'}. Ela aparece depois do login e vira o ícone do app no celular. A imagem é ajustada sozinha para 512x512.</p>
          <div className="linha">
            <label className="botao primario">🖼️ Trocar logo<input hidden type="file" accept="image/*" onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
              setErro('')
              try { await pedirSenha(`Trocar a logo de ${c.prefeitura || c.nome}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
              setOcupado(true)
              try { const url = await enviarLogo(c.id, f); (await salvarLogoInstituicao(todos, c, url)).forEach(aoMudar) } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
            }} /></label>
            {c.logo_url && <button disabled={ocupado} onClick={() => { if (confirm('Apagar a logo da prefeitura? Em todas as secretarias dela volta a aparecer a marca Nosso Time.')) void pedirSenha('Apagar a logo da prefeitura.').then(() => { setOcupado(true); return salvarLogoInstituicao(todos, c, '').then((l) => l.forEach(aoMudar)) }).catch((x) => { if (!cancelou(x)) setErro(traduzirErro(x)) }).finally(() => setOcupado(false)) }}>Apagar logo</button>}
          </div>
        </div>
      )}
      {modo === 'modulos' && (
        <div className="sub">
          {MODULOS.map((x) => (
            <label key={x.id} className="interruptor">
              <input type="checkbox" checked={Boolean(c.modulos[x.id])} disabled={ocupado} onChange={(e) => void gravar({ ...c, modulos: { ...c.modulos, [x.id]: e.target.checked } })} />
              <span><b>{x.nome}</b> <small>{x.site}</small></span>
            </label>
          ))}
          {c.status === 'implantando' && <button disabled={ocupado} onClick={() => void gravar({ ...c, status: 'ativo' })}>Marcar como ativo</button>}
          {c.status !== 'suspenso' && senhaSusp === null && <button className="suspender" disabled={ocupado} onClick={() => setSenhaSusp('')}>⏸️ Suspender cliente</button>}
          {c.status !== 'suspenso' && senhaSusp !== null && (
            <form className="confirma-senha" onSubmit={async (e) => {
              e.preventDefault(); setErro('')
              if (!formatoPin(senhaSusp)) return setErro('Digite as 6 números da sua senha.')
              setOcupado(true)
              try { await confirmarPin(senhaSusp); setSenhaSusp(null); await gravar({ ...c, status: 'suspenso' }, '', true) } catch (x) { setErro(traduzirErro(x)); setOcupado(false) }
            }}>
              <p className="dica">Suspender <b>{c.nome}</b>? Ninguém desse cliente entra até você reativar. Os dados ficam guardados. Para confirmar, digite a <b>sua senha de 6 dígitos</b>.</p>
              <CaixasPin valor={senhaSusp} onChange={setSenhaSusp} disabled={ocupado} />
              <div className="linha"><button className="suspender" disabled={ocupado}>⏸️ Confirmar suspensão</button><button type="button" className="quieto" onClick={() => setSenhaSusp(null)}>Cancelar</button></div>
            </form>
          )}
        </div>
      )}
      {erro && <p className="erro">{erro}</p>}
    </article>
  )
}

/* ------------------------------------------------------------------ abas */
/* ------------------------------------------------------------------ trazer dados do Vistoria Saúde (cópia, sem apagar a origem) */
function TrazerSaude({ jaExiste, criado }: { jaExiste: boolean; criado: (c: Cliente) => void }) {
  const [aberto, setAberto] = useState(false)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [passo, setPasso] = useState('')
  const [erro, setErro] = useState('')
  const [fim, setFim] = useState<Resultado | null>(null)
  const [ocupado, setOcupado] = useState(false)
  return (
    <article className="cartao-cli">
      <div className="cli-info">
        <b>Trazer dados · Vistoria Saúde Maceió</b>
        <span className="dica">Copia as unidades, vistorias, fotos e visitas antigas do sistema de saúde para o cliente "Secretaria Municipal de Saúde de Maceió" (Time Operação e Nosso Time). É só cópia: nada é apagado lá. Pode repetir: continua de onde parou, sem duplicar.{jaExiste ? ' O cliente já existe: os dados serão atualizados.' : ''}</span>
        {aberto && !fim && (
          <form className="form-mini" onSubmit={async (e) => {
            e.preventDefault(); setErro(''); setOcupado(true)
            try { const r = await importarSaude(email, senha, setPasso); setSenha(''); setFim(r); if (r.criado) criado(r.criado) }
            catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
          }}>
            <label>E-mail no Vistoria Saúde<input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={ocupado} /></label>
            <label>Senha no Vistoria Saúde<input type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} required disabled={ocupado} /></label>
            <span className="dica">A senha serve só para entrar lá agora. Não fica guardada.</span>
            {passo && ocupado && <p className="ok-txt">{passo}</p>}
            {erro && <p className="erro">{erro}</p>}
            <button className="primario" disabled={ocupado}>{ocupado ? 'Copiando… não feche esta página' : 'Copiar agora'}</button>
          </form>
        )}
        {fim && <p className="ok-txt">Pronto: {fim.unidades} unidades, {fim.vistorias} vistorias, {fim.fotos} fotos na nuvem{fim.fotosNoDrive ? ` (${fim.fotosNoDrive} ficaram com o link do Drive)` : ''} e {fim.antigas} visitas antigas. Abra o cliente na aba Clientes.</p>}
        {fim && <EquipeSaude r={fim} />}
      </div>
      {!aberto && <button className="primario" onClick={() => setAberto(true)}>Trazer dados</button>}
    </article>
  )
}

/** Convites de quem já usava o Vistoria Saúde: um link por pessoa, para mandar por WhatsApp ou e-mail. */
function EquipeSaude({ r }: { r: Resultado }) {
  const [copiado, setCopiado] = useState('')
  const texto = (c: ConviteEquipe) => `Olá, ${c.nome}! O Vistoria Saúde agora faz parte do Nosso Time Maceió. Seu acesso (${c.papel}) já está pronto: abra o link, entre com seu e-mail (${c.email}) e crie sua senha. O link vale 72 horas e só funciona uma vez.\n${c.link}`
  if (r.semLista) return <p className="dica">A conta usada não é administradora no Vistoria Saúde, então a lista da equipe não veio. Rode de novo com a conta de administração para gerar os convites de todos.</p>
  return (
    <div className="equipe-saude">
      <p className="secao sub">Equipe do Vistoria Saúde ({r.equipe.length} convites{r.jaEntraram ? `, ${r.jaEntraram} já entraram` : ''})</p>
      {!r.equipe.length && <p className="dica">Ninguém para convidar agora.</p>}
      {r.equipe.map((c) => (
        <div key={c.email} className="linha-conv">
          <span><b>{c.nome}</b><small>{c.email} · {c.papel}</small></span>
          <span className="linha">
            <button className="quieto" onClick={() => { void navigator.clipboard?.writeText(texto(c)); setCopiado(c.email) }}>{copiado === c.email ? '✓ Copiado' : 'Copiar'}</button>
            <a className="botao quieto" href={`https://wa.me/?text=${encodeURIComponent(texto(c))}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a className="botao quieto" href={`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent('Seu acesso ao Nosso Time Maceió · Saúde')}&body=${encodeURIComponent(texto(c))}`}>E-mail</a>
          </span>
        </div>
      ))}
      <p className="dica">Os links vencem em 72 horas. Se alguém perder o prazo, toque em "Trazer dados" de novo: os links antigos são cancelados e saem novos só para quem ainda não entrou.</p>
    </div>
  )
}

function Modelos({ usar, jaExiste, criado }: { usar: (m: ModeloId) => void; jaExiste: boolean; criado: (c: Cliente) => void }) {
  return (
    <>
      <p className="secao">Modelos prontos</p>
      <p className="dica">Cada modelo já vem com a estrutura pronta: perfis (ADM, inspetor, operador de chamados), ambientes da escola, categorias de problema e regra de reincidência. Toque para criar um cliente a partir dele.</p>
      {MODELOS.map((m) => (
        <article key={m.id} className={'cartao-cli' + (m.ativo ? '' : ' apagado')}>
          <div className="cli-info">
            <b>Modelo {m.numero} · {m.nome}</b>
            <span className="dica">{m.desc}</span>
            <span className="mods">{m.modulos.map((x) => <i key={x}>{MODULOS.find((y) => y.id === x)?.nome}</i>)}</span>
          </div>
          {m.ativo && <button className="primario" onClick={() => usar(m.id)}>Usar este modelo</button>}
        </article>
      ))}
      <p className="secao">Trazer dados de outro sistema</p>
      <TrazerSaude jaExiste={jaExiste} criado={criado} />
    </>
  )
}

function Convites({ clientes }: { clientes: Cliente[] }) {
  const [todos, setTodos] = useState<(Convite & { cli: Cliente })[] | null>(null)
  const [mostrarTodos, setMostrarTodos] = useState(false)
  const [erro, setErro] = useState('')
  async function carregar() {
    try {
      const l = await Promise.all(clientes.map(async (cli) => (await carregarConvites(cli)).map((c) => ({ ...c, cli }))))
      setTodos(l.flat().sort((a, b) => b.criado_em - a.criado_em))
    } catch (x) { setErro(traduzirErro(x)) }
  }
  useEffect(() => { void carregar() }, [clientes.length])
  const lista = (todos ?? []).filter((c) => mostrarTodos || situacaoConvite(c) === 'valendo')
  const [sel, setSel] = useState(() => { try { return localStorage.getItem('adm-cliente') ?? '' } catch { return '' } })
  const cliente = clientes.find((c) => c.id === sel)
  return (
    <>
      <section className="painel gerar-topo">
        <p className="secao">✉️ Gerar convite</p>
        <p className="dica">Escolha o cliente e o tipo de pessoa. Serve para o Time Operação e para o Nosso Time.</p>
        <Seletor clientes={clientes} atual={sel} escolher={setSel} />
        {cliente ? <GerarConvite key={cliente.id} c={cliente} aoGerar={() => void carregar()} /> : <p className="dica">Toque acima para escolher o cliente.</p>}
      </section>
      <p className="secao">Convites</p>
      <div className="chips">
        <button className={'chip' + (!mostrarTodos ? ' on' : '')} onClick={() => setMostrarTodos(false)}>Valendo</button>
        <button className={'chip' + (mostrarTodos ? ' on' : '')} onClick={() => setMostrarTodos(true)}>Todos</button>
      </div>
      {erro && <p className="erro">{erro}</p>}
      {todos === null && <p className="dica">Carregando…</p>}
      {todos && !lista.length && <p className="painel dica">Nenhum convite {mostrarTodos ? '' : 'valendo agora'}.</p>}
      {lista.map((c) => {
        const s = situacaoConvite(c)
        return (
          <article key={c.cli.id + c.hash} className="cartao-cli">
            <div className="cli-info">
              <b>{c.cli.nome}</b>
              <span className="dica">{c.app === 'nt' ? 'Nosso Time · ' : 'Time Operação · '}{c.master ? 'ADM master' : c.adm ? 'ADM' : ''}{(c.master || c.adm) && c.app === 'nt' ? ' · ' : ''}{c.role === 'adm_operacao' ? (c.master ? '' : 'ADM') : c.role === 'secretario' ? 'Secretário(a)' : c.role === 'gabinete' || c.role === 'assessoria' ? 'Gabinete do Secretário' : c.role === 'setor' ? 'Servidor(a)' : c.role === 'prefeito' ? 'Prefeito(a)' : c.role === 'vice_prefeito' ? 'Vice-prefeito(a)' : c.role === 'gabinete_prefeito' ? 'Gabinete do Prefeito' : c.modulos ? rotuloModulos(c.modulos) : c.role === 'inspetor' ? 'Inspetor(a)' : c.app === 'nt' ? 'Membro' : 'Operador(a) de chamados'}{c.nome_sugerido ? ` · ${c.nome_sugerido}` : ''} · criado {quando(c.criado_em)}</span>
              <span className={'status ' + (s === 'valendo' ? 'st-imp' : s === 'usado' ? 'st-ok' : 'st-sus')}>● {s === 'valendo' ? `Valendo até ${quando(c.expira_em)}` : s === 'usado' ? `Usado ${quando(c.usado_em)}` : s === 'vencido' ? 'Vencido' : 'Revogado'}</span>
            </div>
            <div className="linha">
              {s === 'valendo' && <button className="suspender" onClick={async () => { await revogarConvite(c.cli, c); await carregar() }}>Revogar</button>}
              {s !== 'valendo' && s !== 'usado' && <button className="quieto" onClick={async () => { await apagarConvite(c.cli, c); await carregar() }}>Apagar</button>}
            </div>
          </article>
        )
      })}
      <p className="dica">Se um link foi perdido, revogue e gere outro aqui em cima.</p>
    </>
  )
}

function Apagados({ restaurado }: { restaurado: (c: Cliente) => void }) {
  const [l, setL] = useState<ClienteApagado[] | null>(null)
  const [erro, setErro] = useState('')
  const [fazendo, setFazendo] = useState('')
  const [pedindo, setPedindo] = useState('')
  const [pin, setPin] = useState('')
  useEffect(() => { void carregarApagados().then(setL).catch((x) => setErro(traduzirErro(x))) }, [])
  if (l && !l.length && !erro) return null
  return (
    <section className="painel">
      <p className="secao">🗑️ Clientes apagados (30 dias)</p>
      {erro && <p className="erro">{erro}</p>}
      {l === null && !erro && <p className="dica">Carregando…</p>}
      {(l ?? []).map((c) => (
        <article key={c.id} className="cartao-cli">
          <div className="cli-info"><b>{c.nome}</b><span className="dica">Apagado {quando(c.apagado_em)} · volta como suspenso</span></div>
          {pedindo !== c.id && <button className="primario" disabled={fazendo === c.id} onClick={() => { setErro(''); setPin(''); setPedindo(c.id) }}>{fazendo === c.id ? 'Restaurando…' : 'Restaurar'}</button>}
          {pedindo === c.id && (
            <form className="confirma-senha" onSubmit={async (e) => {
              e.preventDefault(); setErro('')
              if (!formatoPin(pin)) return setErro('Digite as 6 números da sua senha.')
              setFazendo(c.id)
              try { await confirmarPin(pin); const n = await restaurarCliente(c); restaurado(n); setL((x) => (x ?? []).filter((y) => y.id !== c.id)); setPedindo('') } catch (x) { setErro(x instanceof Error ? x.message : traduzirErro(x)) }
              setFazendo('')
            }}>
              <p className="dica">Digite a sua senha de 6 dígitos para restaurar <b>{c.nome}</b>.</p>
              <CaixasPin valor={pin} onChange={setPin} disabled={fazendo === c.id} />
              <div className="linha"><button className="primario" disabled={fazendo === c.id}>{fazendo === c.id ? 'Restaurando…' : 'Restaurar'}</button><button type="button" className="quieto" onClick={() => setPedindo('')}>Cancelar</button></div>
            </form>
          )}
        </article>
      ))}
    </section>
  )
}

/* ------------------------------------------------------------------ app */
const ICONES: Record<string, string> = {
  clientes: '<rect x="4" y="3" width="16" height="18" rx="1.5" /><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3" />',
  aovivo: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21" />',
  convites: '<rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" />',
  modelos: '<path d="M12 3 3 8l9 5 9-5-9-5Z" /><path d="m3 13 9 5 9-5" />',
  registro: '<path d="M7 3h8l4 4v14H7z" /><path d="M14 3v5h5M10 12h6M10 16h6" />',
  ia: '<rect x="6" y="6" width="12" height="12" rx="2" /><path d="M10 10h4v4h-4zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />',
}
const icone = (k: string) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONES[k] }} />
export default function App() {
  const [usuario, setUsuario] = useState<User | null | undefined>(undefined)
  const [clientes, setClientes] = useState<Cliente[] | null>(null)
  const [aba, setAba] = useState<Aba>('clientes')
  const [novo, setNovo] = useState<ModeloId | null>(null)
  const [foco, setFoco] = useState<Foco | null>(null)
  const [erro, setErro] = useState('')
  const grande = useTelaGrande(), telaEscolhida = useTela()
  // no celular a navegação é sempre a de cartões por nível (um passo de cada vez)
  const tela = grande ? telaEscolhida : '3'
  const [selG, setSelG] = useState(() => { try { return localStorage.getItem('adm-cliente') ?? '' } catch { return '' } })
  const [areaG, setAreaG] = useState<Area | null>(null)
  const [grupoG, setGrupoG] = useState('')
  const [nivel, setNivel] = useState<'inicio' | 'grupo' | 'cliente'>('inicio')
  // acesso: o dono ou alguém ativo na equipe do Time ADM (convite do dono, 30/11)
  const [acesso, setAcesso] = useState<boolean | undefined>(undefined)
  const [conviteAdm, setConviteAdm] = useState(tokenDoLink)
  const vez = useRef(0)
  const [layout, setLayout] = useLayoutAdm() // antes dos 'return' de entrada: ganchos sempre na mesma ordem
  const conferir = (u: User | null) => { const n = ++vez.current; void temAcesso(u).then((ok) => { if (n === vez.current) setAcesso(ok) }) }
  useEffect(() => aoMudarSessao((u) => { setAcesso(undefined); setUsuario(u); conferir(u) }), [])
  useEffect(() => {
    if (acesso) void carregarClientes().then(corrigirMaceio).then(setClientes).catch((x) => setErro(traduzirErro(x)))
  }, [usuario, acesso])

  if (usuario === undefined || (usuario && acesso === undefined)) return <main className="entrada"><p className="dica">Carregando…</p></main>
  if (conviteAdm && !acesso) return <EntrarConviteAdm token={conviteAdm} logado={Boolean(usuario)} pronto={() => { setConviteAdm(''); conferir(auth.currentUser) }} />
  if (!acesso) return <Entrar usuario={usuario} />

  const implantando = clientes?.filter((c) => c.status === 'implantando').length ?? 0
  // "Seu dia em números": o que aparece ao tocar em 🔄
  if (clientes) {
    const ativos = clientes.filter((c) => c.status === 'ativo').length
    definirNumeros([
      { rotulo: 'Clientes ativos', numero: ativos, cor: '#4fe3a1', texto: `de ${clientes.length} ${clientes.length === 1 ? 'cliente' : 'clientes'} no ecossistema` },
      { rotulo: 'Implantando', numero: implantando, cor: '#D9A637', texto: implantando === 1 ? 'cliente em implantação' : 'clientes em implantação' },
      { rotulo: 'Suspensos', numero: clientes.filter((c) => c.status === 'suspenso').length, cor: '#ff7b7b', texto: 'clientes com acesso pausado' },
    ])
  }
  const NAV: [Aba, string, string][] = [['clientes', '', 'Clientes'], ['aovivo', '', 'Ao vivo'], ['convites', '', 'Convites'], ['modelos', '', 'Modelos'], ['relatorios', '', 'Relatórios'], ['registro', '', 'Registro'], ...(ehDono(usuario) ? [['ia', '', 'IA dos apps'] as [Aba, string, string]] : [])]
  const mudar = (n: Cliente) => setClientes((l) => (l ?? []).map((x) => (x.id === n.id ? n : x)))
  const irPara = (cli: string, area: Area | null) => { setSelG(cli); setAreaG(area); try { localStorage.setItem('adm-cliente', cli) } catch { /* */ } const c = clientes?.find((x) => x.id === cli); if (c) setGrupoG(grupoDe(c)); setFoco((f) => ({ cli, area, n: (f?.n ?? 0) + 1 })) }
  const focar = (cli: string, area: Foco['area']) => { irPara(cli, area); setNivel('cliente'); setNovo(null); setAba('clientes') }
  const atualG = clientes?.find((c) => c.id === selG) ?? clientes?.[0]
  const abrirPorComando = (id: string) => { irPara(id, null); setNivel('cliente'); setNovo(null); setAba('clientes') }
  const acaoComando = (a: AcaoComando) => { setNovo(null); if (a === 'novo') { setAba('clientes'); setNovo('secretaria') } else if (a === 'convidar') setAba('convites'); else setAba(a); window.scrollTo(0, 0) }
  const torre = (grandeModo: boolean) => clientes && <Torre clientes={clientes} foco={foco} semSeletor={grandeModo} soConteudo={grandeModo} aoEscolher={setSelG} aoArea={grandeModo ? setAreaG : undefined} novoCliente={() => setNovo('secretaria')} ajustes={(c, m) => <CartaoCliente key={c.id + (m ?? '')} c={c} todos={clientes} aoMudar={mudar} inicio={m} apagado={(id) => setClientes((l) => (l ?? []).filter((x) => x.id !== id))} />} />
  const niveis = aba === 'clientes' && !novo && clientes && clientes.length > 0
  const telaGrande = grande && niveis
  const grupoAtual = grupoG || (atualG ? grupoDe(atualG) : '')
  const grupos: Grupo[] = clientes ? agrupar(clientes) : []
  const doGrupo = grupos.find((g) => g.nome === grupoAtual)?.clientes ?? []
  const caminho = (): [string, (() => void) | null][] => {
    const l: [string, (() => void) | null][] = []
    if (tela === '3') l.push(['Início', () => setNivel('inicio')])
    if (tela === '3' && nivel === 'inicio') return l
    l.push([grupoAtual, tela === '3' ? () => setNivel('grupo') : null])
    if (tela === '3' && nivel === 'grupo') return l
    if (atualG) l.push([atualG.nome, () => irPara(atualG.id, null)])
    l.push([nomeFuncao(areaG), null])
    return l
  }
  return (
    <div className="app">
      <header>
        {/* tocar na marca volta sempre para a tela principal (Clientes) */}
        <button type="button" className="ir-inicio" title="Início" aria-label="Voltar ao início" onClick={() => { setNovo(null); setNivel('inicio'); setAba('clientes'); window.scrollTo(0, 0) }}>
          <img className="marca" src={iconeNT} alt="Nosso Time" />
          <div className="titulo"><b>ADM</b><small>Painel mestre do ecossistema</small></div>
        </button>
        {/* botão Início visível (pedido do dono 30/11: a logo sozinha o usuário não identifica) */}
        <button type="button" className="quieto btn-inicio" title="Tela inicial" aria-label="Ir para a tela inicial" onClick={() => { setNovo(null); setNivel('inicio'); setAba('clientes'); window.scrollTo(0, 0) }}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5.5h4V20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>Início</span>
        </button>
        <BotaoSuporte />
        <BotaoAparencia />
        <BotaoAtualizar className="quieto" />
        <button className="quieto sair" onClick={() => void sair()}>Sair</button>
        <AvisoVersao />
        <JanelaSenha confirmar={confirmarPin} />
      </header>
      <nav className="lateral">
        <div className="lateral-acoes">
          <button className="primario" onClick={() => { setAba('clientes'); setNovo('secretaria') }}>＋ Novo cliente</button>
          <button className="quieto" onClick={() => { setNovo(null); setAba('convites') }}>✉️ Convidar pessoa</button>
        </div>
        {NAV.map(([a, , t]) => <button key={a} className={aba === a ? 'on' : ''} onClick={() => { if (a === 'clientes') setNovo(null); setAba(a) }}><i>{icone(a)}</i>{t}</button>)}
        {grande && tela === '1' && clientes && clientes.length > 0 && <Arvore clientes={clientes} atual={atualG?.id ?? ''} escolher={(id) => { irPara(id, null); setNovo(null); setAba('clientes') }} />}
      </nav>
      <main className={'conteudo' + (telaGrande ? ' tg-largo' : '')}>
        {erro && <p className="erro">{erro}</p>}
        {clientes === null ? <p className="dica">Carregando clientes…</p> : (
          <>
            {aba === 'clientes' && !novo && clientes.length > 0 && (tela !== '3' || nivel === 'inicio') && <SeletorLayout atual={layout} trocar={setLayout} />}
            {aba === 'clientes' && !novo && clientes.length > 0 && layout === 'comando' && <BarraComando clientes={clientes} abrirCliente={abrirPorComando} acao={acaoComando} />}
            {aba === 'clientes' && !novo && clientes.length > 0 && (tela !== '3' || nivel === 'inicio') && (layout === 'bento' ? <Bento clientes={clientes} abrir={abrirPorComando} acao={acaoComando} /> : layout === 'orbita' ? <Orbita clientes={clientes} abrir={abrirPorComando} acao={acaoComando} /> : <><Insights clientes={clientes} abrir={abrirPorComando} /><ColunasFase clientes={clientes} abrir={abrirPorComando} /></>)}
            {aba === 'clientes' && (novo
              ? <NovoCliente modeloInicial={novo} prefeituras={[...new Set(clientes.map((c) => c.prefeitura).filter(Boolean) as string[])]} fechar={(c) => { setNovo(null); if (c) { setClientes((l) => [...(l ?? []), c].sort((a, b) => a.nome.localeCompare(b.nome))); try { localStorage.setItem('adm-cliente', c.id) } catch { /* */ } void carregarClientes().then(corrigirMaceio).then(setClientes).catch(() => undefined) } }} />
              : !niveis ? torre(false)
              : (
                <div className={'tg tg-' + tela}>
                  <Caminho partes={caminho()} />
                  {tela === '1' && atualG && (
                    <div className="tg-grade tg-g1">
                      <Funcoes c={atualG} area={areaG} abrir={(a) => irPara(atualG.id, a)} />
                      <div className="tg-centro">{torre(true)}</div>
                    </div>
                  )}
                  {tela === '2' && atualG && (
                    <div className="tg-grade tg-g2">
                      <Coluna titulo="Prefeituras" busca={grupos.length > 8} itens={grupos} chave={(g) => g.nome} nome={(g) => g.nome} extra={(g) => String(g.clientes.length)} atual={grupoAtual} escolher={(g) => setGrupoG(g.nome)} />
                      <Coluna titulo="Secretarias" busca={doGrupo.length > 8} itens={doGrupo} chave={(c) => c.id} nome={(c) => c.nome} atual={atualG.id} escolher={(c) => irPara(c.id, null)} />
                      <Funcoes c={atualG} area={areaG} abrir={(a) => irPara(atualG.id, a)} />
                      <div className="tg-centro">{torre(true)}</div>
                    </div>
                  )}
                  {tela === '3' && (nivel === 'inicio'
                    ? <CartoesGrupos clientes={clientes} abrirGrupo={(g) => { setGrupoG(g); setNivel('grupo') }} abrirCliente={(id) => { irPara(id, null); setNivel('cliente') }} />
                    : nivel === 'grupo'
                      ? <CartoesSecretarias key={grupoAtual} clientes={doGrupo} abrirCliente={(id) => { irPara(id, null); setNivel('cliente') }} />
                      : <div className="tg-centro">{torre(true)}</div>)}
                </div>
              ))}
            {aba === 'aovivo' && <AoVivo clientes={clientes} abrir={focar} />}
            {aba === 'ia' && ehDono(usuario) && <IaDosApps clientes={clientes} />}
            {aba === 'relatorios' && <Relatorios clientes={clientes} />}
            {aba === 'modelos' && <Modelos usar={(m) => { setNovo(m); setAba('clientes') }} jaExiste={clientes.some((c) => c.id === ORGAO_SAUDE)}
              criado={(c) => setClientes((l) => [...(l ?? []).filter((x) => x.id !== c.id), c].sort((a, b) => a.nome.localeCompare(b.nome)))} />}
            {aba === 'convites' && <>{ehDono(usuario) && <EquipeAdm confirmarPin={confirmarPin} />}<Convites clientes={clientes} /></>}
            {aba === 'registro' && <><SenhaPin /><Registro abrir={focar} />
              <Apagados restaurado={(c) => setClientes((l) => [...(l ?? []).filter((x) => x.id !== c.id), c].sort((a, b) => a.nome.localeCompare(b.nome)))} /></>}
          </>
        )}
      </main>
      <nav className="inferior">{NAV.map(([a, , t]) => <button key={a} className={aba === a ? 'on' : ''} onClick={() => { if (a === 'clientes') { setNovo(null); if (aba === 'clientes') setNivel('inicio') } setAba(a) }}><i>{icone(a)}</i>{t}</button>)}</nav>
    </div>
  )
}
