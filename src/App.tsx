import { AvisosRobos } from './AvisosRobos'
import { Relatorios } from './Relatorios'
import { Inicio4, type Atalho } from './Inicio4'
import { Acessos } from './Acessos'
import { Conexoes } from './Conexoes'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import iconeNT from './icone-nt.svg'
import logoNT from './nossotime-logo.svg'
import { AvisoVersao, BotaoAtualizar, definirNumeros } from './Atualizar'
import { BotaoAparencia, useAparencia } from './Aparencia'
import { useLayout } from './layout'
import { BotaoLayout } from './BotaoLayout'
import { CabecaDaAba } from './cine/Cabeca'
import './cine/cine.css'
import { BarraInferior, Folha, FolhaCriar, FolhaMais, ITENS, NavLateral } from './Casca'
import { FotoOu, TrocarFoto } from './fotoPerfil'
import { Ic, type NomeIcone } from './icones'
import { BotaoSuporte } from './Suporte'
import { AoVivo, Pessoas, Registro, Torre, carregarPessoas, type Area, type Foco } from './Torre'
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
import { metodosDe, whatsDoLogin } from './segundaEtapa'
import {
  MODELOS, MODULOS, aoMudarSessao, apagarCliente, chefeDe, criarSetorNT, setoresNT, carregarApagados, restaurarCliente, dadosEquipe, rotuloModulos, apagarConvite, carregarClientes, corrigirMaceio, niveisGabinete, carregarConvites, criarConvite, NIVEIS_CONVITE,
  ehDono, enviarLogo, marcaDe, mesmaInstituicao, salvarLogoInstituicao, entrar, redefinirSenha, revogarConvite, sair, salvarCliente, situacaoConvite, traduzirErro,
  type Cliente, type ClienteApagado, type Convite, type ModeloId, type ModulosEquipe, type Status,
  aplicarGovernanca, orgGovernanca, normal,
} from './lib'
import { importarSaude, ORGAO_SAUDE, type ConviteEquipe, type Resultado } from './importarSaude'
import { confirmarPin as confirmarPinDb, criarPin as criarPinDb, formatoPin, temPin as temPinDb, trocarPin } from './pin'
import { get, ref } from 'firebase/database'
import { auth, confirmarSenha, db, renovarLogin } from './lib'
import { lerFirme, recusado } from './lerFirme'
import { CaixasPin, JanelaSenha, cancelou, pedirSenha } from './PedirSenha'
import { Assistente } from './Assistente'
import { AREAS, ListaAreas, ProntoEPrevia, areaPeloNome, type AreaId } from './AreaSecretaria'
import { NovoCliente } from './NovoCliente'
import { SetoresCliente } from './SetoresCliente'
import { LeitorDocumento } from './LeitorDocumento'
import { IaDosApps } from './IaDosApps'
import { RoboArquivos } from './RoboArquivos'
import { SalaDemo } from './SalaDemo'
import { useAceiteDoTermo } from './termo/ligar'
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
  // trocar (14/12, dono: senha só pelo servidor): pede a atual; quem esqueceu confirma a senha de login
  const [atualPin, setAtualPin] = useState('')
  const [esqueci, setEsqueci] = useState(false)
  const [senhaLogin, setSenhaLogin] = useState('')
  useEffect(() => { void temPin().then(setTem).catch(() => setTem(false)) }, [])
  if (tem === null) return null
  return (
    <section className="cartao-pin">
      <p className="secao">Senha de 6 dígitos</p>
      <p className="dica">{tem ? 'Pedida antes de apagar, suspender ou restaurar. Você pode trocar quando quiser.' : 'Crie agora. Ela é pedida antes de apagar, suspender ou restaurar. É diferente da senha de login.'}</p>
      {tem && !esqueci && <><p className="dica">Senha de 6 dígitos atual</p><CaixasPin valor={atualPin} onChange={setAtualPin} disabled={ocupado} /></>}
      {tem && esqueci && <><p className="dica">Esqueceu a atual? Digite a sua senha de entrar no Time ADM</p>
        <input type="password" autoComplete="current-password" value={senhaLogin} onChange={(e) => setSenhaLogin(e.target.value)} disabled={ocupado} aria-label="Senha de entrar" /></>}
      {tem && <button type="button" className="quieto" onClick={() => { setEsqueci(!esqueci); setErro('') }}>{esqueci ? 'Lembrei a senha de 6 dígitos' : 'Esqueci a senha de 6 dígitos'}</button>}
      {tem && <p className="dica">Nova senha de 6 dígitos</p>}
      <CaixasPin valor={pin} onChange={setPin} disabled={ocupado} />
      <p className="dica">Digite de novo para confirmar</p>
      <CaixasPin valor={repete} onChange={setRepete} disabled={ocupado} />
      {erro && <p className="erro">{erro}</p>}
      {ok && <p className="ok-txt">{ok}</p>}
      <button className="primario" disabled={ocupado || !formatoPin(pin) || !formatoPin(repete) || (Boolean(tem) && (esqueci ? !senhaLogin : !formatoPin(atualPin)))} onClick={async () => {
        setErro(''); setOk('')
        if (pin !== repete) return setErro('As duas senhas não batem. Digite de novo.')
        setOcupado(true)
        try {
          if (!tem) await criarPin(pin)
          else if (esqueci) { await confirmarSenha(senhaLogin); await trocarPin(null, pin) }
          else await trocarPin(atualPin, pin)
          setTem(true); setPin(''); setRepete(''); setAtualPin(''); setSenhaLogin(''); setEsqueci(false); setOk('Senha de 6 dígitos salva.')
        } catch (x) { setErro(x instanceof Error ? x.message : traduzirErro(x)) } finally { setOcupado(false) }
      }}>{tem ? 'Trocar senha de 6 dígitos' : 'Criar senha de 6 dígitos'}</button>
    </section>
  )
}

/*
 * Time ADM · Modelo 2 "Executivo claro" (escolhido pelo dono em 29/11).
 * Abas: Clientes, Modelos, Convites, Auditoria. Mínima digitação: quase tudo é toque.
 */
type Aba = 'inicio' | 'clientes' | 'aovivo' | 'convites' | 'acessos' | 'conexoes' | 'relatorios' | 'registro' | 'ia' | 'robo' | 'demo'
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
  const ap = useAparencia()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [ver, setVer] = useState(false)
  const [resolvedor, setResolvedor] = useState<MultiFactorResolver | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  // Tela de marca: sem nenhum dado de cliente (regra do dono). Cada aparência tem o seu texto e a sua composição.
  const lado = (
    <section className="ent-lado">
      <img className="ent-icone" src={iconeNT} alt="Nosso Time" />
      <img className="ent-logo" src={logoNT} alt="Nosso Time" />
      <div className="ent-titulo">
        {ap === 'marca' ? <><span className="ent-fio" aria-hidden="true" /><h1>Time ADM</h1><p>Onde o Nosso Time é administrado.</p></>
          : ap === 'cockpit' ? <><p className="ent-cap">Painel mestre</p><h1>Acesso<br />restrito.</h1><p>Só para a equipe que administra o Nosso Time.</p></>
          : <><p className="ent-cap">Time ADM</p><h1>Painel mestre<br />do Nosso Time</h1><p>Entre com a conta da equipe.</p></>}
      </div>
      {ap === 'marca' && <ul className="ent-apps" aria-label="Apps do ecossistema">{['Nosso Time', 'Time em Campo', 'Time ADM'].map((t) => <li key={t}>{t}</li>)}</ul>}
    </section>
  )
  if (usuario) return (
    <main className={'entrada ent ent-' + ap}>{lado}
      <div className="cartao ent-form">
        <h2>Sem acesso</h2><p className="dica">Esta conta não tem acesso ao Time ADM.</p>
        <button type="button" className="primario" onClick={() => void sair()}>Sair</button>
      </div>
    </main>
  )
  if (resolvedor) return (
    <main className={'entrada ent-codigo ent-' + ap}>
      <TelaCodigo marca={<img className="logo-nt" src={logoNT} alt="Nosso Time" />} destino={whatsDoLogin(resolvedor)}
        metodos={metodosDe(resolvedor, email, senha)} voltar={() => setResolvedor(null)} />
    </main>
  )
  return (
    <main className={'entrada ent ent-' + ap}>
      {lado}
      <form className="cartao ent-form" aria-label="Entrar" onSubmit={async (e) => {
        e.preventDefault(); setErro(''); setOcupado(true)
        try { const r = await entrar(email, senha); if (r) setResolvedor(r) } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
      }}>
        <h2 className="ent-form-t">Entrar</h2>
        <label className="ent-campo"><span>E-mail</span>
          <span className="ent-in"><Ic n="mail" t={20} /><input type="email" autoComplete="username" placeholder="voce@nossotime.app" value={email} onChange={(e) => setEmail(e.target.value)} required /></span>
        </label>
        <label className="ent-campo"><span>Senha</span>
          <span className="ent-in"><Ic n="lock" t={20} /><input type={ver ? 'text' : 'password'} autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
            <button type="button" className="ent-olho" aria-label={ver ? 'Esconder senha' : 'Mostrar senha'} aria-pressed={ver} onClick={() => setVer((v) => !v)}><Ic n="eye" t={20} /></button></span>
        </label>
        <button type="button" className="link ent-esqueci" onClick={async () => {
          if (!email.trim()) return setErro('Escreva o e-mail primeiro.')
          try { await redefinirSenha(email); setAviso('Se o e-mail estiver certo, o link de nova senha chegou na caixa de entrada.') } catch (x) { setErro(traduzirErro(x)) }
        }}>Esqueci a senha</button>
        {erro && <p className="erro" role="alert">{erro}</p>}
        {aviso && <p className="ok-txt" role="status">{aviso}</p>}
        <button className="primario ent-entrar" disabled={ocupado} aria-busy={ocupado}>{ocupado ? <><span className="gira-p" aria-hidden="true" />Entrando…</> : <>Entrar<Ic n="arrow" t={20} l={2.2} /></>}</button>
      </form>
      <p className="ent-rodape"><Ic n="shield" t={16} />Só a equipe do Time ADM entra · sai sozinho após 2 h parado</p>
    </main>
  )
}

/* ------------------------------------------------------------------ convite de ADM (master ou não; o link aparece uma vez) */
function GerarConvite({ c, aoGerar }: { c: Cliente; aoGerar?: () => void }) {
  // Com Nosso Time: um convite só, pelos perfis fixos (regra do dono 30/11). Secretaria: Secretário, Gabinete do Secretário e Servidor;
  // Gabinete do Prefeito: Prefeito, Vice e Gabinete. O acesso ao Time em Campo vai junto, no mesmo link, se marcado.
  const app: 'op' | 'nt' = c.modulos.nosso_time ? 'nt' : 'op'
  const niveis = app === 'nt' ? (c.gabinete ? niveisGabinete(c) : NIVEIS_CONVITE.nt) : NIVEIS_CONVITE.op
  const [nivelId, setNivelId] = useState(niveis[0].id)
  const nivel = niveis.find((n) => n.id === nivelId) ?? niveis[0]
  const [link, setLink] = useState('')
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [adm, setAdm] = useState(false)
  const [passo, setPasso] = useState(0)
  const [gerando, setGerando] = useState(false)
  const ap = useAparencia()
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
  const nomeApp = app === 'op' ? 'Time em Campo' : `Nosso Time ${marcaDe(c)}`
  const rotulo = (equipe ? nomeMods : nivel.t + (adm ? ' · ADM' : '')) + (app === 'nt' && antessala ? ' · Antessala' : '')
  async function gerar() {
    setErro('')
    const temForms = Object.keys(forms).length > 0
    if (equipe && !mods.inspecao && !mods.abrir && !mods.resolver && !temForms) return setErro('Marque pelo menos uma permissão ou um formulário.')
    const n0 = equipe ? { ...nivel, t: nomeMods || 'Formulários', dados: { ...dadosEquipe(mods), ...(temForms ? { formularios: forms } : {}) } } : adm ? { ...nivel, dados: { ...nivel.dados, adm: true } } : nivel
    const n1 = app === 'nt' && antessala ? { ...n0, t: `${n0.t} · Antessala`, dados: { ...n0.dados, antessala: true } } : n0
    if (servidorNT && !semSetor && !setorId) return setErro('Escolha o setor da pessoa ou marque "Entrar sem setor".')
    if (servidorNT && !semSetor && setorId === '_novo' && novoSetor.trim().length < 2) return setErro('Escreva o nome do setor novo.')
    setGerando(true)
    try {
      let n = n1
      if (servidorNT) {
        const sid = semSetor ? '' : setorId === '_novo' ? (await criarSetorNT(c, novoSetor)).id : setorId
        n = { ...n1, dados: { ...n1.dados, ...(sid ? { setor_id: sid } : { sem_setor: true }) } }
      }
      setLink(await criarConvite(c, app, n, nome.trim(), 72, temOp ? { adm: opAdm, mods, formularios: forms } : undefined)); aoGerar?.(); setForms({}); setSetorId(''); setNovoSetor(''); setSemSetor(false); setPasso(0)
    } catch (x) { setErro(traduzirErro(x)) } finally { setGerando(false) }
  }
  if (link) return (
    <div className="convite-pronto cv-pronto" role="status">
      <span className="cv-pronto-ic"><Ic n="check" t={22} l={2.4} /></span>
      <p><b>Link de {rotulo} de {c.nome} no {nomeApp}</b>{temOp && (opAdm || nomeMods) ? ` (com Time em Campo: ${opAdm ? 'ADM' : nomeMods})` : ''}. Uso único, vence em 72 h. Ele só aparece agora: copie e mande.</p>
      <code>{link}</code>
      <div className="linha cv-pronto-acoes">
        <button className="primario" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => undefined); setCopiado(true) }}><Ic n={copiado ? 'check' : 'copy'} t={18} />{copiado ? 'Copiado' : 'Copiar link'}</button>
        <a className="botao" href={`https://wa.me/?text=${encodeURIComponent(`Seu acesso (${rotulo}) ao ${nomeApp} (uso único, vence em 72 h): ` + link)}`} target="_blank" rel="noopener noreferrer"><Ic n="wa" t={18} />WhatsApp</a>
        <button className="quieto" onClick={() => { setLink(''); setNome(''); setCopiado(false); setAntessala(false) }}>Fechar</button>
      </div>
    </div>
  )
  const sTF = Object.keys(forms).length
  const mTF = [mods.inspecao, mods.abrir, mods.resolver].filter(Boolean).length
  // seções do formulário (a Aurora mostra uma por vez; Cockpit e Marca mostram todas)
  const secoes: { id: string; t: string; corpo: ReactNode }[] = [
    { id: 'acesso', t: 'Acesso', corpo: <>
      <div className="niveis-convite cv-niveis" role="radiogroup" aria-label="Tipo de acesso">
        {niveis.map((n) => (
          <button key={n.id} role="radio" aria-checked={n.id === nivel.id} className={'nivel-convite' + (n.id === nivel.id ? ' on' : '')} onClick={() => setNivelId(n.id)}>
            <span className="cv-radio" aria-hidden="true" /><span className="cv-nivel-txt"><b>{n.t}</b><span>{n.desc}</span></span>
          </button>
        ))}
      </div>
      {app === 'nt' && nivel.dados.master !== true && (
        <label className="interruptor cv-sw"><input type="checkbox" role="switch" checked={adm} onChange={(e) => setAdm(e.target.checked)} /><span><b>Também é ADM do Nosso Time deste órgão</b> <small>convida pessoas e cuida dos setores</small></span></label>
      )}
      {app === 'nt' && (
        <label className="interruptor cv-sw"><input type="checkbox" role="switch" checked={antessala} onChange={(e) => setAntessala(e.target.checked)} /><span><b>Cuida da antessala do(a) {chefe}(a)</b> <small>TV da sala de espera, recado e agenda do(a) {chefe.toLowerCase()}(a)</small></span></label>
      )}
    </> },
  ]
  if (servidorNT) secoes.push({ id: 'setor', t: 'Setor da pessoa', corpo: <>
    <select className="largo" aria-label="Setor da pessoa" value={setorId} disabled={semSetor} onChange={(e) => setSetorId(e.target.value)}>
      <option value="">Escolha o setor…</option>{setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}<option value="_novo">+ Criar setor novo</option></select>
    {setorId === '_novo' && !semSetor && <input className="largo" value={novoSetor} onChange={(e) => setNovoSetor(e.target.value)} placeholder="Setor novo (ex.: Infraestrutura)" />}
    <label className="interruptor cv-sw"><input type="checkbox" role="switch" checked={semSetor} onChange={(e) => setSemSetor(e.target.checked)} /><span><b>Entrar sem setor</b> <small>o setor é colocado depois, em Pessoas</small></span></label>
    <p className="dica">A pessoa não escolhe nem cria setor no cadastro: já entra no setor marcado aqui.</p>
  </> })
  const permissoes = ([['inspecao', 'Inspeção'], ['abrir', 'Abrir chamado'], ['resolver', 'Resolver chamados']] as [keyof ModulosEquipe, string][]).map(([k, t]) => (
    <label key={k} className="interruptor cv-sw"><input type="checkbox" role="switch" checked={mods[k]} onChange={(e) => setMods({ ...mods, [k]: e.target.checked })} /><span><b>{t}</b></span></label>
  ))
  if (temOp || equipe) {
    if (equipe || !opAdm) secoes.push({ id: 'vistorias', t: 'Vistorias liberadas', corpo: <div className="cv-forms"><EscolherFormularios c={c} valor={forms} mudar={setForms} />{!sTF && <p className="dica cv-vazio">Marque as vistorias que a pessoa vai ver. Sem marcar, ela não vê nenhuma.</p>}</div> })
    secoes.push({ id: 'campo', t: temOp ? 'Time em Campo (opcional, no mesmo link)' : 'Permissões no Time em Campo', corpo: <div className="cv-lista">
      {temOp && <label className="interruptor cv-sw"><input type="checkbox" role="switch" checked={opAdm} onChange={(e) => setOpAdm(e.target.checked)} /><span><b>ADM do Time em Campo</b> <small>faz tudo: inspeção, chamados, pessoas e ajustes</small></span></label>}
      {(equipe || !opAdm) && permissoes}
    </div> })
  }
  secoes.push({ id: 'nome', t: 'Quem recebe', corpo: <input className="largo" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome de quem vai receber (opcional)" aria-label="Nome de quem vai receber (opcional)" /> })
  const wizard = ap === 'aurora'
  const atual = Math.min(passo, secoes.length - 1)
  const ultimo = atual === secoes.length - 1
  const resumo = [nivel.t + (adm ? ' · ADM' : ''), servidorNT ? (semSetor ? 'sem setor' : setorId === '_novo' ? (novoSetor.trim() || 'setor novo') : setores.find((x) => x.id === setorId)?.nome ?? 'escolha o setor') : '', (temOp || equipe) ? (opAdm ? 'ADM do Time em Campo' : `${sTF} ${sTF === 1 ? 'vistoria' : 'vistorias'} · ${mTF} ${mTF === 1 ? 'permissão' : 'permissões'}`) : ''].filter(Boolean)
  const botaoGerar = <button className="primario cv-gerar" disabled={gerando} onClick={() => void gerar()}><Ic n="link" t={18} />{gerando ? 'Gerando…' : 'Gerar convite'}</button>
  return (
    <div className={'convite-form cv cv-' + ap}>
      {wizard && <>
        <div className="cv-passos" aria-hidden="true">{secoes.map((x, i) => <i key={x.id} className={i <= atual ? 'on' : ''} />)}</div>
        <p className="cv-conta">{atual + 1} de {secoes.length}</p>
        {atual > 0 && <div className="cv-resumo-chips">{resumo.map((r) => <span key={r} className="cv-chip">{r}</span>)}</div>}
      </>}
      {secoes.map((x, i) => (!wizard || i === atual) && (
        <section key={x.id} className="cv-sec" aria-labelledby={'cv-' + x.id}>
          <h3 id={'cv-' + x.id} className="cv-sec-t">{!wizard && <span className="cv-num">{String(i + 1).padStart(2, '0')}</span>}{x.t}</h3>
          {x.corpo}
        </section>
      ))}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="cv-rodape">
        {wizard ? <>
          {atual > 0 && <button className="quieto cv-voltar" onClick={() => setPasso(atual - 1)}>Voltar</button>}
          {ultimo ? botaoGerar : <button className="primario cv-seguir" onClick={() => setPasso(atual + 1)}>Continuar<Ic n="arrow" t={18} /></button>}
        </> : <>
          <span className="cv-resumo"><b>{nivel.t}</b><small>{resumo.slice(1).join(' · ') || c.nome}</small></span>
          {botaoGerar}
        </>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ cartão do cliente */
type ModoCartao = '' | 'logo' | 'modulos' | 'convite' | 'editar' | 'apagar' | 'telas' | 'cnes' | 'formularios' | 'assistente' | 'setores' | 'documento'
const ABAS_CLI: [Exclude<ModoCartao, ''>, string][] = [['convite', 'Convidar'], ['editar', 'Dados e área'], ['logo', 'Logo'], ['modulos', 'Módulos e situação'], ['formularios', 'Formulários'], ['setores', 'Setores'], ['documento', 'Ler documento (IA)'], ['telas', 'Telas padrão'], ['cnes', 'Unidades do CNES'], ['assistente', 'Assistente Claude'], ['apagar', 'Apagar']]
// Cockpit (lote 4): índice dos ajustes por grupo
const GRUPOS_AJ: [string, ModoCartao[]][] = [['Cliente', ['convite', 'editar', 'logo', 'modulos']], ['Conteúdo', ['setores', 'formularios', 'telas', 'cnes']], ['IA', ['documento', 'assistente']], ['Zona de risco', ['apagar']]]
const IC_AJ: Record<string, NomeIcone> = { convite: 'mailplus', editar: 'edit', logo: 'palette', modulos: 'layers', setores: 'users', formularios: 'doc', telas: 'grid', cnes: 'building', documento: 'search', assistente: 'chat', apagar: 'trash' }
function CartaoCliente({ c, todos, aoMudar, inicio = '', apagado }: { c: Cliente; todos: Cliente[]; aoMudar: (c: Cliente) => void; inicio?: string; apagado?: (id: string) => void }) {
  const [modo, setModo] = useState<ModoCartao>(inicio as ModoCartao)
  // B1-08: área do cliente no Time em Campo ("saude" mostra o botão das unidades do CNES)
  const [areaOp, setAreaOp] = useState<string | null>(null)
  useEffect(() => { void get(ref(db, `orgaos/${c.id}/config/area`)).then((s) => setAreaOp(s.val() as string | null)).catch(() => undefined) }, [c.id])
  const [ed, setEd] = useState({ nome: c.nome, prefeitura: c.prefeitura ?? '', marca: marcaDe(c), frase: c.marca_frase ?? '', modelo: c.modelo, ibge: c.ibge_codigo ?? '' })
  // dono 07/12: área e ambientes da vistoria também se editam depois de criado (lidos do órgão, que é o que o Time em Campo usa)
  const [edArea, setEdArea] = useState<AreaId | null>(null)
  const [edAmb, setEdAmb] = useState<string[] | null>(null)
  // super secretaria (dono, 08/12): mesmos poderes do Governador/Prefeito; lido do que os apps usam
  const podeGov = !c.gabinete && c.modelo !== 'secretaria' && Boolean(c.modulos.nosso_time)
  const [govAtual, setGovAtual] = useState<boolean | null>(null)
  const [edGov, setEdGov] = useState<boolean | null>(null)
  useEffect(() => { if (modo === 'editar' && podeGov) void orgGovernanca(c).then((o) => setGovAtual(o === c.id)) }, [modo, c.id, podeGov])
  useEffect(() => { if (modo === 'editar') void get(ref(db, `orgaos/${c.id}/config/ambientes`)).then((s) => setEdAmb((s.val() as string[] | null) ?? null)).catch(() => undefined) }, [modo, c.id])
  const areaAtual: AreaId = edArea ?? ((areaOp as AreaId | null) || c.area || areaPeloNome(c.nome))
  const ambPadrao = AREAS.find((x) => x.id === areaAtual)!.ambientes
  const ambAtual = edAmb ?? ambPadrao
  const [senhaApagar, setSenhaApagar] = useState('')
  const [nomeApagar, setNomeApagar] = useState('')
  const [senhaSusp, setSenhaSusp] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const m = MODELOS.find((x) => x.id === c.modelo)
  const ap = useAparencia()
  const abas = ABAS_CLI.filter(([k]) => k !== 'convite' || c.status !== 'suspenso').filter(([k]) => (k !== 'telas' && k !== 'setores') || c.modulos.nosso_time).filter(([k]) => k !== 'cnes' || (c.modulos.inspecao && ehClienteSaude(c, areaOp)))
    .filter(([k]) => k !== 'formularios' || (c.modulos.inspecao && !c.gabinete)).filter(([k]) => (k !== 'assistente' && k !== 'documento') || ehDono(auth.currentUser)).filter(([k]) => k !== 'documento' || !c.gabinete)
  /** Dono 07/12: toda alteração grande no Time ADM pede a senha de 6 dígitos (a suspensão já pediu antes). */
  async function gravar(n: Cliente, motivo = `Salvar a alteração em ${c.nome}.`, jaConfirmou = false) {
    setErro('')
    try { if (!jaConfirmou) await pedirSenha(motivo) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return false }
    setOcupado(true)
    try { await salvarCliente(n); aoMudar(n); return true } catch (x) { setErro(traduzirErro(x)); return false } finally { setOcupado(false) }
  }
  return (
    <article className={'cartao-cli aj aj-' + ap + (modo ? ' aj-aberto' : '')}>
      <div className="cli-topo aj-cab">
        <Logo c={c} />
        <div className="cli-info">
          <b>{c.nome}</b>
          <span className="dica">App: <b>Nosso Time {marcaDe(c)}</b></span>
          <span className="dica">{c.prefeitura ? `${c.prefeitura} · ` : ''}{m?.nome}</span>
          <span className={'status ' + STATUS[c.status].c}>{STATUS[c.status].t}</span>
          <span className="mods">{MODULOS.filter((x) => c.modulos[x.id]).map((x) => <i key={x.id}>{x.nome}</i>)}</span>
        </div>
      </div>
      {/* dono 07/12: uma fileira só com tudo que se edita no cliente (antes eram 5 fileiras soltas) */}
      {c.status === 'suspenso' && <button className="reativar aj-reativar" disabled={ocupado} onClick={() => void gravar({ ...c, status: 'ativo' })}><Ic n="refresh" t={18} />Reativar</button>}
      {ap === 'cockpit' && !modo ? (
        <nav className="aj-indice" aria-label="Ajustes do cliente">
          {GRUPOS_AJ.map(([g, ks]) => { const l = abas.filter(([k]) => ks.includes(k)); return l.length > 0 && (
            <div key={g} className={'aj-grupo' + (g === 'Zona de risco' ? ' risco' : '')}><p className="aj-grupo-t">{g}</p>
              {g === 'Zona de risco' && c.status !== 'suspenso' && <button className="aj-linha" onClick={() => setModo('modulos')}><Ic n="lock" t={18} /><span>Suspender cliente</span><small>pede senha de 6 dígitos</small></button>}
              {l.map(([k, t]) => <button key={k} className="aj-linha" onClick={() => setModo(k)}><Ic n={IC_AJ[k]} t={18} /><span>{t === 'Apagar' ? 'Apagar cliente' : t}</span>{k === 'apagar' ? <small>vai para a lixeira por 30 dias</small> : <Ic n="chev" t={16} />}</button>)}
            </div>) })}
        </nav>
      ) : ap === 'cockpit' ? (
        <div className="aj-volta"><button className="ar-voltar" aria-label="Voltar para os ajustes" onClick={() => setModo('')}><Ic n="back" t={20} /></button><b>{abas.find(([k]) => k === modo)?.[1]}</b></div>
      ) : (
        <div className="cli-abas aj-abas" role="tablist" aria-label="Ajustes do cliente">
          {abas.map(([k, t]) => <button key={k} role="tab" aria-selected={modo === k} className={(modo === k ? 'on ' : '') + (k === 'apagar' ? 'suspender' : k === 'assistente' ? 'as-abrir' : k === 'convite' ? 'primario' : '')} onClick={() => setModo(modo === k ? '' : k)}>{t}</button>)}
        </div>
      )}
      {modo === 'telas' && <TelasPadrao c={c} todos={todos} confirmarPin={confirmarPin} />}
      {modo === 'cnes' && <UnidadesCnes c={c} />}
      {modo === 'setores' && <SetoresCliente c={c} />}
      {modo === 'documento' && <LeitorDocumento c={c} />}
      {modo === 'formularios' && <FormulariosCliente c={c} />}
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
          <p className="rot">Frase da tela de entrada do Nosso Time (opcional)</p>
          <input value={ed.frase} maxLength={90} onChange={(e) => setEd({ ...ed, frase: e.target.value })} placeholder="Ex.: Comandos, equipe e reuniões, do gabinete à unidade." />
          <p className="rot">Código IBGE ({ed.modelo === 'governo' ? 'estado' : ed.modelo === 'secretaria' ? 'cidade, ou estado se for secretaria estadual' : 'cidade'}, opcional)</p>
          <input value={ed.ibge} inputMode="numeric" maxLength={7} onChange={(e) => setEd({ ...ed, ibge: e.target.value.replace(/\D/g, '') })} placeholder={ed.modelo === 'governo' ? 'Ex.: Alagoas = 27' : ed.modelo === 'secretaria' ? 'Ex.: Maceió = 2704302 ou Alagoas = 27' : 'Ex.: Maceió = 2704302'} />
          <LugarIbge c={c} />
          {!c.gabinete && <><p className="rot">Área da secretaria</p>
          <ListaAreas area={areaAtual} escolher={(a) => { setEdArea(a); setEdAmb(null) }} />
          <ProntoEPrevia area={areaAtual} ambientes={ambAtual} mudar={setEdAmb} marca={ed.marca} temNT={Boolean(c.modulos.nosso_time)} /></>}
          {podeGov && govAtual !== null && <>
            <p className="rot">Poderes</p>
            <label className="interruptor"><input type="checkbox" checked={edGov ?? govAtual} onChange={(e) => setEdGov(e.target.checked)} /><span>Super secretaria: mesmos poderes do(a) {c.modelo === 'governo' ? 'Governador(a)' : 'Prefeito(a)'}</span></label>
            <p className="dica">Para secretaria de governança ou coordenação. O(A) Secretário(a) e o Gabinete dela veem todas as secretarias, todos os dados públicos (saúde, educação, assistência e os demais), mandam comandos e avisos para todas e recebem todos os alertas. Os servidores dela continuam como servidores. Só uma por {c.modelo === 'governo' ? 'governo' : 'prefeitura'}: ligar aqui tira da outra.</p>
          </>}
          <LimiteIa c={c} />
          <p className="dica">O endereço interno ({c.id}) não muda, para os convites e links continuarem valendo.</p>
          <div className="aj-salvar"><span><b>Salvar alterações</b><small>pede a sua senha de 6 dígitos</small></span><button className="primario" disabled={ocupado} onClick={() => {
            if (ed.nome.trim().length < 3) return setErro('Escreva o nome.')
            if (ed.modelo !== 'secretaria' && ed.prefeitura.trim().length < 3) return setErro('Escreva a prefeitura ou o governo.')
            if (ed.ibge && ![2, 7].includes(ed.ibge.length)) return setErro('O código IBGE tem 7 números (cidade) ou 2 (estado).')
            const mudaGov = podeGov && edGov !== null && edGov !== govAtual
            void gravar({ ...c, nome: ed.nome.trim(), modelo: ed.modelo, prefeitura: ed.modelo === 'secretaria' ? undefined : ed.prefeitura.trim(), marca_nome: ed.marca.trim() || undefined, marca_frase: ed.frase.trim() || undefined, ibge_codigo: ed.ibge || undefined, ...(c.gabinete ? {} : { area: areaAtual, cor: AREAS.find((x) => x.id === areaAtual)!.cor, ambientes: ambAtual.join('|') === ambPadrao.join('|') ? [] : ambAtual }), ...(mudaGov ? { governanca: edGov || undefined } : {}) }).then(async (ok) => {
              if (!ok) return
              if (mudaGov) { try { await aplicarGovernanca(c, Boolean(edGov), todos); setGovAtual(Boolean(edGov)); setEdGov(null) } catch (x) { return setErro(traduzirErro(x)) } }
              setModo(''); setAreaOp(areaAtual)
            })
          }}><Ic n="lock" t={18} />Salvar</button></div>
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
          <p className="dica">Apagar <b>{c.nome}</b>? Todos desse cliente perdem o acesso na hora. Ele vai para a <b>lixeira de clientes</b> (aba Lixeira) e pode ser restaurado em até 30 dias; inspeções, chamados e comandos ficam guardados.</p>
          <input value={nomeApagar} onChange={(e) => setNomeApagar(e.target.value)} placeholder={`Escreva: ${c.nome}`} />
          <p className="dica">Digite a sua senha de 6 dígitos:</p>
          <CaixasPin valor={senhaApagar} onChange={setSenhaApagar} disabled={ocupado} />
          <div className="linha"><button className="suspender" disabled={ocupado}><Ic n="trash" t={18} />Apagar cliente</button><button type="button" className="quieto" onClick={() => setModo('')}>Cancelar</button></div>
        </form>
      )}
      {modo === 'convite' && <div className="sub"><GerarConvite c={c} /></div>}
      {modo === 'logo' && (
        <div className="sub">
          <Logo c={c} grande />
          <p className="dica">A logo é da prefeitura: vale para {todos.filter((x) => mesmaInstituicao(x, c)).length > 1 ? `as ${todos.filter((x) => mesmaInstituicao(x, c)).length} secretarias dela` : 'todas as secretarias dela'}. Ela aparece depois do login e vira o ícone do app no celular. A imagem é ajustada sozinha para 512x512.</p>
          <div className="linha">
            <label className="botao primario"><Ic n="edit" t={18} />Trocar logo<input hidden type="file" accept="image/*" onChange={async (e) => {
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
            <label key={x.id} className="interruptor aj-mod">
              <input type="checkbox" role="switch" checked={Boolean(c.modulos[x.id])} disabled={ocupado} onChange={(e) => void gravar({ ...c, modulos: { ...c.modulos, [x.id]: e.target.checked } })} />
              <span><b>{x.nome}</b> <small>{x.site}</small></span>
            </label>
          ))}
          <p className="aj-sit-t">Situação</p>
          <div className="aj-sit"><span className={'status ' + STATUS[c.status].c}>{STATUS[c.status].t}</span>{c.status === 'implantando' && <button disabled={ocupado} onClick={() => void gravar({ ...c, status: 'ativo' })}><Ic n="check" t={18} />Marcar como ativo</button>}</div>
          {c.status !== 'suspenso' && senhaSusp === null && <button className="suspender" disabled={ocupado} onClick={() => setSenhaSusp('')}><Ic n="lock" t={18} />Suspender cliente</button>}
          {c.status !== 'suspenso' && senhaSusp !== null && (
            <form className="confirma-senha" onSubmit={async (e) => {
              e.preventDefault(); setErro('')
              if (!formatoPin(senhaSusp)) return setErro('Digite as 6 números da sua senha.')
              setOcupado(true)
              try { await confirmarPin(senhaSusp); setSenhaSusp(null); await gravar({ ...c, status: 'suspenso' }, '', true) } catch (x) { setErro(traduzirErro(x)); setOcupado(false) }
            }}>
              <p className="dica">Suspender <b>{c.nome}</b>? Ninguém desse cliente entra até você reativar. Os dados ficam guardados. Para confirmar, digite a <b>sua senha de 6 dígitos</b>.</p>
              <CaixasPin valor={senhaSusp} onChange={setSenhaSusp} disabled={ocupado} />
              <div className="linha"><button className="suspender" disabled={ocupado}><Ic n="lock" t={18} />Confirmar suspensão</button><button type="button" className="quieto" onClick={() => setSenhaSusp(null)}>Cancelar</button></div>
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
        <span className="dica">Copia as unidades, vistorias, fotos e visitas antigas do sistema de saúde para o cliente "Secretaria Municipal de Saúde de Maceió" (Time em Campo e Nosso Time). É só cópia: nada é apagado lá. Pode repetir: continua de onde parou, sem duplicar.{jaExiste ? ' O cliente já existe: os dados serão atualizados.' : ''}</span>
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

/** Dono 08/12: na aba "Pessoas e convites", as pessoas do cliente escolhido com Editar e Apagar à vista. */
function PessoasDoCliente({ cli, clientes }: { cli: Cliente; clientes: Cliente[] }) {
  const [l, setL] = useState<Awaited<ReturnType<typeof carregarPessoas>> | null>(null)
  const [erro, setErro] = useState('')
  const carregar = async () => { try { setL(await carregarPessoas(cli)) } catch (x) { setErro(traduzirErro(x)) } }
  useEffect(() => { void carregar() }, [cli.id])
  return (
    <section className="painel">
      <p className="secao"><Ic n="users" t={18} /> Pessoas de {cli.nome}</p>
      <p className="dica">Toque em <b>Editar</b> para mudar nome, e-mail, secretaria, setor e funções, ou em <b>Apagar</b> para tirar a pessoa. As duas pedem a sua senha de 6 dígitos.</p>
      {erro && <p className="erro">{erro}</p>}
      {!l && !erro ? <p className="dica">Carregando…</p> : l && <Pessoas cli={cli} pessoas={l} clientes={clientes} recarregar={carregar} semTitulo />}
    </section>
  )
}

/** Pacotão item 7 (dono 21/12): Pessoas busca qualquer usuário dos apps (Nosso Time e Time em Campo) de todos os clientes,
 *  por nome ou e-mail, com editar, excluir e entrar no painel da pessoa (o menu ⋯ de sempre). Convidar é um botão à parte. */
function BuscaPessoas({ clientes }: { clientes: Cliente[] }) {
  const [busca, setBusca] = useState('')
  const [todas, setTodas] = useState<Record<string, Awaited<ReturnType<typeof carregarPessoas>>> | null>(null)
  const [erro, setErro] = useState('')
  const carregarUm = async (c: Cliente) => { try { const l = await carregarPessoas(c); setTodas((t) => ({ ...(t ?? {}), [c.id]: l })) } catch (x) { setErro(traduzirErro(x)) } }
  useEffect(() => { setTodas({}); for (const c of clientes) void carregarUm(c) }, [clientes.length])
  const b = normal(busca.trim())
  const grupos = b.length < 2 ? [] : clientes.map((c) => ({ c, l: (todas?.[c.id] ?? []).filter((p) => normal(`${p.nome} ${p.email ?? ''}`).includes(b)) })).filter((g) => g.l.length)
  const lidos = Object.keys(todas ?? {}).length
  return (
    <section className="painel bp">
      <p className="secao"><Ic n="users" t={18} /> Buscar pessoa em todos os clientes</p>
      <label className="cl-busca pe-busca"><Ic n="search" t={18} /><input type="search" placeholder="Nome ou e-mail" aria-label="Buscar pessoa por nome ou e-mail em todos os clientes" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
      {erro && <p className="erro">{erro}</p>}
      {b.length < 2 ? <p className="dica">Digite ao menos 2 letras do nome ou do e-mail. Vale para o Nosso Time e o Time em Campo de todos os clientes.</p>
        : !grupos.length ? <p className="dica">{lidos < clientes.length ? `Procurando… ${lidos} de ${clientes.length} clientes lidos.` : 'Ninguém com esse nome ou e-mail.'}</p>
        : grupos.map(({ c, l }) => (
          <div key={c.id} className="bp-cli">
            <p className="bp-cli-t">{c.nome}</p>
            <Pessoas cli={c} pessoas={l} clientes={clientes} recarregar={() => carregarUm(c)} semTitulo />
          </div>
        ))}
    </section>
  )
}

function AbaPessoas({ clientes, equipe }: { clientes: Cliente[]; equipe: ReactNode }) {
  const [convidar, setConvidar] = useState(false)
  return (
    <>
      <div className="bp-topo">
        <h2>Pessoas</h2>
        <button type="button" className={convidar ? 'quieto' : 'primario'} aria-expanded={convidar} onClick={() => setConvidar(!convidar)}><Ic n="mailplus" t={18} /><span>{convidar ? 'Voltar à busca' : 'Convidar pessoa'}</span></button>
      </div>
      {convidar ? <>{equipe}<Convites clientes={clientes} /></> : <BuscaPessoas clientes={clientes} />}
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
      <section className="painel gerar-topo cv-topo">
        <div className="cv-cab"><span className="cv-cab-ic"><Ic n="mailplus" t={22} /></span><div><p className="cv-cap">Novo convite</p><h2 className="cv-h">Convidar pessoa</h2></div></div>
        <p className="dica">Escolha o cliente e o tipo de pessoa. Serve para o Time em Campo e para o Nosso Time.</p>
        <Seletor clientes={clientes} atual={sel} escolher={setSel} />
        {cliente ? <GerarConvite key={cliente.id} c={cliente} aoGerar={() => void carregar()} /> : <p className="dica">Toque acima para escolher o cliente.</p>}
      </section>
      {cliente && <PessoasDoCliente key={cliente.id} cli={cliente} clientes={clientes} />}
      <p className="secao cv-lista-t">Convites</p>
      <div className="chips" role="group" aria-label="Filtrar convites">
        <button className={'chip' + (!mostrarTodos ? ' on' : '')} onClick={() => setMostrarTodos(false)}>Valendo</button>
        <button className={'chip' + (mostrarTodos ? ' on' : '')} onClick={() => setMostrarTodos(true)}>Todos</button>
      </div>
      {erro && <p className="erro">{erro}</p>}
      {todos === null && <p className="dica">Carregando…</p>}
      {todos && !lista.length && <p className="painel dica">Nenhum convite {mostrarTodos ? '' : 'valendo agora'}.</p>}
      {lista.map((c) => {
        const s = situacaoConvite(c)
        return (
          <article key={c.cli.id + c.hash} className={'cartao-cli cv-item cv-' + s}>
            <span className="cv-item-ic" aria-hidden="true"><Ic n={s === 'valendo' ? 'clock' : s === 'usado' ? 'check' : 'x'} t={18} /></span>
            <div className="cli-info">
              <b>{c.cli.nome}</b>
              <span className="dica">{c.app === 'nt' ? 'Nosso Time · ' : 'Time em Campo · '}{c.master ? 'ADM master' : c.adm ? 'ADM' : ''}{(c.master || c.adm) && c.app === 'nt' ? ' · ' : ''}{c.role === 'adm_operacao' ? (c.master ? '' : 'ADM') : c.role === 'secretario' ? 'Secretário(a)' : c.role === 'gabinete' || c.role === 'assessoria' ? 'Gabinete do Secretário' : c.role === 'setor' ? 'Servidor(a)' : c.role === 'prefeito' ? 'Prefeito(a)' : c.role === 'vice_prefeito' ? 'Vice-prefeito(a)' : c.role === 'gabinete_prefeito' ? 'Gabinete do Prefeito' : c.modulos ? rotuloModulos(c.modulos) : c.role === 'inspetor' ? 'Inspetor(a)' : c.app === 'nt' ? 'Membro' : 'Operador(a) de chamados'}{c.nome_sugerido ? ` · ${c.nome_sugerido}` : ''} · criado {quando(c.criado_em)}</span>
              <span className={'status ' + (s === 'valendo' ? 'st-imp' : s === 'usado' ? 'st-ok' : 'st-sus')}>{s === 'valendo' ? `Valendo até ${quando(c.expira_em)}` : s === 'usado' ? `Usado ${quando(c.usado_em)}` : s === 'vencido' ? 'Vencido' : 'Revogado'}</span>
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
  useEffect(() => { void carregarApagados().then(setL).catch((x) => setErro(traduzirErro(x))) }, [])
  // dono 22/12: "No time Adm entra sem senha em tudo" — restaurar vai direto, sem senha
  const restaurar = async (c: ClienteApagado) => {
    setErro(''); setFazendo(c.id)
    try { const n = await restaurarCliente(c); restaurado(n); setL((x) => (x ?? []).filter((y) => y.id !== c.id)) } catch (x) { setErro(x instanceof Error ? x.message : traduzirErro(x)) }
    setFazendo('')
  }
  return (
    <section className="painel">
      <p className="secao"><Ic n="trash" t={18} /> Lixeira de clientes (30 dias)</p>
      {erro && <p className="erro">{erro}</p>}
      {l === null && !erro && <p className="dica">Carregando…</p>}
      {l && !l.length && !erro && <p className="dica">A lixeira está vazia. Cliente apagado fica aqui por 30 dias e pode ser restaurado.</p>}
      {(l ?? []).map((c) => (
        <article key={c.id} className="cartao-cli">
          <div className="cli-info"><b>{c.nome}</b><span className="dica">{c.prefeitura ? `${c.prefeitura} · ` : ''}Apagado {quando(c.apagado_em)} · volta como estava, com tudo</span></div>
          <button className="primario" disabled={fazendo === c.id} onClick={() => void restaurar(c)}>{fazendo === c.id ? 'Restaurando…' : 'Restaurar'}</button>
        </article>
      ))}
    </section>
  )
}

/* ------------------------------------------------------------------ app */
export default function App() {
  const [usuario, setUsuario] = useState<User | null | undefined>(undefined)
  const [clientes, setClientes] = useState<Cliente[] | null>(null)
  const [aba, setAba] = useState<Aba>('inicio')
  const [novo, setNovo] = useState<ModeloId | null>(null)
  // dono 08/12: "Nova secretaria" dentro de uma prefeitura/governo que já existe
  const [novoEm, setNovoEm] = useState<Cliente | null>(null)
  const novaSecretaria = (c: Cliente) => { setNovoEm(c); setNovo(c.modelo); setAba('clientes'); window.scrollTo(0, 0) }
  const [foco, setFoco] = useState<Foco | null>(null)
  const [erro, setErro] = useState('')
  const grande = useTelaGrande(), telaEscolhida = useTela()
  // no celular a navegação é sempre a de cartões por nível (um passo de cada vez)
  const tela = grande ? telaEscolhida : '3'
  const [selG, setSelG] = useState(() => { try { return localStorage.getItem('adm-cliente') ?? '' } catch { return '' } })
  const [areaG, setAreaG] = useState<Area | null>(null)
  const [grupoG, setGrupoG] = useState('')
  const [nivel, setNivel] = useState<'inicio' | 'grupo' | 'cliente'>('inicio')
  const ap = useAparencia()
  // dono 24/12: 9 layouts cinematográficos no computador, além do visual de hoje
  const layout = useLayout(), cine = layout !== 'hoje'
  const [folha, setFolha] = useState<'' | 'mais' | 'criar' | 'foto'>('')
  const [avisoFoto, setAvisoFoto] = useState('')
  // acesso: o dono ou alguém ativo na equipe do Time ADM (convite do dono, 30/11)
  const [acesso, setAcesso] = useState<boolean | undefined>(undefined)
  const [conviteAdm, setConviteAdm] = useState(tokenDoLink)
  const vez = useRef(0)
  const conferir = (u: User | null) => { const n = ++vez.current; void temAcesso(u).then((ok) => { if (n === vez.current) setAcesso(ok) }) }
  useEffect(() => aoMudarSessao((u) => { setAcesso(undefined); setUsuario(u); conferir(u) }), [])
  // dono 22/12: a faixa "O banco recusou a gravação" voltava toda hora. Recusa passageira logo depois de entrar
  // renova o login e lê de novo (lerFirme); a faixa some sozinha quando a leitura dá certo e ao sair da conta.
  useEffect(() => {
    if (!usuario) { setErro(''); setClientes(null); return }
    if (!acesso) return
    let vivo = true
    void lerFirme(() => carregarClientes().then(corrigirMaceio), () => renovarLogin())
      .then((l) => { if (vivo) { setClientes(l); setErro('') } })
      .catch((x) => { if (vivo) setErro(recusado(x) ? 'O banco recusou a leitura da lista de clientes, mesmo depois de renovar o login. Saia e entre de novo no Time ADM; se continuar, as regras do banco precisam ser publicadas de novo.' : traduzirErro(x)) })
    return () => { vivo = false }
  }, [usuario, acesso])

  // dono 27/12: o painel só abre depois de aceitar a versão atual do termo de uso (src/termo)
  const aceitouTermo = useAceiteDoTermo(usuario && acesso ? usuario.uid : undefined)
  if (usuario === undefined || (usuario && acesso === undefined)) return <main className="entrada"><p className="dica">Carregando…</p></main>
  if (conviteAdm && !acesso) return <EntrarConviteAdm token={conviteAdm} logado={Boolean(usuario)} pronto={() => { setConviteAdm(''); conferir(auth.currentUser) }} />
  if (!acesso) return <Entrar usuario={usuario} />
  if (!aceitouTermo) return <main className="entrada"><p className="dica">Carregando…</p></main>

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
  const atualGTopo = clientes?.find((c) => c.id === selG) ?? clientes?.[0]
  // dono 13/12: três aparências (Aurora, Cockpit, Marca); as telas são as mesmas, a navegação muda com a aparência
  const NAV = ITENS.filter((i) => i.a !== 'ia' || ehDono(usuario))
  const irAba = (a: Aba) => { setFolha(''); if (a === 'clientes') { setNovo(null); if (aba === 'clientes') setNivel('inicio') } setAba(a); window.scrollTo(0, 0) }
  const criarCliente = () => { setFolha(''); setAba('clientes'); setNovoEm(null); setNovo('prefeitura'); window.scrollTo(0, 0) }
  // sugestão 46: Sala de demonstração (só o dono)
  const abrirDemo = () => { setFolha(''); setNovo(null); setAba('demo'); window.scrollTo(0, 0) }
  const convidarPessoa = () => { setFolha(''); setNovo(null); setAba('convites'); window.scrollTo(0, 0) }
  const irInicio = () => { setFolha(''); setNovo(null); setNivel('inicio'); setAba('inicio'); window.scrollTo(0, 0) }
  const arvore = grande && tela === '1' && clientes && clientes.length > 0 && <Arvore clientes={clientes} atual={atualGTopo?.id ?? ''} escolher={(id) => { irPara(id, null); setNovo(null); setAba('clientes') }} editar={(id) => abrirDoInicio(id, 'editar')} />
  const mudar = (n: Cliente) => setClientes((l) => (l ?? []).map((x) => (x.id === n.id ? n : x)))
  const irPara = (cli: string, area: Area | null, modo?: string) => { setSelG(cli); setAreaG(area); try { localStorage.setItem('adm-cliente', cli) } catch { /* */ } const c = clientes?.find((x) => x.id === cli); if (c) setGrupoG(grupoDe(c)); setFoco((f) => ({ cli, area, modo, n: (f?.n ?? 0) + 1 })) }
  const abrirDoInicio = (cli: string, modo?: string) => { irPara(cli, modo ? 'ajustes' : null, modo); setNivel('cliente'); setNovo(null); setAba('clientes'); window.scrollTo(0, 0) }
  const irAtalho = (a: Atalho) => { window.scrollTo(0, 0); if (a === 'novo') { setAba('clientes'); setNovo('prefeitura') } else { setNovo(null); setAba(a === 'pessoas' ? 'convites' : a); if (a === 'clientes') setNivel('inicio') } }
  const focar = (cli: string, area: Foco['area']) => { irPara(cli, area); setNivel('cliente'); setNovo(null); setAba('clientes') }
  const atualG = clientes?.find((c) => c.id === selG) ?? clientes?.[0]
  const torre = (grandeModo: boolean) => clientes && <Torre clientes={clientes} foco={foco} semSeletor={grandeModo} soConteudo={grandeModo} aoEscolher={setSelG} aoArea={grandeModo ? setAreaG : undefined} novoCliente={() => { setNovoEm(null); setNovo('prefeitura') }} novaSecretaria={novaSecretaria} ajustes={(c, m) => <CartaoCliente key={c.id + (m ?? '')} c={c} todos={clientes} aoMudar={mudar} inicio={m} apagado={(id) => setClientes((l) => (l ?? []).filter((x) => x.id !== id))} />} />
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
  const titulo = NAV.find((i) => i.a === aba)?.t ?? 'Início'
  return (
    <div className={'app ap-' + ap + (cine ? ` cine cine-${layout}` : '')}>
      <header className="topo">
        {/* tocar na marca volta sempre para a tela inicial */}
        <button type="button" className="ir-inicio" title="Início" aria-label="Voltar ao início" onClick={irInicio}>
          <img className="marca" src={iconeNT} alt="Nosso Time" />
          <img className="marca-logo" src={logoNT} alt="" aria-hidden="true" />
          <div className="titulo"><b>ADM</b><small>Painel mestre do ecossistema</small></div>
        </button>
        <h1 className="topo-pagina">{titulo}</h1>
        <span className="topo-espaco" aria-hidden="true" />
        {/* botão Início visível (pedido do dono 30/11); no celular a barra de baixo já tem o Início */}
        <button type="button" className="quieto btn-inicio ic-topo" title="Tela inicial" aria-label="Ir para a tela inicial" onClick={irInicio}>
          <Ic n="home" t={19} /><span>Início</span>
        </button>
        {/* dono 14/12: a pessoa coloca a própria foto no perfil (vale nos 4 apps) */}
        <button type="button" className="quieto ic-topo btn-minha-foto" title="Minha foto" aria-label="Minha foto do perfil" onClick={() => { setAvisoFoto(''); setFolha('foto') }}>
          <span className="minha-foto-av"><FotoOu uid={auth.currentUser?.uid}><Ic n="perfil" t={19} /></FotoOu></span>
        </button>
        <BotaoSuporte />
        <a className="quieto ic-topo" href="#termo" title="Termo de uso e privacidade" aria-label="Termo de uso e privacidade"><Ic n="shield" t={19} /></a>
        <BotaoLayout />
        {!cine && <BotaoAparencia />}
        <BotaoAtualizar className="quieto ic-topo" />
        <button type="button" className="quieto sair ic-topo" title="Sair" aria-label="Sair" onClick={() => void sair()}><Ic n="sair" t={19} /><span>Sair</span></button>
        <AvisoVersao />
        <JanelaSenha confirmar={confirmarPin} />
      </header>
      <NavLateral ap={ap} cine={cine} itens={NAV} aba={aba} ir={irAba} extra={ap === 'cockpit' && !cine ? arvore : null} acoes={<>
        <button type="button" className="primario" title="Novo cliente" onClick={criarCliente}><Ic n="plus" t={18} l={2.4} /><span>Novo cliente</span></button>
        <button type="button" className="quieto" title="Convidar pessoa" onClick={convidarPessoa}><Ic n="mailplus" t={18} /><span>Convidar pessoa</span></button>
        {ehDono(usuario) && <button type="button" className="quieto btn-demo" title="Demonstração" onClick={abrirDemo}><Ic n="app" t={18} /><span>Demonstração</span></button>}
      </>} />
      <main className={'conteudo' + (telaGrande ? ' tg-largo' : '') + (cine && aba === 'inicio' ? ' cn-cheio' : '')}>
        {erro && <p className="erro">{erro}</p>}
        {clientes === null ? <p className="dica">Carregando clientes…</p> : (
          <>
            {layout !== 'hoje' && aba !== 'inicio' && !novo && <CabecaDaAba layout={layout} aba={aba} clientes={clientes} cliente={niveis && nivel !== 'inicio' ? atualG : undefined} />}
            {aba === 'inicio' && <Inicio4 layout={layout} clientes={clientes} abrir={abrirDoInicio} ir={irAtalho} dono={ehDono(usuario)} nome={(usuario?.displayName ?? '').trim().split(/\s+/)[0] ?? ''} ap={ap} />}
            {aba === 'clientes' && (novo
              ? <NovoCliente key={novoEm?.id ?? 'novo'} modeloInicial={novo} instituicao={novoEm ?? undefined} dentroDe={novaSecretaria} clientes={clientes} fechar={(l) => { setNovo(null); setNovoEm(null); if (l?.length) { setClientes((x) => [...(x ?? []).filter((y) => !l.some((z) => z.id === y.id)), ...l].sort((a, b) => a.nome.localeCompare(b.nome))); try { localStorage.setItem('adm-cliente', l[0].id) } catch { /* */ } void carregarClientes().then(corrigirMaceio).then(setClientes).catch(() => undefined) } }} />
              : !niveis ? torre(false)
              : (
                <div className={'tg tg-' + tela}>
                  {(ap !== 'cockpit' || cine) && arvore && <div className="tg-arvore-topo">{arvore}</div>}
                  {nivel !== 'inicio' && <Caminho partes={caminho()} />}
                  {tela !== '3' && nivel === 'inicio' && <CartoesGrupos clientes={clientes} abrirGrupo={(g) => { setGrupoG(g); setNivel('grupo') }} abrirCliente={(id) => { irPara(id, null); setNivel('cliente') }} novoCliente={criarCliente} />}
                  {tela === '1' && nivel !== 'inicio' && atualG && (
                    <div className="tg-grade tg-g1">
                      <Funcoes c={atualG} area={areaG} abrir={(a) => irPara(atualG.id, a)} />
                      <div className="tg-centro">{torre(true)}</div>
                    </div>
                  )}
                  {tela === '2' && nivel !== 'inicio' && atualG && (
                    <div className="tg-grade tg-g2">
                      <Coluna titulo="Prefeituras" busca={grupos.length > 8} itens={grupos} chave={(g) => g.nome} nome={(g) => g.nome} extra={(g) => String(g.clientes.length)} atual={grupoAtual} escolher={(g) => setGrupoG(g.nome)} />
                      <Coluna titulo="Secretarias" busca={doGrupo.length > 8} itens={doGrupo} chave={(c) => c.id} nome={(c) => c.nome} atual={atualG.id} escolher={(c) => irPara(c.id, null)} />
                      <Funcoes c={atualG} area={areaG} abrir={(a) => irPara(atualG.id, a)} />
                      <div className="tg-centro">{torre(true)}</div>
                    </div>
                  )}
                  {tela === '3' && (nivel === 'inicio'
                    ? <CartoesGrupos clientes={clientes} abrirGrupo={(g) => { setGrupoG(g); setNivel('grupo') }} abrirCliente={(id) => { irPara(id, null); setNivel('cliente') }} novoCliente={criarCliente} />
                    : nivel === 'grupo'
                      ? <CartoesSecretarias key={grupoAtual} clientes={doGrupo} abrirCliente={(id) => { irPara(id, null); setNivel('cliente') }} novaSecretaria={doGrupo.some((c) => c.modelo !== 'secretaria') ? () => novaSecretaria(doGrupo.find((c) => c.modelo !== 'secretaria' && !c.gabinete) ?? doGrupo.find((c) => c.modelo !== 'secretaria')!) : undefined} />
                      : <div className="tg-centro">{torre(true)}</div>)}
                </div>
              ))}
            {aba === 'aovivo' && <AoVivo clientes={clientes} abrir={focar} />}
            {aba === 'ia' && ehDono(usuario) && <IaDosApps clientes={clientes} />}
            {aba === 'robo' && <>{ehDono(usuario) && <AvisosRobos />}<RoboArquivos /></>}
            {aba === 'demo' && ehDono(usuario) && <SalaDemo aoMudar={() => void carregarClientes().then(corrigirMaceio).then(setClientes).catch(() => undefined)} />}
            {aba === 'acessos' && <Acessos clientes={clientes} />}
            {aba === 'conexoes' && <Conexoes clientes={clientes.filter((c) => !c.demo)} />}
            {aba === 'relatorios' && <Relatorios clientes={clientes} />}
            {aba === 'convites' && <AbaPessoas clientes={clientes} equipe={ehDono(usuario) ? <EquipeAdm confirmarPin={confirmarPin} /> : null} />}
            {/* dono 22/12: a Lixeira é uma aba própria, fácil de achar; o Registro (histórico) sai da frente e fica guardado aqui dentro */}
            {aba === 'registro' && <><Apagados restaurado={(c) => setClientes((l) => [...(l ?? []).filter((x) => x.id !== c.id), c].sort((a, b) => a.nome.localeCompare(b.nome)))} />
              <details className="painel lx-historico"><summary>Histórico do Time ADM e ferramentas</summary>
                <SenhaPin /><Registro abrir={focar} />
                <p className="secao">Trazer dados de outro sistema</p>
                <TrazerSaude jaExiste={clientes.some((c) => c.id === ORGAO_SAUDE)} criado={(c) => setClientes((l) => [...(l ?? []).filter((x) => x.id !== c.id), c].sort((a, b) => a.nome.localeCompare(b.nome)))} />
              </details></>}
          </>
        )}
      </main>
      <BarraInferior ap={ap} itens={NAV} aba={aba} ir={irAba} maisAberto={folha === 'mais'} abrirMais={() => setFolha('mais')} abrirCriar={() => setFolha('criar')} />
      {folha === 'mais' && <FolhaMais ap={ap} itens={NAV} ir={irAba} fechar={() => setFolha('')} novoCliente={criarCliente} convidar={convidarPessoa} demo={ehDono(usuario) ? abrirDemo : undefined} sair={() => { setFolha(''); void sair() }} minhaFoto={() => { setAvisoFoto(''); setFolha('foto') }} />}
      {folha === 'foto' && auth.currentUser && (
        <Folha titulo="Minha foto do perfil" fechar={() => setFolha('')}>
          <TrocarFoto uid={auth.currentUser.uid} nome={auth.currentUser.displayName ?? ''} aoMudar={setAvisoFoto} />
          {avisoFoto && <p className="dica" role="status">{avisoFoto}</p>}
          <p className="dica">A mesma foto aparece no Nosso Time, no Time em Campo, no Time Resolve e aqui.</p>
        </Folha>
      )}
      {folha === 'criar' && <FolhaCriar fechar={() => setFolha('')} novoCliente={criarCliente} convidar={convidarPessoa} demo={ehDono(usuario) ? abrirDemo : undefined} />}
    </div>
  )
}
