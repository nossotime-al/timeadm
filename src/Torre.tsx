import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  DONO, apagarConvite, atividadeNT, auditoriaNT, carregarConvites, carregarRegistro, carregarUsuarios, chamadosDoCliente, espacoUsado, estaOnline,
  inspecoesDoCliente, lixeiraDoCliente, marcaDe, mudarAtivo, presencaDoCliente, redefinirSenha, registrarAcesso, revogarConvite, rotuloModulos, situacaoConvite, tamanho, traduzirErro,
  type Acesso, type ChamadoOp, type Cliente, type Convite, type InspecaoOp, type ItemLixeira, type MembroNT, type Presenca, type Usuario,
} from './lib'
import './torre.css'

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
const ABERTO = (s: string) => s === 'aberto' || s === 'andamento'
const NOME_OP: Record<string, string> = { adm_operacao: 'ADM', inspetor: 'Inspetor(a)', operador_chamados: 'Operador(a) de chamados' }
const NOME_NT: Record<string, string> = { secretario: 'Secretário(a)', gabinete: 'Equipe de Gabinete', assessoria: 'Assessoria', setor: 'Setor' }
const PRIO: Record<string, string> = { urgente: 'ru', Urgente: 'ru', regular: 'al', Regular: 'al', media: 'al', Média: 'al' }

type Dados = {
  usuarios: Usuario[]; membros: MembroNT[]; presenca: Record<string, Presenca>
  chamados: ChamadoOp[]; inspecoes: InspecaoOp[]; lixeiraOp: ItemLixeira[]
  nt: Awaited<ReturnType<typeof atividadeNT>> | null
}
async function carregarTudo(c: Cliente): Promise<Dados> {
  const nt = Boolean(c.modulos.nosso_time)
  const [usuarios, presenca, chamados, inspecoes, lixeiraOp, aud, ativ] = await Promise.all([
    carregarUsuarios(c.id).catch(() => []), presencaDoCliente(c).catch(() => ({})), chamadosDoCliente(c.id).catch(() => []),
    inspecoesDoCliente(c.id).catch(() => []), lixeiraDoCliente(c.id).catch(() => []),
    nt ? auditoriaNT(c).catch(() => null) : null, nt ? atividadeNT(c).catch(() => null) : null,
  ])
  return { usuarios, membros: aud?.membros ?? [], presenca, chamados, inspecoes, lixeiraOp, nt: ativ }
}

/** Pessoas do cliente nos dois apps, juntas por uid (uma pessoa pode estar nos dois). */
type Pessoa = { uid: string; nome: string; email?: string; papeis: string[]; ativo: boolean; op?: Usuario; p?: Presenca }
function juntarPessoas(d: Dados): Pessoa[] {
  const m = new Map<string, Pessoa>()
  for (const u of d.usuarios) m.set(u.uid, { uid: u.uid, nome: u.nome || u.email, email: u.email, papeis: [`${u.role !== 'adm_operacao' && u.modulos ? rotuloModulos(u.modulos) : NOME_OP[u.role] ?? u.role} · Operação`], ativo: u.ativo, op: u })
  for (const x of d.membros) {
    const papel = `${NOME_NT[x.tipo] ?? x.tipo}${x.adm ? ' · ADM' : ''} · Nosso Time`
    const a = m.get(x.uid)
    if (a) { a.papeis.push(papel); a.ativo = a.ativo || x.ativo; a.email ||= x.email } else m.set(x.uid, { uid: x.uid, nome: x.nome || x.email || '(sem nome)', email: x.email, papeis: [papel], ativo: x.ativo })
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
export const lerPainel = (): Painel => { try { const p = localStorage.getItem('adm-painel') as Painel | null; if (p && PAINEIS.some((x) => x.id === p)) return p } catch { /* */ } return 'torre' }
export function definirPainel(p: Painel) { try { localStorage.setItem('adm-painel', p) } catch { /* */ } window.dispatchEvent(new Event('adm-painel')) }
function usePainel() {
  const [p, setP] = useState<Painel>(lerPainel)
  useEffect(() => { const f = () => setP(lerPainel()); window.addEventListener('adm-painel', f); return () => window.removeEventListener('adm-painel', f) }, [])
  return p
}
const MODULOS_NOMES: [keyof Cliente['modulos'], string][] = [['inspecao', 'Inspeção'], ['chamados', 'Chamados'], ['nosso_time', 'Nosso Time']]

export type Area = 'pessoas' | 'comandos' | 'chamados' | 'inspecoes' | 'reunioes' | 'conversas' | 'mais' | 'ajustes'

export type Foco = { cli: string; area: Area | null; n: number }
export function Torre({ clientes, ajustes, novoCliente, foco }: { clientes: Cliente[]; ajustes: (c: Cliente) => ReactNode; novoCliente: () => void; foco?: Foco | null }) {
  const [sel, setSel] = useState(() => { try { return localStorage.getItem('adm-cliente') || clientes[0]?.id || '' } catch { return clientes[0]?.id || '' } })
  const cli = clientes.find((c) => c.id === sel) ?? clientes[0]
  const [dados, setDados] = useState<Dados | null>(null)
  const [area, setArea] = useState<Area | null>(null)
  const painel = usePainel()
  const [erro, setErro] = useState('')
  async function carregar() {
    if (!cli) return
    setDados(null); setErro('')
    try { setDados(await carregarTudo(cli)) } catch (x) { setErro(traduzirErro(x)) }
  }
  useEffect(() => {
    const p = pendente.current; pendente.current = null
    setArea(p); if (!cli) return
    try { localStorage.setItem('adm-cliente', cli.id) } catch { /* */ }
    void registrarAcesso(cli, p ?? 'resumo'); void carregar()
  }, [cli?.id])
  const pendente = useRef<Area | null>(null)
  useEffect(() => {
    if (!foco) return
    if (foco.cli === cli?.id) { if (foco.area) abrir(foco.area) } else { pendente.current = foco.area; setSel(foco.cli) }
  }, [foco?.n])
  function abrir(a: Area) { setArea(a); if (cli) void registrarAcesso(cli, a); window.scrollTo({ top: 0 }) }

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
  const lixo = (dados?.lixeiraOp.length ?? 0) + (dados?.nt?.lixeira.length ?? 0)
  const nt = Boolean(cli.modulos.nosso_time)

  const conteudo = (a: Area) => a === 'ajustes' ? ajustes(cli) : !dados ? <p className="dica">Carregando…</p> : (
    <>
      {a === 'pessoas' && <Pessoas cli={cli} pessoas={pessoas} recarregar={carregar} />}
      {a === 'comandos' && <ListaComandos itens={itens} />}
      {a === 'chamados' && <ListaChamados chamados={dados.chamados} />}
      {a === 'inspecoes' && <ListaInspecoes l={dados.inspecoes} />}
      {a === 'reunioes' && <ListaReunioes l={dados.nt?.reunioes ?? []} />}
      {a === 'conversas' && <Conversas c={dados.nt?.conversas} />}
      {a === 'mais' && <Mais cli={cli} dados={dados} />}
    </>
  )
  const resolvidos = (dados?.chamados ?? []).filter((c) => c.status === 'resolvido').length
  const pctRes = dados?.chamados.length ? Math.round((resolvidos / dados.chamados.length) * 100) : 0
  // linhas usadas pela Ficha única e pela Atividade do Espelho
  const LINHAS: [Area, string, string, string, string, string?][] = [
    ['pessoas', '👥', 'Pessoas', 'ADM, secretário, equipe…', dados ? String(pessoas.filter((p) => p.ativo).length) : '…', `🟢 ${online} online`],
    ...(nt ? [['comandos', '📌', 'Comandos e chamados', 'Nosso Time', dados ? String(cmdAbertos.length) : '…', `${cmdAtrasados.length} atrasados`] as [Area, string, string, string, string, string]] : []),
    ...(cli.modulos.chamados ? [['chamados', '🛠️', 'Chamados das escolas', 'Time Operação', dados ? String(chAbertos.length) : '…', 'abertos'] as [Area, string, string, string, string, string]] : []),
    ...(cli.modulos.inspecao ? [['inspecoes', '📋', 'Inspeções', '', dados ? String(inspMes) : '…', 'no mês'] as [Area, string, string, string, string, string]] : []),
    ...(nt ? [['reunioes', '📅', 'Reuniões', '', dados ? String(reuSemana) : '…', 'na semana'] as [Area, string, string, string, string, string],
      ['conversas', '💬', 'Conversas', 'só números, nunca o texto', dados ? String(dados.nt?.conversas.ativasHoje ?? 0) : '…', 'hoje'] as [Area, string, string, string, string, string]] : []),
    ['mais', '📦', 'Espaço, convites e lixeira', '', dados ? String(lixo) : '…', 'na lixeira'],
    ['ajustes', '⚙️', 'Ajustes', 'convidar, logo, módulos, suspender', '›'],
  ]
  const cab = (
    <div className="torre-cab">
      {cli.logo_url ? <img src={cli.logo_url} alt="" /> : <span className="torre-brasao">🏛️</span>}
      <div><b>{cli.nome}</b><small>Nosso Time {marcaDe(cli)} · {cli.status === 'ativo' ? '● ativo' : cli.status === 'suspenso' ? '⏸️ suspenso' : '● implantando'}</small></div>
      <button className="quieto" title="Atualizar números" onClick={() => void carregar()}>↻</button>
    </div>
  )

  return (
    <div className={'torre painel-' + painel}>
      <div className="torre-chips" role="tablist">
        {clientes.map((c) => <button key={c.id} className={'chip' + (c.id === cli.id ? ' on' : '')} onClick={() => setSel(c.id)}>{c.nome}{c.status === 'suspenso' ? ' ⏸️' : ''}</button>)}
        <button className="chip" onClick={novoCliente}>＋ Novo</button>
      </div>
      {erro && <p className="erro">{erro}</p>}

      {painel === 'espelho' ? (
        <>
          <div className="espelho-faixa">
            {cli.logo_url ? <img src={cli.logo_url} alt="" /> : <span className="torre-brasao">🏛️</span>}
            <div><b>{cli.nome}</b><small>Você está vendo como ADM · acesso registrado</small></div>
            <button className="quieto" title="Atualizar números" onClick={() => void carregar()}>↻</button>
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
                <div className="chips">{LINHAS.filter(([k]) => !['pessoas', 'ajustes'].includes(k)).map(([k, ic, t]) => <button key={k} className={'chip' + (area === k ? ' on' : '')} onClick={() => abrir(k)}>{ic} {t}</button>)}</div>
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
          <button className="quieto voltar" onClick={() => setArea(null)}>‹ {cli.nome}</button>
          {conteudo(area)}
        </section>
      ) : (
        <>
          {cab}
          <div className="tiles">
            <Tile n={dados ? pessoas.filter((p) => p.ativo).length : null} t="Pessoas" s={`🟢 ${online} online agora`} onClick={() => abrir('pessoas')} />
            {nt && <Tile n={dados ? cmdAbertos.length : null} cor="amarelo" t="Comandos abertos" s={`${cmdAtrasados.length} atrasados`} onClick={() => abrir('comandos')} />}
            {cli.modulos.chamados && <Tile n={dados ? chAbertos.length : null} cor="vermelho" t="Chamados escolas" s={`${chUrg.length} urgentes`} onClick={() => abrir('chamados')} />}
            {cli.modulos.inspecao && <Tile n={dados ? inspMes : null} t="Inspeções" s="no mês" onClick={() => abrir('inspecoes')} />}
            {nt && <Tile n={dados ? reuSemana : null} t="Reuniões" s="nesta semana" onClick={() => abrir('reunioes')} />}
            {nt && <Tile n={dados ? dados.nt?.conversas.ativasHoje ?? 0 : null} t="Conversas hoje" s="só números" onClick={() => abrir('conversas')} />}
            <button className="t w" onClick={() => abrir('mais')}>
              <span><small>📦 Espaço · ✉️ Convites · 🗑️ Lixeira</small><b>{dados ? `${lixo} na lixeira` : '…'}</b></span><i>›</i>
            </button>
            <button className="t w" onClick={() => abrir('ajustes')}>
              <span><small>⚙️ Ajustes</small><b>Convidar · Logo · Módulos</b></span><i>›</i>
            </button>
          </div>
        </>
      )}
      <p className="torre-lgpd">🔒 Senhas e textos de conversa nunca aparecem. Cada área que você abre fica no Registro.</p>
    </div>
  )
}

function Tile({ n, t, s, cor, onClick }: { n: number | null; t: string; s: string; cor?: 'amarelo' | 'vermelho'; onClick: () => void }) {
  return <button className="t" onClick={onClick}><b className={cor}>{n ?? '…'}</b><span>{t}</span><small>{s}</small></button>
}

function Filtros<T extends string>({ op, v, set }: { op: [T, string][]; v: T; set: (x: T) => void }) {
  return <div className="chips">{op.map(([k, t]) => <button key={k} className={'chip' + (v === k ? ' on' : '')} onClick={() => set(k)}>{t}</button>)}</div>
}

function Pessoas({ cli, pessoas, recarregar }: { cli: Cliente; pessoas: Pessoa[]; recarregar: () => Promise<void> }) {
  const [f, setF] = useState<'todos' | 'online' | 'adm' | 'off'>('todos')
  const [aviso, setAviso] = useState(''); const [erro, setErro] = useState('')
  const l = pessoas.filter((p) => f === 'todos' ? true : f === 'online' ? estaOnline(p.p) : f === 'adm' ? p.papeis.some((x) => /ADM/.test(x)) : !p.ativo)
  return (
    <>
      <h2>👥 Pessoas</h2>
      <Filtros v={f} set={setF} op={[['todos', `Todos ${pessoas.length}`], ['online', `🟢 Online ${pessoas.filter((p) => estaOnline(p.p)).length}`], ['adm', 'ADM'], ['off', 'Desativados']]} />
      {aviso && <p className="ok-txt" onClick={() => setAviso('')}>{aviso}</p>}
      {erro && <p className="erro">{erro}</p>}
      {!l.length && <p className="dica">Ninguém aqui.</p>}
      <div className="lista">
        {l.map((p) => (
          <details key={p.uid} className="pessoa">
            <summary>
              <span className="av">{p.nome.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()}<i className={estaOnline(p.p) ? 'on' : ''} /></span>
              <span className="pn"><b>{p.nome}</b><small>{p.papeis.join(' / ')}</small></span>
              <span className="pr">{!p.ativo ? <em className="tag ru">desativado</em> : estaOnline(p.p) ? <em className="tag ok">online</em> : <small>{haQuanto(p.p?.visto_em)}</small>}</span>
            </summary>
            <div className="linha">
              {p.email && <small className="dica">{p.email}</small>}
              {p.email && <button onClick={async () => { try { await redefinirSenha(p.email!); setAviso(`Link de nova senha enviado para ${p.email}.`) } catch (x) { setErro(traduzirErro(x)) } }}>🔑 Redefinir senha</button>}
              {p.op && p.email !== DONO && <button className={p.op.ativo ? 'suspender' : 'reativar'} onClick={async () => { try { await mudarAtivo(cli.id, p.uid, !p.op!.ativo); await recarregar() } catch (x) { setErro(traduzirErro(x)) } }}>{p.op.ativo ? '⏸️ Desativar na Operação' : '▶️ Reativar na Operação'}</button>}
            </div>
          </details>
        ))}
      </div>
      <p className="dica">Online = app aberto nos últimos 5 minutos.</p>
    </>
  )
}

function ListaComandos({ itens }: { itens: NonNullable<Dados['nt']>['itens'] }) {
  const [f, setF] = useState<'abertos' | 'atrasados' | 'resolvidos'>('abertos')
  const agora = Date.now()
  const l = itens.filter((i) => f === 'resolvidos' ? i.status === 'resolvido' : ABERTO(i.status) && (f === 'abertos' || (i.prazo ?? Infinity) < agora))
  return (
    <>
      <h2>📌 Comandos e chamados · Nosso Time</h2>
      <Filtros v={f} set={setF} op={[['abertos', 'Abertos'], ['atrasados', 'Atrasados'], ['resolvidos', 'Resolvidos']]} />
      {!l.length && <p className="dica">Nada aqui.</p>}
      <div className="lista">{l.slice(0, 100).map((i) => (
        <details key={i.id} className="li"><summary><b>{i.nivel && <em className={'tag ' + (PRIO[i.nivel] ?? 'ci')}>{i.nivel}</em>} {i.titulo}</b>
          <small>{i.status === 'andamento' ? 'Fazendo' : i.status === 'resolvido' ? 'Resolvido' : 'Aberto'}{i.prazo ? ` · prazo ${quando(i.prazo)}` : ''}</small></summary>
          <p>Criado em {quando(i.criado_em)}{i.atualizado_em ? ` · última mudança ${quando(i.atualizado_em)}` : ''}{i.prazo && ABERTO(i.status) && i.prazo < Date.now() ? ' · ⚠️ atrasado' : ''}</p></details>
      ))}</div>
    </>
  )
}

function ListaChamados({ chamados }: { chamados: ChamadoOp[] }) {
  const [f, setF] = useState<'aberto' | 'andamento' | 'resolvido'>('aberto')
  const l = chamados.filter((c) => c.status === f)
  const n = (s: string) => chamados.filter((c) => c.status === s).length
  return (
    <>
      <h2>🛠️ Chamados das escolas · Time Operação</h2>
      <Filtros v={f} set={setF} op={[['aberto', `Abertos ${n('aberto')}`], ['andamento', `Fazendo ${n('andamento')}`], ['resolvido', `Resolvidos ${n('resolvido')}`]]} />
      {!l.length && <p className="dica">Nada aqui.</p>}
      <div className="lista">{l.slice(0, 100).map((c) => (
        <details key={c.id} className="li"><summary><b><em className={'tag ' + (PRIO[c.prioridade] ?? 'ci')}>{c.prioridade}</em> {c.categoria_problema} · {c.ambiente}</b>
          <small>{c.unidade_nome} · {c.responsavel_nome ? `com ${c.responsavel_nome}` : 'sem responsável'} · {c.status === 'resolvido' ? `resolvido ${quando(c.resolvido_em)}` : `prazo ${quando(c.prazo)}`}{c.reincidente ? ' · 🔁 reincidente' : ''}</small></summary>
          <p>{c.descricao || 'Sem descrição.'}</p><small>Aberto por {c.aberto_por_nome || '—'} em {quando(c.aberto_em)}</small></details>
      ))}</div>
    </>
  )
}

function ListaInspecoes({ l }: { l: InspecaoOp[] }) {
  return (
    <>
      <h2>📋 Inspeções</h2>
      {!l.length && <p className="dica">Nenhuma inspeção ainda.</p>}
      <div className="lista">{l.slice(0, 100).map((i) => (
        <div key={i.id} className="li"><b>{i.unidade}</b>
          <small>{i.dia.split('-').reverse().join('/')} · {i.inspetor} · {i.status === 'completed' ? 'concluída' : 'rascunho'} · {i.ambientes} ambientes{i.pessimos ? ` · ${i.pessimos} péssimos` : ''}</small></div>
      ))}</div>
    </>
  )
}

function ListaReunioes({ l }: { l: NonNullable<Dados['nt']>['reunioes'] }) {
  return (
    <>
      <h2>📅 Reuniões</h2>
      {!l.length && <p className="dica">Nenhuma reunião ainda.</p>}
      <div className="lista">{l.slice(0, 100).map((r) => (
        <div key={r.id} className="li"><b>{r.assunto || '(sem assunto)'}</b><small>{quando(r.quando)} · {r.status} · {r.participantes} participantes</small></div>
      ))}</div>
    </>
  )
}

function Conversas({ c }: { c?: NonNullable<Dados['nt']>['conversas'] }) {
  return (
    <>
      <h2>💬 Conversas</h2>
      {!c?.disponivel && <p className="dica">Os números aparecem a partir das próximas mensagens (o contador começou em 29/11).</p>}
      <div className="tiles">
        <div className="t"><b>{c?.ativasHoje ?? 0}</b><span>Conversas hoje</span></div>
        <div className="t"><b>{c?.pares ?? 0}</b><span>Duplas que já conversaram</span></div>
        <div className="t w"><span><small>Mensagens contadas</small><b>{c?.mensagens ?? 0}</b></span></div>
      </div>
      <p className="dica">O texto, os áudios e os anexos das conversas são privados das duas pessoas (LGPD). Aqui aparecem só os números.</p>
    </>
  )
}

function Mais({ cli, dados }: { cli: Cliente; dados: Dados }) {
  const [esp, setEsp] = useState<Awaited<ReturnType<typeof espacoUsado>> | null>(null)
  const [contando, setContando] = useState(-1)
  const [convites, setConvites] = useState<Convite[] | null>(null)
  const [erro, setErro] = useState('')
  const carregarCv = () => carregarConvites(cli).then(setConvites).catch((x) => setErro(traduzirErro(x)))
  useEffect(() => { void carregarCv() }, [cli.id])
  const lixo = [...dados.lixeiraOp.map((x) => ({ ...x, app: 'Operação' })), ...(dados.nt?.lixeira ?? []).map((x) => ({ ...x, tipo: '', app: 'Nosso Time' }))].sort((a, b) => b.excluido_em - a.excluido_em)
  const valendo = (convites ?? []).filter((c) => situacaoConvite(c) === 'valendo')
  return (
    <>
      {erro && <p className="erro">{erro}</p>}
      <h2>📦 Espaço usado</h2>
      {esp ? (
        <div className="tiles">
          <div className="t"><b>{tamanho(esp.bytes)}</b><span>Fotos e arquivos</span><small>{esp.arquivos}{esp.parcial ? '+' : ''} arquivos</small></div>
          <div className="t"><b>{tamanho(esp.banco)}</b><span>Banco de dados</span></div>
        </div>
      ) : (
        <button disabled={contando >= 0} onClick={async () => { setContando(0); void registrarAcesso(cli, 'espaco'); try { setEsp(await espacoUsado(cli, setContando)) } catch (x) { setErro(traduzirErro(x)) } finally { setContando(-1) } }}>
          {contando >= 0 ? `Contando… ${contando} arquivos` : 'Calcular espaço usado'}
        </button>
      )}
      <h2>✉️ Convites valendo</h2>
      {convites === null ? <p className="dica">Carregando…</p> : !valendo.length ? <p className="dica">Nenhum convite valendo agora.</p> : (
        <div className="lista">{valendo.map((c) => (
          <div key={c.app + c.hash} className="li row"><span><b>{c.app === 'nt' ? 'Nosso Time' : 'Time Operação'} · {c.master ? 'ADM master' : c.adm || c.role === 'adm_operacao' ? 'ADM' : c.modulos ? rotuloModulos(c.modulos) : NOME_NT[c.role] ?? NOME_OP[c.role] ?? c.role}{c.nome_sugerido ? ` · ${c.nome_sugerido}` : ''}</b><small>vale até {quando(c.expira_em)}</small></span>
            <button className="suspender" onClick={async () => { await revogarConvite(cli, c); await carregarCv() }}>Revogar</button></div>
        ))}</div>
      )}
      {convites && convites.some((c) => ['vencido', 'revogado'].includes(situacaoConvite(c))) && (
        <button className="quieto" onClick={async () => { for (const c of convites.filter((x) => ['vencido', 'revogado'].includes(situacaoConvite(x)))) await apagarConvite(cli, c); await carregarCv() }}>Limpar convites vencidos e revogados</button>
      )}
      <h2>🗑️ Lixeira (30 dias)</h2>
      {!lixo.length ? <p className="dica">A lixeira está vazia.</p> : (
        <div className="lista">{lixo.map((x) => <div key={x.app + x.id} className="li"><b>{x.titulo}</b><small>{x.app} · excluído {quando(x.excluido_em)}{'excluido_nome' in x && x.excluido_nome ? ` por ${x.excluido_nome}` : ''}</small></div>)}</div>
      )}
      <p className="dica">Para restaurar, o ADM do cliente usa a lixeira no app dele.</p>
    </>
  )
}

/* ------------------------------------------------------------------ Ao vivo: tudo o que acontece em todos os clientes */
type Evento = { em: number; ic: string; t: string; d: string; cli: string; area: Area; semHora?: boolean }
export function AoVivo({ clientes, abrir }: { clientes: Cliente[]; abrir: (cli: string, area: Area) => void }) {
  const [sel, setSel] = useState('')
  const [ev, setEv] = useState<Evento[] | null>(null)
  const [online, setOnline] = useState(0)
  async function carregar() {
    setEv(null)
    const desde = Date.now() - 3 * 864e5
    const todos: Evento[] = []; let on = 0
    await Promise.all(clientes.map(async (c) => {
      const d = await carregarTudo(c).catch(() => null); if (!d) return
      const nome = c.nome
      on += Object.values(d.presenca).filter(estaOnline).length
      for (const x of d.chamados) {
        todos.push({ em: x.aberto_em, ic: '🛠️', t: `Chamado ${String(x.prioridade).toLowerCase()} aberto`, d: `${x.unidade_nome} · ${x.categoria_problema}${x.aberto_por_nome ? ` · por ${x.aberto_por_nome}` : ''}`, cli: c.id, area: 'chamados' })
        if (x.resolvido_em) todos.push({ em: x.resolvido_em, ic: '✅', t: 'Chamado resolvido com foto', d: `${x.unidade_nome} · ${x.categoria_problema}`, cli: c.id, area: 'chamados' })
      }
      for (const i of d.inspecoes) if (i.status === 'completed' && i.dia) todos.push({ em: new Date(i.dia + 'T12:00:00-03:00').getTime(), ic: '📋', t: 'Inspeção concluída', d: `${i.unidade} · ${i.inspetor}${i.pessimos ? ` · ${i.pessimos} péssimos` : ''}`, cli: c.id, area: 'inspecoes', semHora: true })
      for (const u of d.usuarios) if (u.criado_em) todos.push({ em: u.criado_em, ic: '👤', t: 'Pessoa entrou por convite', d: `${NOME_OP[u.role] ?? u.role} · ${u.nome || u.email}`, cli: c.id, area: 'pessoas' })
      for (const m of d.membros) if (m.criado_em) todos.push({ em: m.criado_em, ic: '👤', t: 'Pessoa entrou no Nosso Time', d: `${NOME_NT[m.tipo] ?? m.tipo} · ${m.nome}`, cli: c.id, area: 'pessoas' })
      for (const i of d.nt?.itens ?? []) todos.push({ em: i.criado_em, ic: '📌', t: 'Comando/chamado novo', d: i.titulo, cli: c.id, area: 'comandos' })
      for (const r of d.nt?.reunioes ?? []) todos.push({ em: r.quando, ic: '📅', t: 'Reunião', d: `${r.assunto} · ${r.participantes} participantes`, cli: c.id, area: 'reunioes' })
      const cv = d.nt?.conversas
      if (cv?.ativasHoje) todos.push({ em: Date.now(), ic: '💬', t: `${cv.ativasHoje} conversas hoje`, d: 'texto não aparece', cli: c.id, area: 'conversas' })
      void nome
    }))
    setOnline(on)
    setEv(todos.filter((e) => e.em >= desde && e.em <= Date.now() + 60e3).sort((a, b) => b.em - a.em))
  }
  useEffect(() => { void carregar() }, [clientes.length])
  const nomes = useMemo(() => Object.fromEntries(clientes.map((c) => [c.id, c.nome])), [clientes])
  const l = (ev ?? []).filter((e) => !sel || e.cli === sel).slice(0, 80)
  let dia = ''
  return (
    <div className="torre">
      <div className="torre-chips">
        <button className={'chip' + (!sel ? ' on' : '')} onClick={() => setSel('')}>Todos os clientes</button>
        {clientes.map((c) => <button key={c.id} className={'chip' + (sel === c.id ? ' on' : '')} onClick={() => setSel(c.id)}>{c.nome}</button>)}
      </div>
      <div className="torre-cab"><span className="torre-brasao">📡</span><div><b>Ao vivo</b><small>Últimos 3 dias · 🟢 {online} pessoas online agora</small></div><button className="quieto" onClick={() => void carregar()}>↻</button></div>
      {ev === null && <p className="dica">Carregando…</p>}
      {ev && !l.length && <p className="dica">Nada aconteceu nos últimos 3 dias.</p>}
      <div className="feed">
        {l.map((e, k) => {
          const d = new Date(e.em).toLocaleDateString('pt-BR', { timeZone: 'America/Maceio', weekday: 'long', day: '2-digit', month: '2-digit' })
          const cab = d !== dia ? (dia = d) : ''
          return (
            <div key={k}>
              {cab && <p className="secao">{cab}</p>}
              <div className="it" role="button" onClick={() => abrir(e.cli, e.area)}><span className="h">{e.semHora ? '' : hora(e.em)}</span><div><b>{e.ic} {e.t}</b><small>{!sel && `${nomes[e.cli]} · `}{e.d}</small></div></div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Registro de acessos do ADM (LGPD) */
const NOME_AREA: Record<string, string> = { resumo: 'Quadros', pessoas: 'Pessoas', comandos: 'Comandos', chamados: 'Chamados', inspecoes: 'Inspeções', reunioes: 'Reuniões', conversas: 'Conversas (números)', mais: 'Espaço, convites e lixeira', espaco: 'Espaço usado', ajustes: 'Ajustes' }
export function Registro() {
  const [l, setL] = useState<Acesso[] | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => { void carregarRegistro().then(setL).catch((x) => setErro(traduzirErro(x))) }, [])
  return (
    <div className="torre">
      <div className="torre-cab"><span className="torre-brasao">📜</span><div><b>Registro de acessos</b><small>Cada área de cliente que o ADM abriu (LGPD)</small></div></div>
      {erro && <p className="erro">{erro}</p>}
      {l === null && !erro && <p className="dica">Carregando…</p>}
      {l && !l.length && <p className="dica">Nenhum acesso registrado ainda.</p>}
      <div className="lista">{(l ?? []).map((a) => <div key={a.id} className="li"><b>{a.cliente_nome} · {NOME_AREA[a.area] ?? a.area}</b><small>{quando(a.em)} · {a.por}</small></div>)}</div>
    </div>
  )
}
