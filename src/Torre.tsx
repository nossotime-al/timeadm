import { cancelou, pedirSenha } from './PedirSenha'
import { FotoOu } from './fotoPerfil'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { EscolherFormularios } from './Formularios'
import {
  DONO, auth, ehDono, SITE_OPERACAO, SITE_NOSSOTIME, instituicaoDe, apagarConvite, atividadeNT, auditoriaNT, carregarConvites, carregarRegistro, carregarUsuarios, chamadosDoCliente, espacoUsado, estaOnline,
  apagarMembroNT, apagarPessoaOp, liberarEmailSeSemAcesso, membrosNT, promoverPessoa, darAcessoNT, editarDadosPessoa, moverPessoa, mesmaInstituicao, trocarEmailLogin, darAcessoOp, setoresNT, TIPOS_GABINETE, editarMembroNT, editarPessoaOp, inspecoesDoCliente, lixeiraDoCliente, normal, pendenciasDoCliente, percentualNT, unidadesDoCliente, marcaDe, mudarAtivo, presencaDoCliente, redefinirSenha, registrarAcesso, revogarConvite, rotuloModulos, situacaoConvite, tamanho, traduzirErro,
  type Acesso, type AgendaNT, type ModulosEquipe, type ChamadoOp, type ItemNT, type ReuniaoNT, type UnidadeOp, type Cliente, type Convite, type InspecaoOp, type ItemLixeira, type MembroNT, type Presenca, type Usuario,
  chefesDaInstituicao, salvarTelasLiberadas, telasLiberadas, type ChefeTela, marcarAntessala, chefeDe, CHEFES_NT, ciclosDaPasta, guardarCiclo, type Ciclo,
} from './lib'
import './torre.css'
import { Seletor, lembrarRecente } from './Seletor'
import { AvisosCliente } from './Avisos'
import { Ic, type NomeIcone } from './icones'
import { useAparencia } from './Aparencia'
import { EntrarComo } from './EntrarComo'
import { carregarEntradas, entrarNoCliente, type EntradaRegistro } from './entrarComo'

/*
 * Time ADM · Modelo 3 "Torre de controle" (escolhido pelo dono em 29/11).
 * Em cima troca de cliente com um toque; quadros grandes com os números; cada quadro abre a lista.
 * LGPD: senha nunca aparece (só "Redefinir senha"); conversas só em números; cada área aberta fica no Registro.
 */
const quando = (ms?: number) => (ms ? new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '')
const hora = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Maceio', hour: '2-digit', minute: '2-digit' })
const haQuanto = (ms?: number) => {
  if (!ms) return 'nunca visto'
  const m = Math.round((Date.now() - ms) / 60e3)
  return m < 2 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : m < 2880 ? 'ontem' : quando(ms)
}
export const ABERTO = (s: string) => s === 'aberto' || s === 'andamento'
const NOME_OP: Record<string, string> = { adm_operacao: 'ADM', inspetor: 'Inspetor(a)', operador_chamados: 'Operador(a) de chamados' }
type Modo = '' | 'editar' | 'apagar' | 'promover' | 'entrar'
export const NOME_NT: Record<string, string> = { prefeito: 'Prefeito(a)', vice_prefeito: 'Vice-prefeito(a)', gabinete_prefeito: 'Gabinete do Prefeito', secretario: 'Secretário(a)', gabinete: 'Gabinete do Secretário', assessoria: 'Gabinete do Secretário', setor: 'Servidor(a)' }
const PRIO: Record<string, string> = { urgente: 'ru', Urgente: 'ru', regular: 'al', Regular: 'al', media: 'al', Média: 'al' }

export type Dados = {
  usuarios: Usuario[]; membros: MembroNT[]; presenca: Record<string, Presenca>
  chamados: ChamadoOp[]; inspecoes: InspecaoOp[]; lixeiraOp: ItemLixeira[]; unidades: UnidadeOp[]; pendencias: Awaited<ReturnType<typeof pendenciasDoCliente>>
  nt: Awaited<ReturnType<typeof atividadeNT>> | null
}
export async function carregarTudo(c: Cliente): Promise<Dados> {
  const nt = Boolean(c.modulos.nosso_time)
  const [usuarios, presenca, chamados, inspecoes, lixeiraOp, aud, ativ, unidades, pendencias] = await Promise.all([
    carregarUsuarios(c.id).catch(() => []), presencaDoCliente(c).catch(() => ({})), chamadosDoCliente(c.id).catch(() => []),
    inspecoesDoCliente(c.id).catch(() => []), lixeiraDoCliente(c.id).catch(() => []),
    nt ? auditoriaNT(c).catch(() => null) : null, nt ? atividadeNT(c).catch(() => null) : null,
    unidadesDoCliente(c.id).catch(() => []), pendenciasDoCliente(c.id).catch(() => []),
  ])
  return { usuarios, membros: aud?.membros ?? [], presenca, chamados, inspecoes, lixeiraOp, unidades, pendencias, nt: ativ }
}

/** Só as pessoas (mais leve que carregarTudo), para a aba "Pessoas e convites". */
export async function carregarPessoas(c: Cliente): Promise<Pessoa[]> {
  const nt = Boolean(c.modulos.nosso_time)
  const [usuarios, presenca, aud] = await Promise.all([carregarUsuarios(c.id).catch(() => []), presencaDoCliente(c).catch(() => ({})), nt ? auditoriaNT(c).catch(() => null) : null])
  return juntarPessoas({ usuarios, membros: aud?.membros ?? [], presenca, chamados: [], inspecoes: [], lixeiraOp: [], unidades: [], pendencias: [], nt: null })
}

/** Pessoas do cliente nos dois apps, juntas por uid (uma pessoa pode estar nos dois). */
export type Pessoa = { uid: string; nome: string; email?: string; papeis: string[]; ativo: boolean; op?: Usuario; nt?: MembroNT; p?: Presenca }
export function juntarPessoas(d: Dados): Pessoa[] {
  const m = new Map<string, Pessoa>()
  for (const u of d.usuarios) m.set(u.uid, { uid: u.uid, nome: u.nome || u.email, email: u.email, papeis: [`${u.role !== 'adm_operacao' && u.modulos ? rotuloModulos(u.modulos) : NOME_OP[u.role] ?? u.role} · Time em Campo`], ativo: u.ativo, op: u })
  for (const x of d.membros) {
    const papel = `${NOME_NT[x.tipo] ?? x.tipo}${x.adm ? ' · ADM' : ''}${x.antessala ? ' · Antessala' : ''} · Nosso Time`
    const a = m.get(x.uid)
    if (a) { a.papeis.push(papel); a.ativo = a.ativo || x.ativo; a.email ||= x.email; a.nt = x } else m.set(x.uid, { uid: x.uid, nome: x.nome || x.email || '(sem nome)', email: x.email, papeis: [papel], ativo: x.ativo, nt: x })
  }
  for (const p of m.values()) p.p = d.presenca[p.uid]
  return [...m.values()].sort((a, b) => Number(estaOnline(b.p)) - Number(estaOnline(a.p)) || (b.p?.visto_em ?? 0) - (a.p?.visto_em ?? 0) || a.nome.localeCompare(b.nome, 'pt-BR'))
}

/* Os 3 modelos aprovados do painel do cliente (o dono escolhe no 🎨; Torre é o padrão). */
export type Painel = 'torre' | 'espelho' | 'ficha'
export const PAINEIS: { id: Painel; nome: string; dica: string }[] = [
  { id: 'torre', nome: 'Torre de controle', dica: 'quadros grandes (padrão)' },
  { id: 'espelho', nome: 'Espelho do cliente', dica: 'Resumo, Pessoas, Atividade, Ajustes' },
  { id: 'ficha', nome: 'Ficha única', dica: 'tudo numa página, em linhas' },
]
/** B3-19 (dono 07/12): um visual só. O painel do cliente é sempre a Torre. */
export const lerPainel = (): Painel => 'torre'
export function definirPainel(p: Painel) { try { localStorage.setItem('adm-painel', p) } catch { /* */ } window.dispatchEvent(new Event('adm-painel')) }
function usePainel() {
  const [p, setP] = useState<Painel>(lerPainel)
  useEffect(() => { const f = () => setP(lerPainel()); window.addEventListener('adm-painel', f); return () => window.removeEventListener('adm-painel', f) }, [])
  return p
}
const MODULOS_NOMES: [keyof Cliente['modulos'], string][] = [['inspecao', 'Inspeção'], ['chamados', 'Chamados'], ['nosso_time', 'Nosso Time']]

export type Area = 'avisos' | 'pessoas' | 'comandos' | 'chamados' | 'inspecoes' | 'escolas' | 'reunioes' | 'agenda' | 'estrutura' | 'conversas' | 'mais' | 'ajustes'

export type Foco = { cli: string; area: Area | null; n: number; modo?: string }
export function Torre({ clientes, ajustes, novoCliente, novaSecretaria, foco, semSeletor, aoEscolher, soConteudo, aoArea }: { clientes: Cliente[]; ajustes: (c: Cliente, modo?: string) => ReactNode; novoCliente: () => void; novaSecretaria?: (c: Cliente) => void; foco?: Foco | null; semSeletor?: boolean; aoEscolher?: (id: string) => void; soConteudo?: boolean; aoArea?: (a: Area | null) => void }) {
  const [modoAjustes, setModoAjustes] = useState('')
  const [sel, setSel] = useState(() => { try { return localStorage.getItem('adm-cliente') || clientes[0]?.id || '' } catch { return clientes[0]?.id || '' } })
  const cli = clientes.find((c) => c.id === sel) ?? clientes[0]
  const [dados, setDados] = useState<Dados | null>(null)
  const [area, setArea] = useState<Area | null>(null)
  const painelEscolhido = usePainel()
  const painel = soConteudo ? 'torre' : painelEscolhido
  const [erro, setErro] = useState('')
  async function carregar() {
    if (!cli) return
    setDados(null); setErro('')
    try { setDados(await carregarTudo(cli)) } catch (x) { setErro(traduzirErro(x)) }
  }
  useEffect(() => {
    const p = pendente.current; pendente.current = null
    setArea(p); setModoAjustes(pendenteModo.current); pendenteModo.current = ''; if (!cli) return
    try { localStorage.setItem('adm-cliente', cli.id) } catch { /* */ }
    lembrarRecente(cli.id); aoEscolher?.(cli.id)
    void registrarAcesso(cli, p ?? 'resumo'); void carregar()
  }, [cli?.id])
  const pendente = useRef<Area | null>(null)
  const pendenteModo = useRef('')
  useEffect(() => {
    if (!foco) return
    if (foco.cli === cli?.id) { if (foco.area) { abrir(foco.area); if (foco.modo) setModoAjustes(foco.modo) } else setArea(null) } else { pendente.current = foco.area; pendenteModo.current = foco.modo ?? ''; setSel(foco.cli) }
  }, [foco?.n])
  useEffect(() => { aoArea?.(area) }, [area])
  function abrir(a: Area) { setModoAjustes(''); setArea(a); if (cli) void registrarAcesso(cli, a); window.scrollTo({ top: 0 }) }

  if (!cli) return <><p className="painel dica">Nenhum cliente ainda.</p><button className="primario largo" onClick={novoCliente}>＋ Novo cliente</button></>
  const pessoas = dados ? juntarPessoas(dados) : []
  const online = pessoas.filter((p) => estaOnline(p.p)).length
  const itens = dados?.nt?.itens ?? []
  const agora = Date.now()
  const cmdAbertos = itens.filter((i) => ABERTO(i.status)), cmdAtrasados = cmdAbertos.filter((i) => (i.prazo ?? Infinity) < agora)
  const chAbertos = (dados?.chamados ?? []).filter((c) => ABERTO(c.status)), chUrg = chAbertos.filter((c) => /urgente/i.test(c.prioridade))
  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0)
  const inspMes = (dados?.inspecoes ?? []).filter((i) => i.status === 'completed' && i.dia >= inicioMes.toISOString().slice(0, 10)).length
  const semana = agora + 7 * 864e5
  const reuSemana = (dados?.nt?.reunioes ?? []).filter((r) => r.quando >= agora - 864e5 && r.quando <= semana).length
  const agendaProx = (dados?.nt?.agenda ?? []).filter((x) => x.quando >= agora - 36e5 && x.quando <= agora + 7 * 864e5).length
  const lixo = (dados?.lixeiraOp.length ?? 0) + (dados?.nt?.lixeira.length ?? 0)
  const nt = Boolean(cli.modulos.nosso_time)

  function abrirAjustes(m: string) { abrir('ajustes'); setModoAjustes(m) }
  const conteudo = (a: Area) => a === 'ajustes' ? ajustes(cli, modoAjustes) : !dados ? <p className="dica">Carregando…</p> : (
    <>
      {a === 'pessoas' && <Pessoas cli={cli} pessoas={pessoas} recarregar={carregar} clientes={clientes} />}
      {a === 'comandos' && <ListaComandos itens={itens} />}
      {a === 'chamados' && <ListaChamados chamados={dados.chamados} />}
      {a === 'inspecoes' && <ListaInspecoes l={dados.inspecoes} />}
      {a === 'reunioes' && <ListaReunioes l={dados.nt?.reunioes ?? []} />}
      {a === 'agenda' && <ListaAgenda l={dados.nt?.agenda ?? []} />}
      {a === 'escolas' && <Escolas dados={dados} />}
      {a === 'estrutura' && <Estrutura nt={dados.nt} />}
      {a === 'conversas' && <Conversas c={dados.nt?.conversas} />}
      {a === 'mais' && <Mais cli={cli} dados={dados} />}
      {a === 'avisos' && <AvisosCliente cli={cli} clientes={clientes} />}
    </>
  )
  const resolvidos = (dados?.chamados ?? []).filter((c) => c.status === 'resolvido').length
  const pctRes = dados?.chamados.length ? Math.round((resolvidos / dados.chamados.length) * 100) : 0
  // linhas usadas pela Ficha única e pela Atividade do Espelho
  const LINHAS: [Area, string, string, string, string, string?][] = [
    ['pessoas', '👥', 'Pessoas', 'ADM, secretário(a), equipe…', dados ? String(pessoas.filter((p) => p.ativo).length) : '…', `🟢 ${online} online`],
    ...(nt ? [['comandos', '📌', 'Comandos e chamados', 'Nosso Time', dados ? String(cmdAbertos.length) : '…', `${cmdAtrasados.length} atrasados`] as [Area, string, string, string, string, string]] : []),
    ...(cli.modulos.chamados ? [['chamados', '🛠️', 'Chamados das escolas', 'Time em Campo', dados ? String(chAbertos.length) : '…', 'abertos'] as [Area, string, string, string, string, string]] : []),
    ...(cli.modulos.inspecao ? [['inspecoes', '📋', 'Inspeções', '', dados ? String(inspMes) : '…', 'no mês'] as [Area, string, string, string, string, string]] : []),
    ...(cli.modulos.inspecao || cli.modulos.chamados ? [['escolas', '🏫', 'Escolas / unidades', 'inspeções, chamados e reincidências por unidade', dados ? String(dados.unidades.filter((u) => !u.arquivada).length) : '…', 'unidades'] as [Area, string, string, string, string, string]] : []),
    ...(nt ? [['reunioes', '📅', 'Reuniões e atas', '', dados ? String(reuSemana) : '…', 'na semana'] as [Area, string, string, string, string, string],
      ['agenda', '🗓️', 'Agenda', '', dados ? String(agendaProx) : '…', 'próximos 7 dias'] as [Area, string, string, string, string, string],
      ['estrutura', '🧭', 'Setores, blocos e pedidos', 'Meus blocos e pedidos de outras secretarias', dados ? String(dados.nt?.setores.length ?? 0) : '…', 'setores'] as [Area, string, string, string, string, string],
      ['conversas', '💬', 'Conversas', 'só números, nunca o texto', dados ? String(dados.nt?.conversas.ativasHoje ?? 0) : '…', 'hoje'] as [Area, string, string, string, string, string]] : []),
    ...(nt ? [['avisos', '📣', 'Avisos fixados', 'ficam na tela até a pessoa fechar', '›'] as [Area, string, string, string, string]] : []),
    ['mais', '📦', 'Espaço, convites e lixeira', '', dados ? String(lixo) : '…', 'na lixeira'],
    ['ajustes', '⚙️', 'Ajustes', 'convidar, logo, módulos, suspender', '›'],
  ]
  const cab = (
    <div className="torre-cab">
      {cli.logo_url ? <img src={cli.logo_url} alt="" /> : <span className="torre-brasao">🏛️</span>}
      <div><b>{cli.nome}</b><small>Nosso Time {marcaDe(cli)} · {cli.status === 'ativo' ? '● ativo' : cli.status === 'suspenso' ? '⏸️ suspenso' : '● implantando'}</small></div>
      <button className="quieto" title="Atualizar números" onClick={() => void carregar()}>↻</button>
      <div className="cab-acoes">
        <button className="primario" onClick={() => abrirAjustes('convite')}>✉️ Convidar</button>
        <button onClick={() => abrirAjustes('editar')}>✏️ Editar cliente</button>
        {novaSecretaria && cli.modelo !== 'secretaria' && <button onClick={() => novaSecretaria(cli)}>＋ Nova secretaria</button>}
        <button onClick={novoCliente}>＋ Novo cliente</button>
      </div>
      <div className="entrar-telas">
        <small>Entrar nas telas do cliente, como ADM</small>
        {(cli.modulos.inspecao || cli.modulos.chamados) && <a className="btn" href={`${SITE_OPERACAO}?orgao=${encodeURIComponent(cli.id)}`} target="_blank" rel="noopener" onClick={(e) => { e.preventDefault(); void registrarAcesso(cli, 'entrou no Time em Campo'); void entrarNoCliente('op', cli) }}>Time em Campo</a>}
        {nt && <a className="btn" href={`${SITE_NOSSOTIME}?inst=${encodeURIComponent(instituicaoDe(cli))}&org=${encodeURIComponent(cli.id)}`} target="_blank" rel="noopener" onClick={(e) => { e.preventDefault(); void registrarAcesso(cli, 'entrou no Nosso Time'); void entrarNoCliente('nt', cli) }}>Nosso Time</a>}
      </div>
    </div>
  )

  if (soConteudo && area) return <div className="torre so-conteudo">{erro && <p className="erro">{erro}</p>}{conteudo(area)}</div>
  return (
    <div className={'torre painel-' + painel}>
      {!semSeletor && <Seletor clientes={clientes} atual={cli.id} escolher={setSel} />}
      {erro && <p className="erro">{erro}</p>}

      {painel === 'espelho' ? (
        <>
          <div className="espelho-faixa">
            {cli.logo_url ? <img src={cli.logo_url} alt="" /> : <span className="torre-brasao">🏛️</span>}
            <div><b>{cli.nome}</b><small>Você está vendo como ADM · acesso registrado</small></div>
            <button className="quieto" title="Atualizar números" onClick={() => void carregar()}>↻</button>
            <button className="quieto" title="Convidar" onClick={() => abrirAjustes('convite')}>✉️</button>
            {novaSecretaria && cli.modelo !== 'secretaria' && <button className="quieto" title={`Nova secretaria em ${cli.prefeitura ?? ''}`} onClick={() => novaSecretaria(cli)}>＋ Secretaria</button>}
            <button className="quieto" title="Novo cliente" onClick={novoCliente}>＋</button>
          </div>
          <div className="espelho-abas">
            {([['resumo', 'Resumo'], ['pessoas', 'Pessoas'], ['atividade', 'Atividade'], ['ajustes', 'Ajustes']] as const).map(([k, t]) => {
              const on = k === 'resumo' ? !area : k === 'atividade' ? Boolean(area && !['pessoas', 'ajustes'].includes(area)) : area === k
              return <button key={k} className={on ? 'on' : ''} onClick={() => k === 'resumo' ? setArea(null) : abrir(k === 'atividade' ? (nt ? 'comandos' : 'chamados') : k)}>{t}</button>
            })}
          </div>
          {!area ? (
            <>
              <button className="cockpit" onClick={() => abrir('pessoas')}>
                <small>SALA DE COMANDO · AGORA</small>
                <span className="g">
                  <span><b>{dados ? pessoas.filter((p) => p.ativo).length : '…'}</b><i>pessoas · {online} online</i></span>
                  <span><b className="amarelo">{dados ? (nt ? cmdAbertos.length : chAbertos.length) : '…'}</b><i>{nt ? 'comandos abertos' : 'chamados abertos'}</i></span>
                  <span><b className="vermelho">{dados ? (nt ? cmdAtrasados.length : chUrg.length) : '…'}</b><i>{nt ? 'atrasados' : 'urgentes'}</i></span>
                  <span><b className="verde">{dados ? pctRes + '%' : '…'}</b><i>chamados resolvidos</i></span>
                </span>
              </button>
              <div className="tiles tres">
                {cli.modulos.inspecao && <Tile n={dados ? inspMes : null} t="Inspeções" s="no mês" onClick={() => abrir('inspecoes')} />}
                {nt && <Tile n={dados ? reuSemana : null} t="Reuniões" s="na semana" onClick={() => abrir('reunioes')} />}
                {nt && <Tile n={dados ? dados.nt?.conversas.ativasHoje ?? 0 : null} t="Conversas" s="hoje" onClick={() => abrir('conversas')} />}
              </div>
              <button className="t w linha-mais" onClick={() => abrir('ajustes')}><span><small>Módulos ligados</small><b>{MODULOS_NOMES.filter(([k]) => cli.modulos[k]).map(([, t]) => t).join(' · ') || 'nenhum'}</b></span><i>›</i></button>
              <button className="t w linha-mais" onClick={() => abrir('mais')}><span><small>Convites, lixeira e espaço</small><b>{dados ? `${lixo} na lixeira` : '…'}</b></span><i>›</i></button>
            </>
          ) : (
            <section className="torre-area">
              {!['pessoas', 'ajustes'].includes(area) && (
                <div className="chips">{LINHAS.filter(([k]) => !['pessoas', 'ajustes'].includes(k)).map(([k, , t]) => <button key={k} className={'chip' + (area === k ? ' on' : '')} onClick={() => abrir(k)}>{t}</button>)}</div>
              )}
              {conteudo(area)}
            </section>
          )}
        </>
      ) : painel === 'ficha' ? (
        <>
          {cab}
          <div className="ficha">
            {LINHAS.map(([k, ic, t, sub, n, s2]) => (
              <div key={k} className={'ficha-linha' + (area === k ? ' aberta' : '')}>
                <button className="ficha-topo" onClick={() => area === k ? setArea(null) : abrir(k)}>
                  <i>{ic}</i><span><b>{t}</b>{sub && <small>{sub}</small>}</span>
                  <em>{n}{s2 && <small>{s2}</small>}</em>
                </button>
                {area === k && <div className="ficha-corpo">{conteudo(k)}</div>}
              </div>
            ))}
          </div>
        </>
      ) : area ? (
        <section className="torre-area">
          <div className="ar-volta"><button className="ar-voltar" aria-label={`Voltar para ${cli.nome}`} onClick={() => setArea(null)}><Ic n="back" t={20} /></button><span>{cli.nome}</span></div>
          {conteudo(area)}
        </section>
      ) : (
        <PainelCliente cli={cli} dados={dados} online={online} pessoasAtivas={pessoas.filter((p) => p.ativo).length} nt={nt}
          n={{ cmd: cmdAbertos.length, cmdAtr: cmdAtrasados.length, ch: chAbertos.length, chUrg: chUrg.length, insp: inspMes, reu: reuSemana, agenda: agendaProx, lixo }}
          abrir={abrir} abrirAjustes={abrirAjustes} recarregar={() => void carregar()} novoCliente={novoCliente} novaSecretaria={novaSecretaria && cli.modelo !== 'secretaria' ? () => novaSecretaria(cli) : undefined} />
      )}
      <p className="torre-lgpd"><Ic n="lock" t={14} /> Senhas e textos de conversa nunca aparecem. Cada área que você abre fica no Registro.</p>
    </div>
  )
}

/* dono 13/12: Painel do cliente nas três aparências (Aurora: cartão com Convidar e Entrar como ADM, números e áreas em lista;
 * Cockpit: ativo no topo, Convidar e os dois apps, 4 números e as áreas com contagem; Marca: faixa com o nome, botão dourado, números e áreas em blocos). */
const siglaCli = (nome: string) => { const p = nome.replace(/\(.*?\)/g, ' ').split(/\s+/).filter((x) => x && !/^(de|da|do|das|dos|e)$/i.test(x)); return ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? p[0]?.[1] ?? '')).toUpperCase() }
type NumsPainel = { cmd: number; cmdAtr: number; ch: number; chUrg: number; insp: number; reu: number; agenda: number; lixo: number }
function PainelCliente({ cli, dados, online, pessoasAtivas, nt, n, abrir, abrirAjustes, recarregar, novoCliente, novaSecretaria }: { cli: Cliente; dados: Dados | null; online: number; pessoasAtivas: number; nt: boolean; n: NumsPainel; abrir: (a: Area) => void; abrirAjustes: (m: string) => void; recarregar: () => void; novoCliente: () => void; novaSecretaria?: () => void }) {
  const ap = useAparencia()
  const [apps, setApps] = useState(false)
  const v = (x: number | string) => (dados ? x : '…')
  const tc = cli.modulos.inspecao || cli.modulos.chamados
  const mods = MODULOS_NOMES.filter(([k]) => cli.modulos[k]).map(([, t]) => t).join(' · ') || 'Nenhum módulo ligado'
  const st = cli.status === 'ativo' ? 'Ativo' : cli.status === 'suspenso' ? 'Suspenso' : 'Implantando'
  const linkTC = `${SITE_OPERACAO}?orgao=${encodeURIComponent(cli.id)}`
  const linkNT = `${SITE_NOSSOTIME}?inst=${encodeURIComponent(instituicaoDe(cli))}&org=${encodeURIComponent(cli.id)}`
  const reinc = (dados?.pendencias ?? []).filter((x) => x.status === 'aberto').length
  const nums: { k: Area; t: string; v: number | string; s: string; cor?: 'vm' | 'am' | 'ok' }[] = [
    { k: 'pessoas', t: 'Pessoas', v: v(pessoasAtivas), s: `${online} online`, cor: 'ok' },
    ...(nt ? [{ k: 'comandos' as Area, t: 'Comandos', v: v(n.cmd), s: n.cmdAtr ? `${n.cmdAtr} ${n.cmdAtr === 1 ? 'atrasado' : 'atrasados'}` : 'nenhum atrasado', cor: n.cmdAtr ? 'am' as const : undefined }] : []),
    ...(cli.modulos.chamados ? [{ k: 'chamados' as Area, t: 'Chamados', v: v(n.ch), s: n.chUrg ? `${n.chUrg} ${n.chUrg === 1 ? 'urgente' : 'urgentes'}` : 'nenhum urgente', cor: n.chUrg ? 'vm' as const : undefined }] : []),
    ...(cli.modulos.inspecao ? [{ k: 'inspecoes' as Area, t: 'Inspeções', v: v(n.insp), s: 'no mês' }] : []),
  ]
  const areas: { k: Area; ic: NomeIcone; t: string; s: string; v?: number | string; alerta?: boolean }[] = [
    ...(tc ? [{ k: 'escolas' as Area, ic: 'school' as NomeIcone, t: 'Escolas e unidades', s: reinc ? `${reinc} ${reinc === 1 ? 'reincidência' : 'reincidências'}` : 'inspeções, chamados e reincidências', v: v(dados ? dados.unidades.filter((u) => !u.arquivada).length : 0), alerta: reinc > 0 }] : []),
    ...(nt ? [
      { k: 'reunioes' as Area, ic: 'cal' as NomeIcone, t: 'Reuniões e atas', s: 'na semana', v: v(n.reu) },
      { k: 'agenda' as Area, ic: 'clock' as NomeIcone, t: 'Agenda', s: 'próximos 7 dias', v: v(n.agenda) },
      { k: 'estrutura' as Area, ic: 'layers' as NomeIcone, t: 'Setores, blocos e pedidos', s: dados ? `${dados.nt?.blocos.length ?? 0} blocos · ${dados.nt?.pedidos.length ?? 0} pedidos` : 'setores, blocos e pedidos', v: v(dados?.nt?.setores.length ?? 0) },
      { k: 'conversas' as Area, ic: 'chat' as NomeIcone, t: 'Conversas', s: 'hoje · só números', v: v(dados?.nt?.conversas.ativasHoje ?? 0) },
      { k: 'avisos' as Area, ic: 'bell' as NomeIcone, t: 'Avisos fixados', s: 'ficam na tela até a pessoa fechar' },
    ] : []),
    { k: 'mais', ic: 'box', t: 'Espaço, convites e lixeira', s: 'na lixeira', v: v(n.lixo) },
    { k: 'ajustes', ic: 'gear', t: 'Ajustes', s: 'convidar, logo, módulos, suspender' },
  ]
  const entrar = (
    <>
      {tc && <a className={'btn pc-app' + (ap === 'cockpit' ? '' : ' pc-app-l')} href={linkTC} target="_blank" rel="noopener" onClick={(e) => { e.preventDefault(); void registrarAcesso(cli, 'entrou no Time em Campo'); void entrarNoCliente('op', cli) }}>{ap !== 'cockpit' && <Ic n="ext" t={17} />}Time em Campo</a>}
      {nt && <a className={'btn pc-app' + (ap === 'cockpit' ? '' : ' pc-app-l')} href={linkNT} target="_blank" rel="noopener" onClick={(e) => { e.preventDefault(); void registrarAcesso(cli, 'entrou no Nosso Time'); void entrarNoCliente('nt', cli) }}>{ap !== 'cockpit' && <Ic n="ext" t={17} />}Nosso Time</a>}
    </>
  )
  return (
    <div className={'pc pc-' + ap}>
      <section className="pc-cab" aria-label={cli.nome}>
        <div className="pc-cab-topo">
          {cli.prefeitura && <small className="pc-grupo">{cli.prefeitura}</small>}
          <span className="pc-cab-acoes">
            <button type="button" className="quieto pc-ic" title="Atualizar números" aria-label="Atualizar números" onClick={recarregar}><Ic n="refresh" t={19} /></button>
            <button type="button" className="quieto pc-ic" title="Ajustes do cliente" aria-label="Ajustes do cliente" onClick={() => abrir('ajustes')}><Ic n="gear" t={19} /></button>
          </span>
        </div>
        <div className="pc-id">
          {cli.logo_url ? <img className="pc-mono pc-logo" src={cli.logo_url} alt={'Brasão ' + cli.nome} /> : <span className="pc-mono" aria-hidden="true">{siglaCli(cli.nome)}</span>}
          <div className="pc-id-txt">
            <h2>{cli.nome}</h2>
            <p><em className={'pc-st pc-st-' + cli.status}>{st}</em><span>{mods}</span></p>
          </div>
        </div>
        <div className="pc-botoes">
          <button type="button" className="primario pc-convidar" onClick={() => abrirAjustes('convite')}><Ic n="mailplus" t={19} />Convidar</button>
          {ap === 'cockpit' ? entrar : (tc || nt) && (
            <span className="pc-entrar">
              <button type="button" className="pc-entrar-b" aria-expanded={apps} onClick={() => setApps((x) => !x)}><Ic n="ext" t={18} />Entrar como ADM</button>
              {apps && <span className="pc-entrar-l" role="group" aria-label="Entrar nas telas do cliente">{entrar}</span>}
            </span>
          )}
        </div>
      </section>
      <div className={'pc-nums q' + nums.length}>
        {nums.map((x) => (
          <button key={x.k} type="button" className="pc-n" onClick={() => abrir(x.k)}>
            <small className="pc-n-t">{x.t}</small><b>{x.v}</b><span className={'pc-n-s' + (x.cor ? ' ' + x.cor : '')}>{x.s}</span>
          </button>
        ))}
      </div>
      <section className="pc-areas" aria-label="Áreas do cliente">
        <div className="pc-areas-cab"><h3>Áreas do cliente</h3><small>{areas.length} áreas</small></div>
        <div className="pc-areas-l">
          {areas.map((a) => (
            <button key={a.k} type="button" className="pc-a" onClick={() => abrir(a.k)}>
              <span className="pc-a-ic"><Ic n={a.ic} t={19} /></span>
              <span className="pc-a-txt"><b>{a.t}</b><small className={a.alerta ? 'al' : ''}>{a.s}</small></span>
              {a.v !== undefined ? <em className="pc-a-v">{a.v}</em> : null}
              <Ic n="chev" t={16} className="pc-a-seta" />
            </button>
          ))}
        </div>
      </section>
      <div className="pc-mais">
        <button type="button" className="quieto" onClick={() => abrirAjustes('editar')}><Ic n="edit" t={17} />Editar cliente</button>
        {novaSecretaria && <button type="button" className="quieto" onClick={novaSecretaria}><Ic n="plus" t={17} />Nova secretaria</button>}
        <button type="button" className="quieto" onClick={novoCliente}><Ic n="plus" t={17} />Novo cliente</button>
      </div>
    </div>
  )
}

function Tile({ n, t, s, cor, onClick }: { n: number | null; t: string; s: string; cor?: 'amarelo' | 'vermelho'; onClick: () => void }) {
  return <button className="t" onClick={onClick}><b className={cor}>{n ?? '…'}</b><span>{t}</span><small>{s}</small></button>
}

function Filtros<T extends string>({ op, v, set }: { op: [T, string][]; v: T; set: (x: T) => void }) {
  return <div className="chips filtros" role="group">{op.map(([k, t]) => <button key={k} aria-pressed={v === k} className={'chip' + (v === k ? ' on' : '')} onClick={() => set(k)}>{t}</button>)}</div>
}

/** B2-15: liberar para esta pessoa ver a tela de um chefe (só para acompanhar; nada sai em nome do chefe). */
function VerTelaChefe({ cli, p, ocupado, fazer }: { cli: Cliente; p: Pessoa; ocupado: boolean; fazer: (f: () => Promise<void>, aviso: string) => Promise<void> }) {
  const [chefes, setChefes] = useState<ChefeTela[] | null>(null)
  const [marc, setMarc] = useState<string[]>([])
  useEffect(() => {
    void Promise.all([chefesDaInstituicao(cli), telasLiberadas(cli, p.uid)]).then(([c, t]) => { setChefes(c.filter((x) => x.uid !== p.uid)); setMarc(t) })
  }, [cli, p.uid])
  const cargo = (t: string) => t === 'prefeito' ? (cli.gabinete && /governo|estado/i.test(cli.nome) ? 'Governador(a)' : 'Prefeito(a)') : t === 'vice_prefeito' ? 'Vice' : 'Secretário(a)'
  return (
    <>
      <p className="rot">Ver a tela de um chefe</p>
      <p className="dica">{p.nome} passa a ter no Nosso Time um botão com a tela do chefe marcado, <b>só para acompanhar</b>: vê os comandos, números e ciência dele, mas não age em nome dele. Fica gravado quem liberou e quando, e o chefe vê quem acompanha a tela dele.</p>
      {!chefes ? <p className="dica">Buscando os chefes...</p> : !chefes.length ? <p className="dica">Nenhum(a) Prefeito(a), Vice ou Secretário(a) ativo(a) nesta instituição.</p> : chefes.map((c) => (
        <label key={c.uid} className="interruptor"><input type="checkbox" checked={marc.includes(c.uid)} onChange={(e) => setMarc(e.target.checked ? [...marc, c.uid] : marc.filter((x) => x !== c.uid))} /><span><b>{c.nome}</b> <small>{cargo(c.tipo)} · {c.org_nome}</small></span></label>
      ))}
      {chefes && chefes.length > 0 && <button className="primario" disabled={ocupado} onClick={() => void fazer(() => salvarTelasLiberadas(cli, p, chefes, marc), `Telas de chefe de ${p.nome} atualizadas.`)}>Salvar telas liberadas</button>}
    </>
  )
}

/** B2-18: marcar quem cuida da antessala do Prefeito/Governador (a mesma caixinha do convite). */
function CuidaAntessala({ cli, p, ocupado, fazer }: { cli: Cliente; p: Pessoa; ocupado: boolean; fazer: (f: () => Promise<void>, aviso: string) => Promise<void> }) {
  const [sim, setSim] = useState(Boolean(p.nt?.antessala))
  const chefe = chefeDe(cli)
  return (
    <>
      <p className="rot">Antessala do(a) {chefe}(a)</p>
      <label className="interruptor"><input type="checkbox" checked={sim} onChange={(e) => setSim(e.target.checked)} /><span><b>Cuida da antessala do(a) {chefe}(a)</b> <small>libera a TV da sala de espera, o recado da TV e a agenda do {chefe.toLowerCase()}</small></span></label>
      {sim !== Boolean(p.nt?.antessala) && <button className="primario" disabled={ocupado} onClick={() => void fazer(() => marcarAntessala(cli, p, sim), sim ? `${p.nome} agora cuida da antessala do(a) ${chefe}(a).` : `${p.nome} não cuida mais da antessala.`)}>Salvar antessala</button>}
    </>
  )
}

const campoDia = (t?: number) => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
/** Dono 27/12: de quando a quando a pessoa chefiou a pasta. O Histórico da Central abre no período dela. */
function PeriodoNoCargo({ cli, p, ocupado, fazer }: { cli: Cliente; p: Pessoa; ocupado: boolean; fazer: (f: () => Promise<void>, aviso: string) => Promise<void> }) {
  const [ciclo, setCiclo] = useState<Ciclo | null | undefined>(undefined), [ini, setIni] = useState(''), [fim, setFim] = useState('')
  useEffect(() => {
    void ciclosDaPasta(cli).then((l) => { const c = l.filter((x) => x.uid === p.uid).at(-1) ?? null; setCiclo(c); setIni(campoDia(c?.inicio)); setFim(campoDia(c?.fim)) }).catch(() => setCiclo(null))
  }, [cli, p.uid])
  if (ciclo === undefined || (!ciclo && !CHEFES_NT.includes(p.nt?.tipo ?? ''))) return null
  const mudou = ini !== campoDia(ciclo?.inicio) || fim !== campoDia(ciclo?.fim)
  const guardar = () => guardarCiclo(cli, { uid: p.uid, nome: p.nome, tipo: ciclo?.tipo ?? p.nt?.tipo }, ini ? new Date(ini + 'T00:00:00').getTime() : 0, fim ? new Date(fim + 'T23:59:59').getTime() : null, ciclo?.id)
  return (
    <>
      <p className="rot">Período no cargo</p>
      <p className="dica">O histórico das metas desta pessoa abre neste período. Deixe o fim vazio enquanto estiver no cargo.</p>
      <label className="rot">Começou em<input type="date" value={ini} onChange={(e) => setIni(e.target.value)} /></label>
      <label className="rot">Terminou em<input type="date" value={fim} min={ini} onChange={(e) => setFim(e.target.value)} /></label>
      {mudou && <button className="primario" disabled={ocupado || !ini} onClick={() => void fazer(guardar, `Período de ${p.nome} guardado.`)}>Salvar período</button>}
    </>
  )
}

/** Dono 08/12: nome, e-mail, secretaria e setor da pessoa (pede a senha de 6 dígitos ao salvar). */
function DadosPessoa({ cli, p, clientes, ocupado, fazer, avisar }: { cli: Cliente; p: Pessoa; clientes: Cliente[]; ocupado: boolean; fazer: (f: () => Promise<void>, aviso: string) => Promise<void>; avisar: (t: string) => void }) {
  const [nome, setNome] = useState(p.nome)
  const [email, setEmail] = useState(p.email ?? '')
  const irmas = clientes.filter((c) => c.id !== cli.id && mesmaInstituicao(c, cli))
  const [para, setPara] = useState(cli.id)
  const destino = clientes.find((c) => c.id === para) ?? cli
  const [setores, setSetores] = useState<{ id: string; nome: string }[] | null>(null)
  const [setor, setSetor] = useState(p.nt?.setor_id ?? '')
  useEffect(() => {
    if (!p.nt && para === cli.id) return
    setSetores(null)
    void setoresNT(destino).then((l) => {
      setSetores(l)
      if (para !== cli.id || !l.some((x) => x.id === setor)) setSetor((l.find((x) => x.id === (para === cli.id ? p.nt?.setor_id : 'gabinete')) ?? l.find((x) => x.id === 'gabinete') ?? l[0])?.id ?? '')
    }).catch(() => setSetores([]))
  }, [para])
  const emailOk = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const mudouNome = nome.trim() !== p.nome && nome.trim().length >= 2
  const mudouEmail = email.trim().toLowerCase() !== (p.email ?? '').toLowerCase() && Boolean(email.trim())
  const mudouSec = para !== cli.id
  const s = setores?.find((x) => x.id === setor)
  const mudouSetor = Boolean(p.nt && !mudouSec && s && s.id !== p.nt.setor_id)
  function salvar() {
    if (!emailOk) return avisar('Confira o e-mail: ele está incompleto.')
    if (!mudouNome && !mudouEmail && !mudouSec && !mudouSetor) return avisar('Nada mudou.')
    const partes = [mudouNome && 'nome', mudouEmail && 'e-mail', mudouSec && `secretaria (agora ${destino.nome})`, mudouSetor && 'setor'].filter(Boolean).join(', ')
    void fazer(async () => {
      // primeiro o e-mail de entrada (no servidor): se falhar, nada é gravado pela metade
      if (mudouEmail) await trocarEmailLogin(p.uid, email.trim().toLowerCase())
      await editarDadosPessoa(cli, p, { nome: mudouNome ? nome.trim() : undefined, email: mudouEmail ? email.trim().toLowerCase() : undefined, setor: mudouSetor ? s : undefined })
      if (mudouSec) await moverPessoa(cli, destino, p.uid, s)
    }, `Dados de ${nome.trim() || p.nome} salvos: ${partes}.`)
  }
  return (
    <>
      <p className="rot">Dados da pessoa</p>
      <label className="campo"><span className="rot">Nome</span><input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" /></label>
      <label className="campo"><span className="rot">E-mail</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" disabled={p.email === DONO} /></label>
      {p.email === DONO && <p className="dica">O e-mail do dono não muda por aqui.</p>}
      {mudouEmail && <p className="dica">O e-mail novo passa a ser o de <b>entrada</b> no app. A senha continua a mesma.</p>}
      {irmas.length > 0 && (
        <label className="campo"><span className="rot">Secretaria</span>
          <select value={para} onChange={(e) => setPara(e.target.value)}>
            <option value={cli.id}>{cli.nome} (atual)</option>
            {irmas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
      )}
      {mudouSec && <p className="dica">{p.nome} sai de <b>{cli.nome}</b> e vai para <b>{destino.nome}</b>, com o mesmo acesso. O que ela já fez continua guardado onde foi feito.</p>}
      {(p.nt || mudouSec) && setores && setores.length > 0 && (
        <label className="campo"><span className="rot">Setor no Nosso Time</span>
          <select value={setor} onChange={(e) => setSetor(e.target.value)}>{setores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
        </label>
      )}
      <button className="primario" disabled={ocupado} onClick={salvar}>Salvar dados</button>
    </>
  )
}

/** Dono 08/12: PROMOVER. Pede o novo cargo, a secretaria e o setor, mostra o que muda (de → para) e grava tudo de uma vez com a senha. */
const CHEFES_UNICOS = ['prefeito', 'vice_prefeito', 'secretario']
function PromoverPessoa({ cli, p, clientes, ocupado, fazer, avisar, cancelar }: { cli: Cliente; p: Pessoa; clientes: Cliente[]; ocupado: boolean; fazer: (f: () => Promise<void>, aviso: string) => Promise<void>; avisar: (t: string) => void; cancelar: () => void }) {
  const irmas = clientes.filter((c) => c.id !== cli.id && mesmaInstituicao(c, cli))
  const [para, setPara] = useState(cli.id)
  const destino = clientes.find((c) => c.id === para) ?? cli
  const tipos = destino.gabinete ? TIPOS_GABINETE : ['secretario', 'gabinete', 'setor']
  const tipoAtual = p.nt?.tipo ?? ''
  const [tipo, setTipo] = useState(() => tipos.find((t) => t !== tipoAtual) ?? tipos[0])
  const [setores, setSetores] = useState<{ id: string; nome: string }[] | null>(null)
  const [setor, setSetor] = useState('')
  const [ocupantes, setOcupantes] = useState<{ uid: string; nome: string; tipo: string; ativo: boolean }[]>([])
  const [trocar, setTrocar] = useState(false)
  useEffect(() => {
    setSetores(null); setTrocar(false)
    if (!tipos.includes(tipo)) setTipo(tipos[0])
    void Promise.all([setoresNT(destino).catch(() => []), membrosNT(destino).catch(() => [])]).then(([l, ms]) => { setSetores(l); setOcupantes(ms) })
  }, [para])
  // Chefe e gabinete ficam no setor Gabinete; servidor mantém o setor de hoje (se existir lá) ou escolhe outro.
  useEffect(() => {
    if (!setores) return
    const gab = setores.find((x) => x.id === 'gabinete')
    const manter = para === cli.id ? setores.find((x) => x.id === p.nt?.setor_id) : undefined
    setSetor(((tipo === 'setor' ? manter ?? setores.find((x) => x.id !== 'gabinete') : gab) ?? gab ?? setores[0])?.id ?? 'gabinete')
  }, [tipo, setores])
  if (!p.nt) return <p className="dica">{p.nome} ainda não está no Nosso Time desta secretaria. Use <b>Editar</b> e depois <b>Dar acesso ao Nosso Time</b>.</p>
  const s = setores?.find((x) => x.id === setor) ?? { id: setor || 'gabinete', nome: setor === 'gabinete' || !setor ? 'Gabinete' : setor }
  const atual = CHEFES_UNICOS.includes(tipo) ? ocupantes.find((x) => x.uid !== p.uid && x.tipo === tipo && x.ativo) : undefined
  const tipoSubst = tipo === 'secretario' ? 'gabinete' : 'gabinete_prefeito'
  const nomeCargo = (t: string) => NOME_NT[t] ?? t
  const mudancas: [string, string, string][] = [
    ['Cargo', nomeCargo(tipoAtual), nomeCargo(tipo)],
    ['Secretaria', cli.nome, destino.nome],
    ['Setor', p.nt.setor_nome || '—', s.nome],
  ]
  const mudou = mudancas.some(([, a, b]) => a !== b)
  function confirmar() {
    if (!mudou) return avisar('Nada muda: escolha outro cargo, secretaria ou setor.')
    const primeiro = (p.nome.split(/\s+/)[0] || p.nome)
    void fazer(() => promoverPessoa(cli, destino, p.uid, tipo, s, atual && trocar ? { uid: atual.uid, tipo: tipoSubst } : null),
      `${primeiro} agora é ${nomeCargo(tipo)} em ${destino.nome}${s.id !== 'gabinete' || tipo === 'setor' ? ` (${s.nome})` : ''}.${atual && trocar ? ` ${atual.nome} passou a ${nomeCargo(tipoSubst)}.` : ''}`)
  }
  return (
    <div className="promover">
      <p className="rot">Promover ou mudar de cargo</p>
      <p className="dica">Hoje: <b>{nomeCargo(tipoAtual)}</b> · {p.nt.setor_nome || 'sem setor'} · {cli.nome}</p>
      <p className="rot">Novo cargo</p>
      <div className="chips">{tipos.map((t) => <button key={t} className={'chip' + (tipo === t ? ' on' : '')} onClick={() => setTipo(t)}>{nomeCargo(t)}{t === tipoAtual && para === cli.id ? ' (atual)' : ''}</button>)}</div>
      {irmas.length > 0 && (
        <label className="campo"><span className="rot">Secretaria</span>
          <select value={para} onChange={(e) => setPara(e.target.value)}>
            <option value={cli.id}>{cli.nome} (atual)</option>
            {irmas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
      )}
      {setores && setores.length > 0 && (
        <label className="campo"><span className="rot">Setor</span>
          <select value={setor} onChange={(e) => setSetor(e.target.value)}>{setores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
        </label>
      )}
      <div className="de-para">
        <p className="rot">O que vai mudar</p>
        {mudancas.map(([r, a, b]) => (
          <div key={r} className={'dp-linha' + (a !== b ? ' muda' : '')}><span className="dp-r">{r}</span><span className="dp-a">{a}</span><span className="dp-s">→</span><span className="dp-b">{b}</span></div>
        ))}
        <p className="dica">Sai do cargo anterior na hora e passa a ver o que o novo cargo vê. Não precisa de convite novo. O que ela já fez continua guardado. O cargo anterior fica anotado no histórico.</p>
      </div>
      {atual && (
        <div className="aviso-ocupado">
          <p className="dica">Hoje <b>{atual.nome}</b> já é {nomeCargo(tipo)} em {destino.nome}.</p>
          <label className="interruptor"><input type="checkbox" checked={trocar} onChange={(e) => setTrocar(e.target.checked)} /><span><b>{atual.nome} deixa o cargo</b> <small>passa a {nomeCargo(tipoSubst)}</small></span></label>
        </div>
      )}
      <div className="linha"><button className="primario" disabled={ocupado || !setores} onClick={confirmar}>Confirmar com a senha</button><button type="button" className="quieto" onClick={cancelar}>Cancelar</button></div>
    </div>
  )
}

function EditarPessoa({ cli, p, clientes, modoInicial, pronto }: { cli: Cliente; p: Pessoa; clientes: Cliente[]; modoInicial?: Modo; pronto: (aviso: string) => Promise<void> }) {
  const [modo, setModo] = useState<Modo>(modoInicial ?? '')
  const temOp = Boolean(cli.modulos.inspecao || cli.modulos.chamados || p.op)
  const temNt = Boolean(cli.modulos.nosso_time || p.nt)
  const opAdm = p.op?.role === 'adm_operacao'
  const [adm, setAdm] = useState(opAdm)
  const [mods, setMods] = useState<ModulosEquipe>({ inspecao: Boolean(p.op?.modulos?.inspecao ?? p.op?.role === 'inspetor'), abrir: Boolean(p.op?.modulos?.abrir ?? true), resolver: Boolean(p.op?.modulos?.resolver ?? p.op?.role === 'operador_chamados') })
  const [opAtivo, setOpAtivo] = useState(p.op?.ativo ?? true)
  // B3-04: formulários das equipes liberados para a pessoa
  const [forms, setForms] = useState<Record<string, boolean>>(p.op?.formularios ?? {})
  // Perfis do Nosso Time conforme o órgão: Gabinete do Prefeito tem Prefeito/Vice/Gabinete; secretaria tem Secretário/Gabinete/Servidor.
  const tiposNt = cli.gabinete ? TIPOS_GABINETE : ['secretario', 'gabinete', 'setor']
  if (p.nt?.tipo && !tiposNt.includes(p.nt.tipo)) tiposNt.push(p.nt.tipo)
  const [tipo, setTipo] = useState(p.nt?.tipo ?? (cli.gabinete ? 'gabinete_prefeito' : 'setor'))
  const [ntAdm, setNtAdm] = useState(Boolean(p.nt?.adm))
  const [ntAtivo, setNtAtivo] = useState(p.nt?.ativo ?? true)
  const [setores, setSetores] = useState<{ id: string; nome: string }[] | null>(null)
  const [setor, setSetor] = useState('')
  const [erro, setErro] = useState(''); const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    if (modo !== 'editar' || p.nt || !temNt || setores) return
    void setoresNT(cli).then((l) => { setSetores(l); setSetor((l.find((x) => x.id === 'gabinete') ?? l[0])?.id ?? '') })
  }, [modo, p.nt, temNt, setores, cli])
  /** Dono 07/12: alteração grande no Time ADM só com a senha de 6 dígitos (apagar já pede a senha de login). */
  async function fazer(f: () => Promise<void>, aviso: string, semPin = false) {
    setErro('')
    try { if (!semPin) await pedirSenha(`Salvar a mudança de ${p.nome} em ${cli.nome}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    try { await f(); setModo(''); await pronto(aviso) } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
  }
  async function fazerApagar() {
    setErro('')
    try { await pedirSenha(`Apagar ${p.nome} de ${cli.nome}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    try {
      if (p.op) await apagarPessoaOp(cli.id, p.uid)
      if (p.nt) await apagarMembroNT(cli, p.uid)
      const email = await liberarEmailSeSemAcesso(p.uid)
      setModo(''); await pronto(`${p.nome} foi tirado(a) de ${cli.nome}.${email}`)
    } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
  }
  const nomeMods: [keyof ModulosEquipe, string][] = [['inspecao', 'Inspeção'], ['abrir', 'Abrir chamado'], ['resolver', 'Resolver chamados']]
  function salvarOp() {
    if (!adm && !mods.inspecao && !mods.abrir && !mods.resolver && !Object.keys(forms).length) return setErro('Marque pelo menos uma função ou um formulário.')
    if (p.op) {
      void fazer(async () => {
        await editarPessoaOp(cli.id, p.uid, adm, mods, forms)
        if (opAtivo !== p.op!.ativo) await mudarAtivo(cli.id, p.uid, opAtivo)
      }, `Acesso de ${p.nome} no Time em Campo atualizado.`)
    } else {
      let outro: string | null = null
      void fazer(async () => { outro = await darAcessoOp(cli, p, adm, mods, forms) }, `${p.nome} agora tem acesso ao Time em Campo.`).then(() => {
        if (outro) setErro(`Atenção: ${p.nome} também está no Time em Campo de outro cliente (${outro}). O app abre primeiro o de lá.`)
      })
    }
  }
  function salvarNt() {
    if (p.nt) return void fazer(() => editarMembroNT(cli, p.uid, { tipo, adm: ntAdm || null, ativo: ntAtivo }), `Acesso de ${p.nome} no Nosso Time atualizado.`)
    const s = setores?.find((x) => x.id === setor) ?? { id: 'gabinete', nome: 'Gabinete' }
    void fazer(() => darAcessoNT(cli, p, tipo, ntAdm, s), `${p.nome} agora tem acesso ao Nosso Time.`)
  }
  return (
    <div className="editar-pessoa">
      <div className="linha">
        <button className={modo === 'editar' ? 'on' : ''} onClick={() => setModo(modo === 'editar' ? '' : 'editar')}>✏️ Editar pessoa</button>
        {temNt && <button className={modo === 'promover' ? 'on' : ''} onClick={() => setModo(modo === 'promover' ? '' : 'promover')}>Promover</button>}
        <button className={'suspender' + (modo === 'apagar' ? ' on' : '')} onClick={() => setModo(modo === 'apagar' ? '' : 'apagar')}>🗑️ Apagar pessoa</button>
      </div>
      {modo === 'editar' && (
        <div className="sub">
          <DadosPessoa cli={cli} p={p} clientes={clientes} ocupado={ocupado} fazer={fazer} avisar={setErro} />
          <p className="dica">Mude as funções de <b>{p.nome}</b> quando quiser. Vale na hora, sem novo convite. Se ela estiver com o app aberto, basta atualizar a tela.</p>
          {temOp && (
            <>
              <p className="rot">Time em Campo{p.op ? '' : ' · ainda sem acesso'}</p>
              <label className="interruptor"><input type="checkbox" checked={adm} onChange={(e) => setAdm(e.target.checked)} /><span><b>ADM do Time em Campo</b> <small>faz tudo: inspeção, chamados, pessoas e ajustes</small></span></label>
              {!adm && nomeMods.map(([k, t]) => (
                <label key={k} className="interruptor"><input type="checkbox" checked={mods[k]} onChange={(e) => setMods({ ...mods, [k]: e.target.checked })} /><span><b>{t}</b></span></label>
              ))}
              {!adm && <EscolherFormularios c={cli} valor={forms} mudar={setForms} />}
              {p.op && p.email !== DONO && <label className="interruptor"><input type="checkbox" checked={opAtivo} onChange={(e) => setOpAtivo(e.target.checked)} /><span><b>Ativo</b> <small>desmarcado = não entra no Time em Campo</small></span></label>}
              <button className="primario" disabled={ocupado} onClick={salvarOp}>{p.op ? 'Salvar no Time em Campo' : 'Dar acesso ao Time em Campo'}</button>
            </>
          )}
          {temNt && (
            <>
              <p className="rot">Nosso Time{p.nt ? '' : ' · ainda sem acesso'}</p>
              <div className="chips">{tiposNt.map((t) => <button key={t} className={'chip' + (tipo === t ? ' on' : '')} onClick={() => setTipo(t)}>{NOME_NT[t] ?? t}</button>)}</div>
              {!p.nt && setores && setores.length > 0 && (
                <label className="campo"><span className="rot">Setor</span>
                  <select value={setor} onChange={(e) => setSetor(e.target.value)}>{setores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
                </label>
              )}
              <label className="interruptor"><input type="checkbox" checked={ntAdm} onChange={(e) => setNtAdm(e.target.checked)} /><span><b>ADM do Nosso Time</b> <small>convida e cuida das pessoas do órgão</small></span></label>
              {p.nt && <label className="interruptor"><input type="checkbox" checked={ntAtivo} onChange={(e) => setNtAtivo(e.target.checked)} /><span><b>Ativo</b> <small>desmarcado = não entra no Nosso Time</small></span></label>}
              <button className="primario" disabled={ocupado} onClick={salvarNt}>{p.nt ? 'Salvar no Nosso Time' : 'Dar acesso ao Nosso Time'}</button>
            </>
          )}
          {p.nt && <PeriodoNoCargo cli={cli} p={p} ocupado={ocupado} fazer={fazer} />}
          {p.nt && <CuidaAntessala cli={cli} p={p} ocupado={ocupado} fazer={fazer} />}
          {p.nt && <VerTelaChefe cli={cli} p={p} ocupado={ocupado} fazer={fazer} />}
        </div>
      )}
      {modo === 'promover' && <div className="sub"><PromoverPessoa cli={cli} p={p} clientes={clientes} ocupado={ocupado} fazer={fazer} avisar={setErro} cancelar={() => setModo('')} /></div>}
      {modo === 'apagar' && (
        <div className="confirma-senha">
          <p className="dica">Tirar <b>{p.nome}</b> de <b>{cli.nome}</b>{p.op && p.nt ? ' (Time em Campo e Nosso Time)' : p.op ? ' (Time em Campo)' : ' (Nosso Time)'}? A pessoa perde o acesso na hora. O que ela fez (inspeções, chamados, comandos) continua guardado. Para confirmar, o Time ADM pede a <b>sua senha de 6 dígitos</b>.</p>
          {p.uid === auth.currentUser?.uid && <p className="erro">Atenção: esta pessoa é <b>você</b>. Você sai da lista de pessoas de {cli.nome} e perde as funções que tinha aqui. Você continua no Time ADM; para voltar a este cliente, gere um convite para você mesmo(a).</p>}
          <div className="linha"><button className="suspender" disabled={ocupado} onClick={() => void fazerApagar()}>🗑️ Confirmar e apagar</button><button type="button" className="quieto" onClick={() => setModo('')}>Cancelar</button></div>
        </div>
      )}
      {erro && <p className="erro">{erro}</p>}
    </div>
  )
}

export function Pessoas({ cli, pessoas, recarregar, clientes, semTitulo }: { cli: Cliente; pessoas: Pessoa[]; recarregar: () => Promise<void>; clientes: Cliente[]; semTitulo?: boolean }) {
  const [f, setF] = useState<'todos' | 'online' | 'adm' | 'off'>('todos')
  // Dono 08/12: Editar, Promover e Apagar em cada pessoa. Dono 13/12 (aparências): as ações ficam no menu ⋯ de cada pessoa.
  const [aberto, setAberto] = useState<{ uid: string; modo: Modo; n: number } | null>(null)
  const [menu, setMenu] = useState('')
  // Dono 13/12: "Entrar como" a pessoa (abre o app numa aba nova já como ela). Só o dono vê.
  const souDono = ehDono(auth.currentUser)
  const [busca, setBusca] = useState('')
  const abrirEm = (uid: string, modo: Modo) => { setMenu(''); setAberto((a) => a?.uid === uid && a.modo === modo ? null : { uid, modo, n: (a?.n ?? 0) + 1 }) }
  const [aviso, setAviso] = useState(''); const [erro, setErro] = useState('')
  useEffect(() => {
    if (!menu) return
    const fora = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.pe-menu-caixa')) setMenu('') }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu('') }
    document.addEventListener('click', fora); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('click', fora); document.removeEventListener('keydown', esc) }
  }, [menu])
  const b = normal(busca)
  const ehAdm = (p: Pessoa) => p.papeis.some((x) => /ADM/.test(x))
  const l = pessoas.filter((p) => (f === 'todos' ? true : f === 'online' ? estaOnline(p.p) : f === 'adm' ? ehAdm(p) : !p.ativo) && (!b || normal(`${p.nome} ${p.email ?? ''}`).includes(b)))
  const ini = (nome: string) => nome.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()
  return (
    <div className="pe">
      {!semTitulo && <div className="pe-cab"><h2>Pessoas <i>{pessoas.length}</i></h2><small>{cli.nome}</small></div>}
      <label className="cl-busca pe-busca"><Ic n="search" t={18} /><input type="search" placeholder="Nome ou e-mail" aria-label="Buscar pessoa por nome ou e-mail" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
      <Filtros v={f} set={setF} op={[['todos', `Todos ${pessoas.length}`], ['online', `Online ${pessoas.filter((p) => estaOnline(p.p)).length}`], ['adm', `ADM ${pessoas.filter(ehAdm).length}`], ['off', `Desativados ${pessoas.filter((p) => !p.ativo).length}`]]} />
      {aviso && <p className="ok-txt" onClick={() => setAviso('')}>{aviso}</p>}
      {erro && <p className="erro">{erro}</p>}
      {!l.length && <p className="dica">Ninguém aqui.</p>}
      {l.length > 0 && <div className="lista pe-lista">
        {l.map((p) => (
          <details key={p.uid} className="pessoa" open={aberto?.uid === p.uid}>
            <summary onClick={(e) => { e.preventDefault(); abrirEm(p.uid, '') }}>
              <span className="av"><FotoOu uid={p.uid}>{ini(p.nome)}</FotoOu><i className={estaOnline(p.p) ? 'on' : ''} /></span>
              <span className="pn"><b>{p.nome}</b><small>{p.papeis.join(' · ')}</small></span>
              <span className="pr">{!p.ativo ? <em className="tag ru">desativado</em> : estaOnline(p.p) ? <em className="tag ok">online</em> : <small>{haQuanto(p.p?.visto_em)}</small>}</span>
              <span className="pe-menu-caixa">
                <button type="button" className="quieto pe-menu-b" aria-label={'Ações de ' + p.nome} aria-haspopup="menu" aria-expanded={menu === p.uid} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMenu((m) => m === p.uid ? '' : p.uid) }}><Ic n="more" t={20} /></button>
                {menu === p.uid && (
                  <span className="pe-menu" role="menu" aria-label={'Ações de ' + p.nome}>
                    <button type="button" role="menuitem" onClick={(e) => { e.preventDefault(); e.stopPropagation(); abrirEm(p.uid, 'editar') }}><Ic n="edit" t={18} />Editar</button>
                    {p.nt && <button type="button" role="menuitem" onClick={(e) => { e.preventDefault(); e.stopPropagation(); abrirEm(p.uid, 'promover') }}><Ic n="arrow" t={18} />Promover</button>}
                    {souDono && p.email !== DONO && (p.nt || p.op) && <button type="button" role="menuitem" onClick={(e) => { e.preventDefault(); e.stopPropagation(); abrirEm(p.uid, 'entrar') }}><Ic n="eye" t={18} />Entrar como</button>}
                    <button type="button" role="menuitem" className="perigo" onClick={(e) => { e.preventDefault(); e.stopPropagation(); abrirEm(p.uid, 'apagar') }}><Ic n="trash" t={18} />Apagar</button>
                  </span>
                )}
              </span>
            </summary>
            <div className="linha">
              {p.email && <small className="dica">{p.email}</small>}
              {p.email && <button onClick={async () => { try { await redefinirSenha(p.email!); setAviso(`Link de nova senha enviado para ${p.email}.`) } catch (x) { setErro(traduzirErro(x)) } }}><Ic n="key" t={17} />Redefinir senha</button>}
              {p.op && p.email !== DONO && <button className={p.op.ativo ? 'suspender' : 'reativar'} onClick={async () => { try { await pedirSenha(`${p.op!.ativo ? 'Desativar' : 'Reativar'} ${p.nome} no Time em Campo.`); await mudarAtivo(cli.id, p.uid, !p.op!.ativo); await recarregar() } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)) } }}>{p.op.ativo ? 'Desativar no Time em Campo' : 'Reativar no Time em Campo'}</button>}
            </div>
            {aberto?.uid === p.uid && aberto.modo === 'entrar' && <EntrarComo key={aberto.n} cli={cli} p={p} cargoNt={(t) => NOME_NT[t] ?? t} cargoOp={(r) => NOME_OP[r] ?? r} fechar={() => setAberto(null)} />}
            {aberto?.uid === p.uid && aberto.modo !== 'entrar' && <EditarPessoa key={aberto.n} cli={cli} p={p} clientes={clientes} modoInicial={aberto.modo} pronto={async (t) => { setAviso(t); setAberto(null); await recarregar() }} />}
          </details>
        ))}
      </div>}
      <p className="dica">Online = app aberto nos últimos 5 minutos.</p>
    </div>
  )
}

const NOME_FORMATO = (i: ItemNT) => i.formato === 'obra' ? 'Obra' : i.formato === 'monitoramento' ? 'Monitoramento' : i.tipo === 'chamado' ? 'Chamado' : 'Comando'
const NOME_REG: Record<string, string> = { comentario: '💬 Comentário', progresso: '📈 Progresso', validacao: '✔️ Validação', parte: '🧩 Parte concluída', fechamento: '✅ Concluído', rejeicao: '⛔ Rejeitado', cobranca: '📣 Cobrança', apoio: '🤝 Apoio', reaberto: '🔄 Reaberto', cancelamento: '🚫 Cancelado', edicao: '✏️ Edição', repasse: '➡️ Repasse', monitorar: '👁️ Monitorar', inicio: '▶️ Iniciou', recusa_apoio: '🙅 Recusou apoio' }
const STATUS_NT: Record<string, string> = { aberto: 'Aberto', andamento: 'Fazendo', resolvido: 'Resolvido', rejeitado: 'Rejeitado', cancelado: 'Cancelado' }
const Anexos = ({ l }: { l?: { url: string; nome: string }[] }) => l?.length ? <span className="anexos">{l.map((x, k) => <a key={k} href={x.url} target="_blank" rel="noopener noreferrer">📎 {x.nome || 'anexo'}</a>)}</span> : null

/* dono 13/12 (lote 3): cabeçalho, faixa de números e linhas das listas do cliente nas três aparências */
function Cab({ ic, t, app }: { ic: NomeIcone; t: string; app?: string }) {
  return <div className="ar-cab"><span className="ar-cab-ic" aria-hidden="true"><Ic n={ic} t={20} /></span><div className="ar-cab-txt">{app && <p className="ar-cap">{app}</p>}<h2>{t}</h2></div></div>
}
function Nums({ l }: { l: { t: string; v: number | string; s?: string; cor?: 'vermelho' | 'laranja' | 'verde'; on?: boolean; ir?: () => void }[] }) {
  return <div className="ar-nums">{l.map((x) => {
    const corpo = <><small>{x.t}</small><b className={x.cor}>{x.v}</b>{x.s && <em>{x.s}</em>}</>
    return x.ir ? <button key={x.t} className={'ar-n' + (x.on ? ' on' : '')} aria-pressed={x.on} onClick={x.ir}>{corpo}</button> : <div key={x.t} className="ar-n">{corpo}</div>
  })}</div>
}
const Barra = ({ pct }: { pct: number }) => <span className="ar-barra" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% feito`}><span className="ar-trilho"><i style={{ width: pct + '%' }} /></span><b>{pct}%</b></span>

function ListaComandos({ itens }: { itens: ItemNT[] }) {
  const [f, setF] = useState<'abertos' | 'radar' | 'resolvidos' | 'todos'>('abertos')
  const [fm, setFm] = useState<'' | 'Comando' | 'Chamado' | 'Monitoramento' | 'Obra'>('')
  const agora = Date.now()
  const atras = (i: ItemNT) => ABERTO(i.status) && (i.prazo ?? Infinity) < agora
  const l = itens.filter((i) => (!fm || NOME_FORMATO(i) === fm) && (f === 'todos' ? true : f === 'resolvidos' ? !ABERTO(i.status) : f === 'radar' ? atras(i) : ABERTO(i.status)))
  const cobr = (i: ItemNT) => i.registros.filter((r) => r.tipo === 'cobranca').length
  return (
    <>
      <Cab ic="cmd" t="Comandos" app="Nosso Time · comandos, chamados, monitoramento e obras" />
      <Nums l={[{ t: 'Abertos', v: itens.filter((i) => ABERTO(i.status)).length, on: f === 'abertos', ir: () => setF('abertos') }, { t: 'Atrasados', v: itens.filter(atras).length, s: 'no radar', cor: itens.some(atras) ? 'vermelho' : undefined, on: f === 'radar', ir: () => setF('radar') }, { t: 'Fechados', v: itens.filter((i) => !ABERTO(i.status)).length, cor: 'verde', on: f === 'resolvidos', ir: () => setF('resolvidos') }]} />
      <Filtros v={f} set={setF} op={[['abertos', `Abertos ${itens.filter((i) => ABERTO(i.status)).length}`], ['radar', `Radar ${itens.filter(atras).length}`], ['resolvidos', 'Fechados'], ['todos', `Todos ${itens.length}`]]} />
      <Filtros v={fm} set={setFm} op={[['', 'Todos os tipos'], ['Comando', 'Comando'], ['Chamado', 'Chamado'], ['Monitoramento', 'Monitoramento'], ['Obra', 'Obras']]} />
      {!l.length && <p className="dica">Nada aqui.</p>}
      <div className="lista">{l.slice(0, 150).map((i) => {
        const pct = percentualNT(i)
        return (
          <details key={i.id} className={'li ar-li' + (atras(i) ? ' atr' : '') + (!ABERTO(i.status) ? ' fim' : '')}><summary><span className={'li-ic ' + (PRIO[i.nivel ?? ''] ?? 'ci')} aria-hidden="true"><Ic n={!ABERTO(i.status) ? 'check' : 'task'} t={18} /></span>
            <span className="li-txt"><b>{i.titulo}</b>
            <small>{NOME_FORMATO(i)} · {STATUS_NT[i.status] ?? i.status}{i.prazo ? ` · prazo ${quando(i.prazo)}` : ''}</small>
            {(atras(i) || cobr(i) > 0) && <em className="li-atr">{atras(i) ? 'atrasado' : ''}{atras(i) && cobr(i) ? ' · ' : ''}{cobr(i) ? `${cobr(i)} ${cobr(i) === 1 ? 'cobrança' : 'cobranças'}` : ''}</em>}
            {i.formato && i.formato !== 'simples' && <Barra pct={pct} />}</span>
            {i.nivel && <em className={'tag ' + (PRIO[i.nivel] ?? 'ci')}>{i.nivel === 'media' ? 'Média' : i.nivel}</em>}</summary>
            <div className="det">
              {i.descricao && <p>{i.descricao}</p>}
              <small>Criado por <b>{i.criador_assinatura || i.criador_nome || '—'}</b> em {quando(i.criado_em)}{i.local ? ` · ${i.local}` : ''}</small>
              {i.responsavel_nome && <small>Responsável: <b>{i.responsavel_nome}</b></small>}
              {i.participantes.length > 0 && <small>Pessoas: {i.participantes.map((p) => `${p.nome} (${p.papel === 'apoio' ? 'apoio' : 'destino'}${p.concluiu ? ', concluiu' : p.aceito === false ? ', recusou' : ''})`).join(' · ')}</small>}
              {i.monitores.length > 0 && <small>Monitorando: {i.monitores.join(', ')}</small>}
              {i.iniciado_em && <small>Iniciado por {i.iniciado_nome} em {quando(i.iniciado_em)}</small>}
              {i.ultima_cobranca && <small>Última cobrança: {quando(i.ultima_cobranca)}</small>}
              {i.fechamento && <p className="caixa ok">Fechado · {i.fechamento.nome} · {quando(i.fechamento.em)}<br />{i.fechamento.texto}<Anexos l={i.fechamento.anexos ? Object.values(i.fechamento.anexos) : undefined} /></p>}
              {i.rejeicao && <p className="caixa ru">Rejeitado · {i.rejeicao.nome} · {quando(i.rejeicao.em)}<br />{i.rejeicao.texto}</p>}
              {i.cancelamento && <p className="caixa ru">Cancelado · {i.cancelamento.nome} · {quando(i.cancelamento.em)}<br />{i.cancelamento.texto}</p>}
              {i.registros.length > 0 && <div className="hist"><b>Histórico ({i.registros.length})</b>{i.registros.map((g, k) => (
                <div key={k}><small>{quando(g.em)} · {NOME_REG[g.tipo] ?? g.tipo} · {g.nome}{g.pct != null ? ` · ${g.pct}%` : ''}</small>{g.texto && <span>{g.texto}</span>}<Anexos l={g.anexos} /></div>
              ))}</div>}
            </div>
          </details>
        )
      })}</div>
    </>
  )
}

const Foto = ({ f, t }: { f?: { url: string; em?: number }; t: string }) => f?.url ? <a className="foto" href={f.url} target="_blank" rel="noopener noreferrer"><img src={f.url} alt={t} loading="lazy" /><small>{t}{f.em ? ` · ${quando(f.em)}` : ''}</small></a> : null

function ListaChamados({ chamados }: { chamados: ChamadoOp[] }) {
  const [f, setF] = useState<'aberto' | 'andamento' | 'resolvido' | 'fila' | 'reinc' | 'atras'>('aberto')
  const n = (s: string) => chamados.filter((c) => c.status === s).length
  const abertos = chamados.filter((c) => ABERTO(c.status))
  const fila = new Map<string, ChamadoOp[]>()
  for (const c of abertos) { const k = c.responsavel_nome || 'Sem responsável'; fila.set(k, [...(fila.get(k) ?? []), c]) }
  const l = f === 'reinc' ? chamados.filter((c) => c.reincidente) : f === 'atras' ? abertos.filter((c) => c.prazo < Date.now()).sort((a, b) => a.prazo - b.prazo) : chamados.filter((c) => c.status === f)
  const resolvidos = chamados.filter((c) => c.status === 'resolvido' && c.resolvido_em)
  const media = resolvidos.length ? Math.round(resolvidos.reduce((t, c) => t + (c.resolvido_em! - c.aberto_em), 0) / resolvidos.length / 36e5) : 0
  const cartao = (c: ChamadoOp) => (
    <details key={c.id} className={'li ar-li' + (ABERTO(c.status) && c.prazo < Date.now() ? ' atr' : '') + (c.status === 'resolvido' ? ' fim' : '')}><summary><span className={'li-ic ' + (c.status === 'resolvido' ? 'ok' : PRIO[c.prioridade] ?? 'ci')} aria-hidden="true"><Ic n={c.status === 'resolvido' ? 'check' : 'tool'} t={18} /></span>
      <span className="li-txt"><b>{c.categoria_problema} · {c.ambiente}</b>
      <small>{c.unidade_nome} · {c.responsavel_nome ? `com ${c.responsavel_nome}` : 'sem responsável'} · {c.status === 'resolvido' ? `resolvido ${quando(c.resolvido_em)}` : c.status === 'andamento' ? 'fazendo' : `prazo ${quando(c.prazo)}`}</small>
      {((ABERTO(c.status) && c.prazo < Date.now()) || c.reincidente) && <em className="li-atr">{ABERTO(c.status) && c.prazo < Date.now() ? 'atrasado' : ''}{ABERTO(c.status) && c.prazo < Date.now() && c.reincidente ? ' · ' : ''}{c.reincidente ? `${c.reincidencias.length + 1}ª vez` : ''}</em>}</span>
      {c.status !== 'resolvido' && <em className={'tag ' + (PRIO[c.prioridade] ?? 'ci')}>{c.prioridade}</em>}</summary>
      <div className="det">
        <p>{c.descricao || 'Sem descrição.'}</p>
        <small>Aberto por {c.aberto_por_nome || '—'} em {quando(c.aberto_em)}{c.situacao_ambiente ? ` · ambiente ${c.situacao_ambiente}` : ''}{c.inspecao_id ? ' · veio de uma inspeção' : ''}</small>
        {c.iniciado_em && <small>Começou em {quando(c.iniciado_em)}</small>}
        <div className="fotos"><Foto f={c.foto_antes} t="Antes" /><Foto f={c.foto_depois} t="Depois" /></div>
        {c.relato && <p className="caixa ok">{c.resolvido_por_nome} · {quando(c.resolvido_em)}<br />{c.relato}</p>}
        {c.reincidencias.length > 0 && <div className="hist"><b>Reincidências ({c.reincidencias.length})</b>{c.reincidencias.map((x, k) => <div key={k}><small>{quando(x.em)} · {x.nome}</small>{x.descricao && <span>{x.descricao}</span>}{x.foto && <Foto f={x.foto} t="Foto" />}</div>)}</div>}
        {c.historico.length > 0 && <div className="hist"><b>Histórico ({c.historico.length})</b>{c.historico.map((g, k) => <div key={k}><small>{quando(g.em)} · {g.acao} · {g.nome}</small>{g.texto && <span>{g.texto}</span>}</div>)}</div>}
      </div>
    </details>
  )
  return (
    <>
      <Cab ic="tool" t="Chamados das escolas" app="Time em Campo" />
      <Nums l={[{ t: 'Atrasados', v: abertos.filter((c) => c.prazo < Date.now()).length, cor: 'vermelho', on: f === 'atras', ir: () => setF('atras') }, { t: 'Reincidentes', v: chamados.filter((c) => c.reincidente).length, cor: 'laranja', on: f === 'reinc', ir: () => setF('reinc') }, { t: 'Tempo médio', v: media ? `${media} h` : '—', s: 'para resolver', on: f === 'resolvido', ir: () => setF('resolvido') }]} />
      <Filtros v={f} set={setF} op={[['aberto', `Abertos ${n('aberto')}`], ['andamento', `Fazendo ${n('andamento')}`], ['resolvido', `Resolvidos ${n('resolvido')}`], ['fila', 'Fila'], ['reinc', 'Reincidentes']]} />
      {f === 'resolvido' && media > 0 && <p className="dica">Tempo médio = da abertura até a foto "depois", nos {resolvidos.length} chamados resolvidos.</p>}
      {f === 'fila' ? (
        [...fila].sort((a, b) => b[1].length - a[1].length).map(([quem, cs]) => (
          <div key={quem}><p className="secao">{quem} · {cs.length} {cs.length === 1 ? 'chamado' : 'chamados'}{cs.some((c) => c.prazo < Date.now()) ? ` · ${cs.filter((c) => c.prazo < Date.now()).length} atrasados` : ''}</p><div className="lista">{cs.map(cartao)}</div></div>
        ))
      ) : (
        <>{!l.length && <p className="dica">Nada aqui.</p>}<div className="lista">{l.slice(0, 150).map(cartao)}</div></>
      )}
      {f === 'fila' && !abertos.length && <p className="dica">Nenhum chamado esperando resolução.</p>}
    </>
  )
}

function ListaInspecoes({ l }: { l: InspecaoOp[] }) {
  const [f, setF] = useState<'completed' | 'draft'>('completed')
  const v = l.filter((i) => i.status === f)
  const SIT: Record<string, string> = { Bom: 'ok', Regular: 'al', 'Péssimo': 'ru' }
  return (
    <>
      <Cab ic="check" t="Inspeções" app="Time em Campo" />
      <Nums l={[{ t: 'Concluídas', v: l.filter((i) => i.status === 'completed').length, cor: 'verde', on: f === 'completed', ir: () => setF('completed') }, { t: 'Rascunhos', v: l.filter((i) => i.status === 'draft').length, on: f === 'draft', ir: () => setF('draft') }, { t: 'Com problema', v: l.filter((i) => i.pessimos).length, cor: l.some((i) => i.pessimos) ? 'vermelho' : undefined }]} />
      <Filtros v={f} set={setF} op={[['completed', `Concluídas ${l.filter((i) => i.status === 'completed').length}`], ['draft', `Rascunhos ${l.filter((i) => i.status === 'draft').length}`]]} />
      {!v.length && <p className="dica">Nada aqui.</p>}
      <div className="lista">{v.slice(0, 150).map((i) => (
        <details key={i.id} className="li ar-li"><summary><span className={'li-ic ' + (i.pessimos ? 'ru' : i.regulares ? 'al' : i.status === 'completed' ? 'ok' : 'ci')} aria-hidden="true"><Ic n={i.status === 'completed' ? 'check' : 'edit'} t={18} /></span>
          <span className="li-txt"><b>{i.unidade}</b>
          <small>{i.dia.split('-').reverse().join('/')} · {i.inspetor} · {i.ambientes} ambientes{i.fotos.length ? ` · ${i.fotos.length} fotos` : ''}</small></span>
          {(i.pessimos > 0 || i.regulares > 0) && <span className="li-sits">{i.regulares > 0 && <em className="tag al">{i.regulares} reg.</em>}{i.pessimos > 0 && <em className="tag ru">{i.pessimos} péss.</em>}</span>}</summary>
          <div className="det">
            {i.pdf && <a className="botao" href={i.pdf} target="_blank" rel="noopener noreferrer"><Ic n="doc" t={18} /> Abrir relatório em PDF</a>}
            {i.resumo?.nivel && <small>Resultado: <b>{i.resumo.nivel}</b>{i.resumo.problemas != null ? ` · ${i.resumo.problemas} problemas` : ''}</small>}
            {i.rooms.map((r) => (
              <div key={r.id} className="amb"><b><i className={'ponto ' + (SIT[r.situacao ?? ''] ?? 'ci')} aria-hidden="true" /> {r.name}{r.situacao ? ` · ${r.situacao}` : ''}{r.categoria_problema ? ` · ${r.categoria_problema}` : ''}</b>
                {r.descricao && <span>{r.descricao}</span>}
                {(r.findings ?? []).map((o, k) => <small key={k}>• {o.item}: {o.issue}{o.action ? ` → ${o.action}` : ''}{o.priority ? ` (${o.priority})` : ''}</small>)}
                {i.fotos.some((f2) => f2.room === r.id) && <div className="fotos">{i.fotos.filter((f2) => f2.room === r.id).map((f2) => <Foto key={f2.id} f={{ url: f2.drive! }} t={f2.caption || r.name} />)}</div>}
              </div>
            ))}
            {i.fotos.some((f2) => !f2.room || !i.rooms.some((r) => r.id === f2.room)) && <div className="fotos">{i.fotos.filter((f2) => !f2.room || !i.rooms.some((r) => r.id === f2.room)).map((f2) => <Foto key={f2.id} f={{ url: f2.drive! }} t={f2.caption || 'Foto'} />)}</div>}
            {i.observacoes.length > 0 && <div className="hist"><b>Observações</b>{i.observacoes.map((o, k) => <div key={k}><small>{o.quem}</small><span>{o.texto}</span></div>)}</div>}
            {i.conclusao && <p className="caixa">{i.conclusao}</p>}
          </div>
        </details>
      ))}</div>
    </>
  )
}

function Escolas({ dados }: { dados: Dados }) {
  const [busca, setBusca] = useState('')
  const q = normal(busca)
  const pend = dados.pendencias.filter((p) => p.status === 'aberto')
  const l = dados.unidades.filter((u) => !q || normal(`${u.nome} ${u.bairro ?? ''}`).includes(q))
  return (
    <>
      <Cab ic="school" t="Escolas e unidades" app={`${dados.unidades.length} unidades`} />
      <label className="ar-busca"><Ic n="search" t={18} /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar escola ou bairro" aria-label="Buscar escola ou bairro" /></label>
      {!l.length && <p className="dica">Nenhuma unidade.</p>}
      <div className="lista">{l.slice(0, 200).map((u) => {
        const ins = dados.inspecoes.filter((i) => String(i.unit_id) === u.id)
        const ch = dados.chamados.filter((c) => String(c.unidade_id) === u.id)
        const pe = pend.filter((p) => String(p.unidade_id) === u.id)
        return (
          <details key={u.id} className={'li ar-li' + (u.arquivada ? ' fim' : '')}><summary><span className={'li-ic ' + (pe.length ? 'al' : 'ci')} aria-hidden="true"><Ic n="school" t={18} /></span>
            <span className="li-txt"><b>{u.nome}{u.arquivada ? ' · arquivada' : ''}</b>
            <small>{u.bairro ? `${u.bairro} · ` : ''}{ins.length} inspeções · {ch.filter((c) => ABERTO(c.status)).length} chamados abertos</small>
            {pe.length > 0 && <em className="li-atr al">{pe.length} {pe.length === 1 ? 'reincidência pendente' : 'reincidências pendentes'}</em>}</span></summary>
            <div className="det">
              {u.endereco && <small>Endereço: {u.endereco}{u.tipo ? ` · ${u.tipo}` : ''}</small>}
              {ins[0] && <small>Última inspeção: {ins[0].dia.split('-').reverse().join('/')} por {ins[0].inspetor}</small>}
              {pe.map((p) => <small key={p.id}>Reincidência · {p.ambiente} · {p.categoria_problema} · desde {quando(p.desde)}</small>)}
              {ch.slice(0, 10).map((c) => <small key={c.id}>Chamado · {c.categoria_problema} · {c.ambiente} · {c.status === 'resolvido' ? 'resolvido' : c.status === 'andamento' ? 'fazendo' : 'aberto'}</small>)}
            </div>
          </details>
        )
      })}</div>
    </>
  )
}

function ListaReunioes({ l }: { l: ReuniaoNT[] }) {
  const ST: Record<string, string> = { convidado: 'convidado', pedido: 'pediu para participar', ciente: 'ciente', aceito: 'aceitou', recusado: 'recusou', participando: 'participando' }
  return (
    <>
      <Cab ic="users" t="Reuniões e atas" app="Nosso Time" />
      <Nums l={[{ t: 'Marcadas', v: l.filter((r) => r.status !== 'encerrada').length }, { t: 'Com ata', v: l.filter((r) => r.ata).length, cor: 'verde' }, { t: 'Sem ata', v: l.filter((r) => r.status === 'encerrada' && !r.ata).length, cor: l.some((r) => r.status === 'encerrada' && !r.ata) ? 'laranja' : undefined }]} />
      {!l.length && <p className="dica">Nenhuma reunião ainda.</p>}
      <div className="lista">{l.slice(0, 150).map((r) => (
        <details key={r.id} className={'li ar-li' + (r.status === 'encerrada' ? ' fim' : '')}><summary><span className={'li-ic ' + (r.criador_tipo === 'secretario' ? 'ru' : 'al')} aria-hidden="true"><Ic n="users" t={18} /></span><span className="li-txt"><b>{r.assunto || '(sem assunto)'}</b><small>{quando(r.quando)} · {r.status} · {r.participantes} convidados</small></span>{r.ata ? <em className="tag ok">ata</em> : r.status === 'encerrada' ? <em className="tag al">sem ata</em> : null}</summary>
          <div className="det">
            <small>Marcada por {r.criador_nome || '—'}{r.local ? ` · ${r.local}` : ''}</small>
            {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer"><Ic n="link" t={16} /> Link da reunião</a>}
            {r.pauta && <p>{r.pauta}</p>}
            {r.convidados.length > 0 && <div className="hist"><b>Convidados</b>{r.convidados.map((c, k) => <div key={k}><small>{c.nome} · {ST[c.status] ?? c.status}</small>{c.justificativa && <span>{c.justificativa}</span>}</div>)}</div>}
            {r.ata ? <p className="caixa ok">Ata · {quando(r.ata.em)}<br />{r.ata.texto}{r.ata.link && <><br /><a href={r.ata.link} target="_blank" rel="noopener noreferrer">anexo da ata</a></>}</p> : r.status === 'encerrada' && <p className="caixa ru">Encerrada sem ata.</p>}
          </div>
        </details>
      ))}</div>
    </>
  )
}

function ListaAgenda({ l }: { l: AgendaNT[] }) {
  const agora = Date.now()
  const [f, setF] = useState<'prox' | 'passado'>('prox')
  const v = f === 'prox' ? l.filter((x) => x.quando >= agora - 36e5).reverse() : l.filter((x) => x.quando < agora - 36e5)
  return (
    <>
      <Cab ic="cal" t="Agenda" app="Nosso Time" />
      <Filtros v={f} set={setF} op={[['prox', `Próximos ${l.filter((x) => x.quando >= agora - 36e5).length}`], ['passado', 'Passados']]} />
      {!v.length && <p className="dica">Nada na agenda.</p>}
      <div className="lista">{v.slice(0, 150).map((x) => <details key={x.id} className={'li ar-li ag' + (f === 'passado' ? ' fim' : '')}><summary><span className="li-dia" aria-hidden="true"><b>{new Date(x.quando).toLocaleDateString('pt-BR', { day: '2-digit', timeZone: 'America/Maceio' })}</b><small>{new Date(x.quando).toLocaleDateString('pt-BR', { month: 'short', timeZone: 'America/Maceio' }).replace('.', '')}</small></span><span className="li-txt"><b>{x.titulo}</b><small>{quando(x.quando)}{x.local ? ` · ${x.local}` : ''}{x.tipo ? ` · ${x.tipo}` : ''}</small></span></summary><div className="det">{x.obs && <p>{x.obs}</p>}<small>Por {x.por_nome || '—'}</small></div></details>)}</div>
    </>
  )
}

function Estrutura({ nt }: { nt: Dados['nt'] }) {
  if (!nt) return <p className="dica">Carregando…</p>
  return (
    <>
      <Cab ic="layers" t="Setores, blocos e pedidos" app="Nosso Time" />
      <h3 className="ar-sub">Setores · {nt.setores.length}</h3>
      {!nt.setores.length ? <p className="dica">Nenhum setor criado.</p> : <div className="chips">{nt.setores.map((x) => <span key={x} className="chip">{x}</span>)}</div>}
      <h3 className="ar-sub">Blocos do painel do cliente · {nt.blocos.length}</h3>
      {!nt.blocos.length ? <p className="dica">Nenhum bloco.</p> : <div className="lista">{nt.blocos.map((b) => <div key={b.id} className="li"><b>{b.titulo} <em className="tag ci">{b.tipo === 'video' ? 'vídeo' : b.tipo === 'pagina' ? 'página' : 'link'}</em></b><small>{b.quem === 'nucleo' ? 'só o Núcleo' : 'todos'} · <a href={b.url} target="_blank" rel="noopener noreferrer">abrir</a></small></div>)}</div>}
      <h3 className="ar-sub">Pedidos de outras secretarias · {nt.pedidos.length}</h3>
      {!nt.pedidos.length ? <p className="dica">Nenhum pedido recebido.</p> : <div className="lista">{nt.pedidos.map((x) => <details key={x.id} className="li"><summary><b>{x.titulo}</b><small>de {x.de_nome || '—'} · {x.status} · {quando(x.criado_em)}</small></summary><div className="det">{x.descricao && <p>{x.descricao}</p>}<small>Por {x.criador_nome}{x.prazo ? ` · prazo ${quando(x.prazo)}` : ''}</small>{x.resposta && <p className="caixa">{x.resposta}</p>}</div></details>)}</div>}
    </>
  )
}

function Conversas({ c }: { c?: NonNullable<Dados['nt']>['conversas'] }) {
  const [f, setF] = useState<'hoje' | 'todas'>('hoje')
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  const l = (c?.lista ?? []).filter((x) => f === 'todas' || x.em >= hoje.getTime())
  return (
    <>
      <Cab ic="chat" t="Conversas" app="Só números · o conteúdo é privado" />
      {!c?.disponivel && <p className="dica">Os números aparecem a partir das próximas mensagens (o contador começou em 29/11).</p>}
      <Nums l={[{ t: 'Hoje', v: c?.ativasHoje ?? 0, s: 'conversas', on: f === 'hoje', ir: () => setF('hoje') }, { t: 'Duplas', v: c?.pares ?? 0, s: 'já conversaram', on: f === 'todas', ir: () => setF('todas') }, { t: 'Mensagens', v: c?.mensagens ?? 0, s: 'contadas' }]} />
      {!l.length ? <p className="dica">Nenhuma conversa {f === 'hoje' ? 'hoje' : 'ainda'}.</p> : (
        <div className="lista">{l.slice(0, 200).map((x, k) => <div key={k} className="li ar-li"><span className="li-ic ci" aria-hidden="true"><Ic n="lock" t={18} /></span><span className="li-txt"><b>Conversa {k + 1}</b><small>Última mensagem {quando(x.em)}</small></span><em className="tag ci">{x.qtd} {x.qtd === 1 ? 'mensagem' : 'mensagens'}</em></div>)}</div>
      )}
      <p className="dica">O texto, os áudios, os anexos e os nomes de quem conversa são privados (LGPD). Aqui aparecem só os números.</p>
    </>
  )
}

function Mais({ cli, dados }: { cli: Cliente; dados: Dados }) {
  const [esp, setEsp] = useState<Awaited<ReturnType<typeof espacoUsado>> | null>(null)
  const [verEsp, setVerEsp] = useState<'arq' | 'banco'>('arq')
  const [contando, setContando] = useState(-1)
  const [convites, setConvites] = useState<Convite[] | null>(null)
  const [erro, setErro] = useState('')
  const carregarCv = () => carregarConvites(cli).then(setConvites).catch((x) => setErro(traduzirErro(x)))
  useEffect(() => { void carregarCv() }, [cli.id])
  const lixo = [...dados.lixeiraOp.map((x) => ({ ...x, app: 'Time em Campo' })), ...(dados.nt?.lixeira ?? []).map((x) => ({ ...x, tipo: '', app: 'Nosso Time' }))].sort((a, b) => b.excluido_em - a.excluido_em)
  const valendo = (convites ?? []).filter((c) => situacaoConvite(c) === 'valendo')
  return (
    <>
      {erro && <p className="erro">{erro}</p>}
      <Cab ic="box" t="Espaço, convites e lixeira" />
      <h3 className="ar-sub">Espaço usado</h3>
      {esp ? (
        <>
          <div className="tiles">
            <button className={'t' + (verEsp === 'arq' ? ' on' : '')} onClick={() => setVerEsp('arq')}><b>{tamanho(esp.bytes)}</b><span>Fotos e arquivos</span><small>{esp.arquivos}{esp.parcial ? '+' : ''} arquivos</small></button>
            <button className={'t' + (verEsp === 'banco' ? ' on' : '')} onClick={() => setVerEsp('banco')}><b>{tamanho(esp.banco)}</b><span>Banco de dados</span></button>
          </div>
          <div className="lista">{verEsp === 'arq'
            ? esp.porPasta.length ? esp.porPasta.map((x) => <div key={x.nome} className="li row"><span><b>{x.nome}</b><small>{x.arquivos} arquivos</small></span><b>{tamanho(x.bytes)}</b></div>) : <div className="li"><small>Nenhum arquivo.</small></div>
            : esp.porNo.map((x) => <div key={x.nome} className="li row"><span><b>{x.nome}</b></span><b>{tamanho(x.bytes)}</b></div>)}</div>
        </>
      ) : (
        <button disabled={contando >= 0} onClick={async () => { setContando(0); void registrarAcesso(cli, 'espaco'); try { setEsp(await espacoUsado(cli, setContando)) } catch (x) { setErro(traduzirErro(x)) } finally { setContando(-1) } }}>
          {contando >= 0 ? `Contando… ${contando} arquivos` : 'Calcular espaço usado'}
        </button>
      )}
      <h3 className="ar-sub">Convites valendo</h3>
      {convites === null ? <p className="dica">Carregando…</p> : !valendo.length ? <p className="dica">Nenhum convite valendo agora.</p> : (
        <div className="lista">{valendo.map((c) => (
          <div key={c.app + c.hash} className="li row"><span><b>{c.app === 'nt' ? 'Nosso Time' : 'Time em Campo'} · {c.master ? 'ADM master' : c.adm || c.role === 'adm_operacao' ? 'ADM' : c.modulos ? rotuloModulos(c.modulos) : NOME_NT[c.role] ?? NOME_OP[c.role] ?? c.role}{c.nome_sugerido ? ` · ${c.nome_sugerido}` : ''}</b><small>vale até {quando(c.expira_em)}</small></span>
            <button className="suspender" onClick={async () => { await revogarConvite(cli, c); await carregarCv() }}>Revogar</button></div>
        ))}</div>
      )}
      {convites && convites.some((c) => ['vencido', 'revogado'].includes(situacaoConvite(c))) && (
        <button className="quieto" onClick={async () => { for (const c of convites.filter((x) => ['vencido', 'revogado'].includes(situacaoConvite(x)))) await apagarConvite(cli, c); await carregarCv() }}>Limpar convites vencidos e revogados</button>
      )}
      <h3 className="ar-sub">Lixeira (30 dias)</h3>
      {!lixo.length ? <p className="dica">A lixeira está vazia.</p> : (
        <div className="lista">{lixo.map((x) => <div key={x.app + x.id} className="li"><b>{x.titulo}</b><small>{x.app} · excluído {quando(x.excluido_em)}{'excluido_nome' in x && x.excluido_nome ? ` por ${x.excluido_nome}` : ''}</small></div>)}</div>
      )}
      <p className="dica">Para restaurar, o ADM do cliente usa a lixeira no app dele.</p>
    </>
  )
}

/* ------------------------------------------------------------------ Ao vivo: tudo o que acontece em todos os clientes */
type Evento = { em: number; ic: NomeIcone; cor?: 'ru' | 'ok' | 'al'; t: string; d: string; cli: string; area: Area; semHora?: boolean }
export function AoVivo({ clientes, abrir, compacto, so }: { clientes: Cliente[]; abrir: (cli: string, area: Area) => void; compacto?: boolean; so?: string }) {
  const [sel0, setSel] = useState('')
  const sel = so ?? sel0
  const [ev, setEv] = useState<Evento[] | null>(null)
  const [online, setOnline] = useState(0)
  async function carregar() {
    setEv(null)
    const desde = Date.now() - 3 * 864e5
    const todos: Evento[] = []; let on = 0
    await Promise.all(clientes.filter((c) => !so || c.id === so).map(async (c) => {
      const d = await carregarTudo(c).catch(() => null); if (!d) return
      const nome = c.nome
      on += Object.values(d.presenca).filter(estaOnline).length
      for (const x of d.chamados) {
        todos.push({ em: x.aberto_em, ic: 'tool', cor: PRIO[x.prioridade] === 'ru' ? 'ru' : 'al', t: `Chamado ${String(x.prioridade).toLowerCase()} aberto`, d: `${x.unidade_nome} · ${x.categoria_problema}${x.aberto_por_nome ? ` · por ${x.aberto_por_nome}` : ''}`, cli: c.id, area: 'chamados' })
        if (x.resolvido_em) todos.push({ em: x.resolvido_em, ic: 'check', cor: 'ok', t: 'Chamado resolvido com foto', d: `${x.unidade_nome} · ${x.categoria_problema}`, cli: c.id, area: 'chamados' })
      }
      for (const i of d.inspecoes) if (i.status === 'completed' && i.dia) todos.push({ em: new Date(i.dia + 'T12:00:00-03:00').getTime(), ic: 'shield', cor: i.pessimos ? 'al' : 'ok', t: 'Inspeção concluída', d: `${i.unidade} · ${i.inspetor}${i.pessimos ? ` · ${i.pessimos} péssimos` : ''}`, cli: c.id, area: 'inspecoes', semHora: true })
      for (const u of d.usuarios) if (u.criado_em) todos.push({ em: u.criado_em, ic: 'users', t: 'Pessoa entrou por convite', d: `${NOME_OP[u.role] ?? u.role} · ${u.nome || u.email}`, cli: c.id, area: 'pessoas' })
      for (const m of d.membros) if (m.criado_em) todos.push({ em: m.criado_em, ic: 'users', t: 'Pessoa entrou no Nosso Time', d: `${NOME_NT[m.tipo] ?? m.tipo} · ${m.nome}`, cli: c.id, area: 'pessoas' })
      for (const i of d.nt?.itens ?? []) todos.push({ em: i.criado_em, ic: 'task', t: 'Comando/chamado novo', d: i.titulo, cli: c.id, area: 'comandos' })
      for (const r of d.nt?.reunioes ?? []) todos.push({ em: r.quando, ic: 'cal', t: 'Reunião', d: `${r.assunto} · ${r.participantes} participantes`, cli: c.id, area: 'reunioes' })
      const cv = d.nt?.conversas
      if (cv?.ativasHoje) todos.push({ em: Date.now(), ic: 'chat', t: `${cv.ativasHoje} conversas hoje`, d: 'texto não aparece', cli: c.id, area: 'conversas' })
      void nome
    }))
    setOnline(on)
    setEv(todos.filter((e) => e.em >= desde && e.em <= Date.now() + 60e3).sort((a, b) => b.em - a.em))
  }
  useEffect(() => { void carregar() }, [clientes.length, so])
  const nomes = useMemo(() => Object.fromEntries(clientes.map((c) => [c.id, c.nome])), [clientes])
  const [tipo, setTipo] = useState<'' | 'chamados' | 'inspecoes' | 'pessoas' | 'nt'>('')
  const deTipo = (e: Evento) => !tipo || (tipo === 'nt' ? ['comandos', 'reunioes', 'conversas'].includes(e.area) : e.area === tipo)
  const doCli = (ev ?? []).filter((e) => !sel || e.cli === sel)
  const l = doCli.filter(deTipo).slice(0, compacto ? 12 : 80)
  let dia = ''
  return (
    <div className={'torre' + (compacto ? ' compacto' : '')}>
      {!compacto && <Seletor clientes={clientes} atual={sel} escolher={setSel} todos="Todos os clientes" />}
      <div className="torre-cab av-cab"><div className="av-cab-txt"><small className="ar-cap">Últimos 3 dias</small><b>Ao vivo</b></div><button className="ar-voltar av-atualizar" aria-label="Atualizar ao vivo" onClick={() => void carregar()}><Ic n="refresh" t={20} /></button></div>
      <div className="av-online" role="status"><i aria-hidden="true" /><b>{online}</b><span>{online === 1 ? 'pessoa online agora' : 'pessoas online agora'}</span></div>
      {!compacto && <Filtros v={tipo} set={setTipo} op={[['', 'Todos'], ['chamados', `Chamados ${doCli.filter((e) => e.area === 'chamados').length}`], ['inspecoes', `Inspeções ${doCli.filter((e) => e.area === 'inspecoes').length}`], ['pessoas', `Pessoas ${doCli.filter((e) => e.area === 'pessoas').length}`], ['nt', 'Nosso Time']]} />}
      {ev === null && <p className="dica">Carregando…</p>}
      {ev && !l.length && <p className="dica">{tipo ? 'Nada deste tipo nos últimos 3 dias.' : 'Nada aconteceu nos últimos 3 dias.'}</p>}
      <div className="feed av-feed">
        {l.map((e, k) => {
          const d0 = new Date(e.em).toLocaleDateString('pt-BR', { timeZone: 'America/Maceio', weekday: 'long', day: '2-digit', month: '2-digit' })
          const hojeS = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Maceio', weekday: 'long', day: '2-digit', month: '2-digit' })
          const ontemS = new Date(Date.now() - 864e5).toLocaleDateString('pt-BR', { timeZone: 'America/Maceio', weekday: 'long', day: '2-digit', month: '2-digit' })
          const d = d0 === hojeS ? 'Hoje' : d0 === ontemS ? 'Ontem' : d0
          const cab = d !== dia ? (dia = d) : ''
          return (
            <div key={k}>
              {cab && <p className="secao av-dia">{cab}</p>}
              <button className={'it av-it ' + (e.cor ?? 'ci')} onClick={() => abrir(e.cli, e.area)}><span className="h">{e.semHora ? '' : hora(e.em)}</span><span className="av-ic" aria-hidden="true"><Ic n={e.ic} t={16} /></span><span className="av-txt"><b>{e.t}</b><small>{e.d}</small>{!sel && <em>{nomes[e.cli]}</em>}</span></button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Registro de acessos do ADM (LGPD) */
const AREAS: string[] = ['pessoas', 'comandos', 'chamados', 'inspecoes', 'escolas', 'reunioes', 'agenda', 'estrutura', 'conversas', 'mais', 'ajustes', 'avisos']
const NOME_AREA: Record<string, string> = { resumo: 'Quadros', pessoas: 'Pessoas', comandos: 'Comandos', chamados: 'Chamados', inspecoes: 'Inspeções', reunioes: 'Reuniões', conversas: 'Conversas (números)', escolas: 'Escolas', agenda: 'Agenda', estrutura: 'Setores, blocos e pedidos', mais: 'Espaço, convites e lixeira', espaco: 'Espaço usado', ajustes: 'Ajustes', avisos: 'Avisos fixados' }
export function Registro({ abrir }: { abrir: (cli: string, area: Area | null) => void }) {
  const [l, setL] = useState<Acesso[] | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => { void carregarRegistro().then(setL).catch((x) => setErro(traduzirErro(x))) }, [])
  return (
    <div className="torre">
      <Cab ic="shield" t="Registro de acessos" app="LGPD · cada área de cliente que o ADM abriu" />
      {l && l.length > 0 && <Nums l={[{ t: 'Hoje', v: l.filter((a) => a.em >= new Date().setHours(0, 0, 0, 0)).length }, { t: '7 dias', v: l.filter((a) => a.em >= Date.now() - 7 * 864e5).length }, { t: 'Clientes', v: new Set(l.map((a) => a.cliente)).size }]} />}
      {erro && <p className="erro">{erro}</p>}
      {l === null && !erro && <p className="dica">Carregando…</p>}
      {l && !l.length && <p className="dica">Nenhum acesso registrado ainda.</p>}
      <div className="lista">{(l ?? []).map((a) => (
        <details key={a.id} className="li ar-li"><summary><span className="li-ic ci" aria-hidden="true"><Ic n="eye" t={18} /></span><span className="li-txt"><b>{NOME_AREA[a.area] ?? a.area}</b><small>{a.cliente_nome}</small><small>{quando(a.em)} · {a.por}</small></span></summary>
          <div className="det">
            <small>Cliente: <b>{a.cliente_nome}</b> · Área: <b>{NOME_AREA[a.area] ?? a.area}</b></small>
            <small>Dia e hora: <b>{new Date(a.em).toLocaleString('pt-BR', { timeZone: 'America/Maceio', dateStyle: 'full', timeStyle: 'medium' })}</b></small>
            <small>Quem abriu: <b>{a.por}</b></small>
            <button className="primario" onClick={() => abrir(a.cliente, a.area === 'espaco' ? 'mais' : AREAS.includes(a.area as Area) ? a.area as Area : null)}>Abrir esta área do cliente <Ic n="chev" t={16} /></button>
          </div>
        </details>
      ))}</div>
      <EntradasComo />
    </div>
  )
}

/** Dono 13/12: registro de cada "Entrar como" (quem, como quem, em qual app, quando entrou e saiu). Guardado 24 meses. */
function EntradasComo() {
  const [l, setL] = useState<EntradaRegistro[] | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => { void carregarEntradas().then(setL).catch((x) => setErro(traduzirErro(x))) }, [])
  const app = (x: EntradaRegistro) => (x.app === 'nt' ? 'Nosso Time' : 'Time em Campo')
  const fim = (x: EntradaRegistro) => x.fim ? `saiu ${quando(x.fim)}` : x.ate > Date.now() ? 'aberta agora' : `fechou sozinha ${quando(x.ate)}`
  const longa = (ms: number) => new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', dateStyle: 'full', timeStyle: 'medium' })
  return (
    <>
      <Cab ic="users" t="Entradas como outra pessoa" app="Cada vez que o dono entrou como um cliente ou usuário" />
      {erro && <p className="erro">{erro}</p>}
      {l === null && !erro && <p className="dica">Carregando…</p>}
      {l && !l.length && <p className="dica">Nenhuma entrada como outra pessoa ainda.</p>}
      <div className="lista">{(l ?? []).map((x) => (
        <details key={x.id} className="li ar-li"><summary><span className="li-ic ci" aria-hidden="true"><Ic n="eye" t={18} /></span><span className="li-txt"><b>{x.alvo_nome || x.alvo_email || 'Pessoa'}</b><small>{app(x)} · {x.org}</small><small>{quando(x.em)} · {fim(x)}</small></span></summary>
          <div className="det">
            <small>Entrou como: <b>{x.alvo_nome}</b>{x.alvo_email ? ` (${x.alvo_email})` : ''}{x.papel ? ` · ${NOME_NT[x.papel] ?? NOME_OP[x.papel] ?? x.papel}` : ''}</small>
            <small>App e secretaria: <b>{app(x)} · {x.org}</b></small>
            <small>Entrou: <b>{longa(x.em)}</b></small>
            <small>{x.fim ? 'Saiu' : 'Prazo'}: <b>{longa(x.fim ?? x.ate)}</b></small>
            <small>Avisos de segurança desse período (novo ADM, pessoa apagada, exclusões) dizem que foi durante a sua entrada.</small>
          </div>
        </details>
      ))}</div>
    </>
  )
}
