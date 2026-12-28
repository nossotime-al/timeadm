/*
 * Central de conexões (dono 22/12, escolheu o desenho C · Mesa por órgão).
 * Esquerda: os órgãos, em "Entregamos a" (leem o Nosso Time com uma chave) e "Recebemos de" (o Nosso Time busca nos sistemas deles).
 * Direita: a ficha do órgão. Entregamos: quadro de cliente × tipo de dado (toque dá ou tira, vale na hora, sem chave nova),
 * prazo, limite e o uso de hoje. Recebemos: o que traz, para quais clientes, em qual página do painel de cada um (dono 27/12), como é
 * coletado e o que chegou. "Nova conexão" abre em passos (3 para entregar, 4 para receber). A chave nova aparece uma vez só, nesta tela, e some ao fechar.
 */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Ic } from './icones'
import { traduzirErro, type Cliente } from './lib'
import {
  A_CADA, CABECALHOS, DIAS, LIMITES, NOVA, PERIODOS, SEM_CHAVE, TIPOS, URL_API, apagarConexao, buscarAgora, carregarConexoes, carregarPaginas, carregarRecebido, carregarRegistro, carregarRegistroTodos, cortar, criarSaida,
  dataCurta, destinosDe, diaDe, faltaDestino, guardarEntrada, iniciais, mudarEntrada, mudarPermissoes, noPeriodo, nomeDaPagina, paginasPorAssunto, quandoCurto, reativar, renovar, situacao, trocarChave,
  type Conexao, type Destinos, type LinhaRegistro, type LinhaTodos, type Paginas, type Periodo, type Permissoes, type Tipo,
} from './conexoesDados'
import './conexoes.css'

const msg = (x: unknown) => (x instanceof Error ? x.message : traduzirErro(x))
const TODOS = '__todos'
const DIR = { sai: { t: 'Entregamos', seta: '→', cap: 'Entregamos a' }, entra: { t: 'Recebemos', seta: '←', cap: 'Recebemos de' } } as const

export function Conexoes({ clientes }: { clientes: Cliente[] }) {
  const [lista, setLista] = useState<Conexao[] | null>(null)
  const [erro, setErro] = useState('')
  const [sel, setSel] = useState(() => { try { return localStorage.getItem('adm-conexao') ?? '' } catch { return '' } })
  const [busca, setBusca] = useState('')
  const [novo, setNovo] = useState<'' | 'sai' | 'entra' | 'escolher'>('')
  const recarregar = async (manter?: string) => {
    try { const l = await carregarConexoes(); setLista(l); if (manter) escolher(manter) } catch (x) { setErro(msg(x)) }
  }
  useEffect(() => { void recarregar() }, [])
  const escolher = (id: string) => { setSel(id); try { localStorage.setItem('adm-conexao', id) } catch { /* */ } }
  const norm = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const achados = (lista ?? []).filter((c) => !busca || norm(`${c.orgao} ${c.sub ?? ''}`).includes(norm(busca)))
  const todos = sel === TODOS && Boolean(lista?.length)
  const atual = todos ? null : lista?.find((c) => c.id === sel) ?? lista?.[0] ?? null
  const grupo = (s: 'sai' | 'entra') => achados.filter((c) => c.sentido === s)
  return (
    <div className="cx">
      <aside className="painel cx-lista" aria-label="Órgãos conectados">
        <div className="cx-lista-cab">
          <h2>Conexões</h2>
          <button type="button" className="primario cx-mais" aria-label="Nova conexão" title="Nova conexão" onClick={() => setNovo('escolher')}><Ic n="plus" t={18} l={2.4} /></button>
        </div>
        <label className="cx-busca"><Ic n="search" t={17} /><input type="search" placeholder="Buscar órgão" aria-label="Buscar órgão" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        {lista === null && !erro && <p className="dica">Carregando…</p>}
        {/* dono 22/12: "Todos os órgãos" no topo, abre o registro de todos juntos */}
        {lista && lista.length > 0 && (
          <button type="button" className={'cx-org cx-todos' + (todos ? ' on' : '')} aria-current={todos ? 'true' : undefined} onClick={() => escolher(TODOS)}>
            <span className="cx-av" aria-hidden="true"><Ic n="layers" t={18} /></span>
            <span className="cx-org-t"><b>Todos os órgãos</b><small className="cx-tom-novo">Registro de todos juntos</small></span>
          </button>
        )}
        {(['sai', 'entra'] as const).map((s) => (
          <div key={s} className="cx-grupo" role="group" aria-label={DIR[s].cap}>
            <p className={'cx-cap cx-' + s}>{DIR[s].seta} {DIR[s].cap}</p>
            {grupo(s).map((c) => {
              const st = situacao(c)
              return (
                <button key={c.id} type="button" className={'cx-org cx-' + s + (atual?.id === c.id ? ' on' : '')} aria-current={atual?.id === c.id ? 'true' : undefined} onClick={() => escolher(c.id)}>
                  <span className="cx-av" aria-hidden="true">{iniciais(c.orgao)}</span>
                  <span className="cx-org-t"><b>{c.orgao}</b><small className={'cx-tom-' + st.tom}>{st.t}</small></span>
                </button>
              )
            })}
            {lista && !grupo(s).length && <p className="dica cx-vazio-g">{busca ? 'Nenhum com esse nome.' : s === 'sai' ? 'Nenhum órgão lê o Nosso Time ainda.' : 'O Nosso Time ainda não busca em nenhum sistema.'}</p>}
          </div>
        ))}
      </aside>
      <section className="painel cx-ficha" aria-label="Conexão escolhida">
        {erro && <p className="erro" role="alert">{erro}</p>}
        {lista && !lista.length ? <Vazio comecar={setNovo} /> : todos && lista ? <RegistroTodos lista={lista} clientes={clientes} abrir={escolher} /> : atual ? <Ficha key={atual.id} c={atual} clientes={clientes} mudou={() => void recarregar(atual.id)} sumiu={() => { escolher(''); void recarregar() }} /> : null}
      </section>
      {novo && <NovaConexao inicio={novo} clientes={clientes} fechar={(id) => { setNovo(''); if (id) void recarregar(id) }} />}
    </div>
  )
}

function Vazio({ comecar }: { comecar: (s: 'sai' | 'entra') => void }) {
  return (
    <div className="cx-zero">
      <span className="cx-zero-ic" aria-hidden="true"><Ic n="link" t={30} /></span>
      <h1>Ligue o Nosso Time a outros sistemas</h1>
      <p className="dica">Dê a um órgão uma chave para ler os seus dados, ou guarde aqui a chave que um órgão te deu para o Nosso Time buscar os dados dele.</p>
      <div className="cx-zero-op">
        <button type="button" className="cx-op cx-sai" onClick={() => comecar('sai')}><span className="cx-chip">→ O Nosso Time entrega</span><b>Dar acesso a um órgão</b><span className="dica">Ele lê só o que você escolher, pelo tempo que você marcar.</span></button>
        <button type="button" className="cx-op cx-entra" onClick={() => comecar('entra')}><span className="cx-chip">← O Nosso Time recebe</span><b>Ler dados de outro sistema</b><span className="dica">Você guarda a chave deles, e o Nosso Time busca sozinho.</span></button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ ficha do órgão */
function Ficha({ c, clientes, mudou, sumiu }: { c: Conexao; clientes: Cliente[]; mudou: () => void; sumiu: () => void }) {
  const st = situacao(c)
  const sai = c.sentido === 'sai'
  const [aba, setAba] = useState<'acesso' | 'recebido' | 'registro'>('acesso')
  const [fazendo, setFazendo] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [chaveNova, setChaveNova] = useState('')
  const [confirmar, setConfirmar] = useState<'' | 'cortar' | 'apagar' | 'trocar'>('')
  const fazer = async (nome: string, f: () => Promise<unknown>, ok?: string) => {
    setErro(''); setAviso(''); setFazendo(nome); setConfirmar('')
    try { await f(); if (ok) setAviso(ok); mudou() } catch (x) { setErro(msg(x)) } finally { setFazendo('') }
  }
  const abas: [typeof aba, string][] = sai ? [['acesso', 'Acesso'], ['registro', 'Registro']] : [['acesso', 'Busca'], ['recebido', 'Dados recebidos'], ['registro', 'Registro']]
  return (
    <>
      <div className="cx-fcab">
        <div className="cx-fcab-t">
          <span className={'cx-chip cx-' + c.sentido}>{DIR[c.sentido].seta} {DIR[c.sentido].t}</span>
          <h1>{c.orgao}</h1>
          <p className="dica">{c.sub ? `${c.sub} · ` : ''}<span className={'cx-tom-' + st.tom}>{st.t}</span></p>
        </div>
        <div className="cx-acoes">
          {c.estado === 'cortada' ? <>
            <button type="button" className="primario" disabled={Boolean(fazendo)} onClick={() => void fazer('reativar', () => reativar(c.id), 'Ligada de novo.')}><Ic n="refresh" t={17} />{fazendo === 'reativar' ? 'Ligando…' : 'Ligar de novo'}</button>
            <button type="button" className="suspender" disabled={Boolean(fazendo)} onClick={() => setConfirmar('apagar')}><Ic n="trash" t={17} />Apagar</button>
          </> : sai ? <>
            <button type="button" disabled={Boolean(fazendo)} onClick={() => setConfirmar('trocar')}><Ic n="key" t={17} />Trocar a chave</button>
            <button type="button" className="suspender" disabled={Boolean(fazendo)} onClick={() => setConfirmar('cortar')}><Ic n="x" t={17} l={2.2} />Cortar agora</button>
          </> : <>
            <button type="button" disabled={Boolean(fazendo)} onClick={() => void fazer('buscar', async () => { const r = await buscarAgora(c.id); if (!r.ok) throw new Error(r.resultado) ; setAviso(r.resultado) })}><Ic n="refresh" t={17} />{fazendo === 'buscar' ? 'Buscando…' : 'Buscar agora'}</button>
            <button type="button" className="suspender" disabled={Boolean(fazendo)} onClick={() => setConfirmar('cortar')}><Ic n="x" t={17} l={2.2} />Desligar</button>
          </>}
        </div>
      </div>
      {confirmar && (
        <div className="cx-confirma" role="alertdialog" aria-label="Confirmar">
          <p><b>{confirmar === 'cortar' ? (sai ? `Cortar a chave do ${c.orgao}?` : `Parar de buscar no ${c.orgao}?`) : confirmar === 'trocar' ? 'Trocar a chave?' : `Apagar a conexão com ${c.orgao}?`}</b>{' '}
            <span className="dica">{confirmar === 'cortar' ? (sai ? 'A chave para de abrir na hora. Dá para ligar de novo depois.' : 'Os dados que já chegaram ficam. Dá para ligar de novo depois.') : confirmar === 'trocar' ? 'A chave de agora para na hora, e a nova aparece uma vez só, para você mandar ao órgão.' : 'Some da lista com o registro. Não dá para desfazer.'}</span></p>
          <div className="linha">
            <button type="button" className={confirmar === 'trocar' ? 'primario' : 'suspender'} onClick={() => {
              if (confirmar === 'cortar') void fazer('cortar', () => cortar(c.id), sai ? 'Cortada. A chave não abre mais nada.' : 'Desligada.')
              else if (confirmar === 'trocar') void fazer('trocar', async () => setChaveNova((await trocarChave(c.id)).chave))
              else void fazer('apagar', async () => { await apagarConexao(c.id); sumiu() })
            }}>{confirmar === 'cortar' ? (sai ? 'Cortar agora' : 'Desligar') : confirmar === 'trocar' ? 'Trocar a chave' : 'Apagar'}</button>
            <button type="button" className="quieto" onClick={() => setConfirmar('')}>Voltar</button>
          </div>
        </div>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {aviso && <p className="ok-txt" role="status">{aviso}</p>}
      {chaveNova && <ChaveUmaVez chave={chaveNova} orgao={c.orgao} fechar={() => setChaveNova('')} />}
      <div className="cx-abas" role="tablist" aria-label="Partes da conexão">
        {abas.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{t}</button>)}
      </div>
      {aba === 'acesso' && (sai ? <AcessoSaida c={c} clientes={clientes} mudou={mudou} /> : <BuscaEntrada c={c} clientes={clientes} mudou={mudou} />)}
      {aba === 'recebido' && <Recebido c={c} clientes={clientes} />}
      {aba === 'registro' && <Registro c={c} clientes={clientes} />}
    </>
  )
}

function Caixa({ rot, children }: { rot: string; children: ReactNode }) {
  return <div className="cx-caixa"><p className="cx-rot">{rot}</p>{children}</div>
}

/** Entregamos: o quadro cliente × tipo. Cada toque grava na hora (o servidor confere tudo de novo). */
function AcessoSaida({ c, clientes, mudou }: { c: Conexao; clientes: Cliente[]; mudou: () => void }) {
  const [perm, setPerm] = useState<Permissoes>(() => JSON.parse(JSON.stringify(c.permissoes ?? {})))
  const [todos, setTodos] = useState(false)
  const [salvando, setSalvando] = useState('')
  const [erro, setErro] = useState('')
  const [renovarDias, setRenovarDias] = useState(90)
  const comAcesso = clientes.filter((x) => perm[x.id])
  const linhas = todos ? clientes.filter((x) => x.status !== 'suspenso' || perm[x.id]) : comAcesso
  const hoje = c.uso?.[diaDe()] ?? 0
  const lim = c.limite_dia ?? 0
  const salvar = async (p: Permissoes, chave: string, limite?: number) => {
    const antes = perm
    setErro(''); setPerm(p); setSalvando(chave)
    try { await mudarPermissoes(c.id, p, limite); mudou() } catch (x) { setPerm(antes); setErro(msg(x)) } finally { setSalvando('') }
  }
  const alternar = (cid: string, t: Tipo) => {
    const p: Permissoes = JSON.parse(JSON.stringify(perm))
    const l = { ...(p[cid] ?? {}) }
    if (l[t]) delete l[t]; else l[t] = true
    if (Object.keys(l).length) p[cid] = l; else delete p[cid]
    if (!Object.keys(p).length) return setErro('A chave precisa ver pelo menos uma coisa. Para parar tudo, use "Cortar agora".')
    void salvar(p, cid + t)
  }
  return (
    <div className="cx-corpo">
      <div className="cx-quadro-cab">
        <div><p className="cx-forte">O que o {c.orgao} pode ler, por cliente</p><p className="dica">Toque num quadrado para dar ou tirar. Vale na hora, sem chave nova.</p></div>
        <button type="button" className="quieto" aria-pressed={todos} onClick={() => setTodos(!todos)}>{todos ? 'Só os clientes com acesso' : `Mostrar todos os clientes (${clientes.length})`}</button>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="cx-tabela">
        <table className="cx-t">
          <thead><tr><th scope="col" style={{ width: '24%' }}>Cliente</th>{TIPOS.map((t) => <th key={t.id} scope="col">{t.t}</th>)}</tr></thead>
          <tbody>
            {linhas.map((cli) => (
              <tr key={cli.id}>
                <th scope="row">{cli.nome}</th>
                {TIPOS.map((t) => {
                  const on = Boolean(perm[cli.id]?.[t.id])
                  return (
                    <td key={t.id}>
                      <button type="button" className={'cx-cel' + (on ? ' on' : '') + (salvando === cli.id + t.id ? ' gira' : '')} aria-pressed={on} aria-label={`${t.t} de ${cli.nome}`} disabled={Boolean(salvando) || c.estado === 'cortada'} onClick={() => alternar(cli.id, t.id)}>
                        <Ic n="check" t={18} l={3} />
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
            {!linhas.length && <tr><td colSpan={TIPOS.length + 1} className="dica">Nenhum cliente com acesso. Toque em "Mostrar todos os clientes".</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="cx-tres">
        <Caixa rot="Pode"><p className="cx-grande">Só ler</p><p className="dica">Nunca muda nada no Nosso Time. Nomes de pessoas não saem.</p></Caixa>
        <Caixa rot="Vale até">
          <p className="cx-grande">{dataCurta(c.vale_ate)}</p>
          <div className="cx-linha-mini">
            <select aria-label="Renovar por" value={renovarDias} onChange={(e) => setRenovarDias(Number(e.target.value))}>{DIAS.map((d) => <option key={d.v} value={d.v}>{d.t}</option>)}</select>
            <button type="button" disabled={Boolean(salvando)} onClick={async () => { setSalvando('renovar'); setErro(''); try { await renovar(c.id, renovarDias); mudou() } catch (x) { setErro(msg(x)) } finally { setSalvando('') } }}>{salvando === 'renovar' ? 'Renovando…' : 'Renovar'}</button>
          </div>
        </Caixa>
        <Caixa rot="Hoje">
          <p className="cx-grande">{hoje.toLocaleString('pt-BR')} <span className="dica">de {lim.toLocaleString('pt-BR')}</span></p>
          <div className="cx-trilho" aria-hidden="true"><i style={{ width: `${lim ? Math.min(100, (hoje / lim) * 100) : 0}%` }} /></div>
          <select aria-label="Limite de leituras por dia" value={lim} disabled={Boolean(salvando)} onChange={(e) => void salvar(perm, 'limite', Number(e.target.value))}>{LIMITES.map((l) => <option key={l.v} value={l.v}>{l.t} por dia</option>)}</select>
        </Caixa>
      </div>
      <details className="cx-como">
        <summary>Como o {c.orgao} usa a chave</summary>
        <p className="dica">O sistema deles chama este endereço com a chave no cabeçalho <code>Authorization: Bearer</code>. Sem parâmetros, ele vê a lista do que pode ler.</p>
        <code className="cx-url">{URL_API}?cliente=ID&amp;dado=plano</code>
        <p className="dica">A chave desta conexão começa com <code>{c.prefixo}…</code>. Total de leituras: {(c.total ?? 0).toLocaleString('pt-BR')}. Último uso: {c.ultimo_acesso ? quandoCurto(c.ultimo_acesso) : 'ainda não usou'}.</p>
      </details>
    </div>
  )
}

/** As páginas do painel de cada cliente, ditas pelo servidor. */
function usePaginas(ligado = true) {
  const [paginas, setPaginas] = useState<Paginas | null>(null)
  const [erroPag, setErroPag] = useState('')
  const lerPaginas = () => { setErroPag(''); void carregarPaginas().then(setPaginas).catch((x) => setErroPag(msg(x))) }
  useEffect(() => { if (ligado && !paginas) lerPaginas() }, [ligado])
  return { paginas, erroPag, lerPaginas }
}
const hostDe = (u: string) => { try { return new URL(u.trim()).hostname } catch { return '' } }

/** Dono 27/12: "escolher mais clientes" e "quando escolher o cliente, perguntar pra qual página aquele dado vai alimentar". */
function ParaOnde({ clientes, paginas, erro, tentar, valor, mudar, traz, travado, situacao }: { clientes: Cliente[]; paginas: Paginas | null; erro: string; tentar: () => void; valor: Destinos; mudar: (d: Destinos) => void; traz: string; travado: boolean; situacao?: boolean }) {
  const [filtro, setFiltro] = useState('')
  const [abrir, setAbrir] = useState(!situacao)
  const norm = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const nome = (id: string) => clientes.find((x) => x.id === id)?.nome ?? valor[id]?.nome ?? id
  const lista = clientes.filter((c) => (c.status !== 'suspenso' || valor[c.id]) && (!filtro || norm(c.nome).includes(norm(filtro))))
  const tirar = (id: string) => { const d = { ...valor }; delete d[id]; mudar(d) }
  const alternar = (id: string) => (valor[id] ? tirar(id) : mudar({ ...valor, [id]: { pagina: '' } }))
  const escolhidos = Object.keys(valor)
  return (
    <div className="cx-onde">
      {abrir ? <div>
        <div className="cx-quadro-cab"><p className="cx-forte">Quais clientes recebem?</p>{clientes.length > 8 && <input type="search" className="cx-filtro" placeholder="Filtrar" aria-label="Filtrar clientes" value={filtro} onChange={(e) => setFiltro(e.target.value)} />}</div>
        <div className="cx-fila">{lista.map((c) => <button key={c.id} type="button" className={'cx-tog' + (valor[c.id] ? ' on' : '')} aria-pressed={Boolean(valor[c.id])} disabled={travado} onClick={() => alternar(c.id)}>{c.nome}</button>)}{!lista.length && <p className="dica">Nenhum cliente com esse nome.</p>}</div>
      </div> : <button type="button" disabled={travado} onClick={() => setAbrir(true)}><Ic n="plus" t={17} />Escolher mais clientes</button>}
      {erro && <p className="erro" role="alert">{erro} <button type="button" className="quieto" onClick={tentar}>Tentar de novo</button></p>}
      {escolhidos.length > 0 && !erro && <div className="cx-dest">
        <p className="cx-forte">Qual página este dado vai alimentar?</p>
        {!paginas ? <p className="dica">Carregando as páginas…</p> : escolhidos.map((id) => {
          const d = valor[id], por = paginasPorAssunto(paginas, id)
          return (
            <div key={id} className="cx-dest-l">
              <div className="cx-dest-n"><b>{nome(id)}</b>{situacao && d.resultado && <small className={'cx-tom-' + (d.ok ? 'ok' : 'erro')}>{d.resultado}</small>}</div>
              <div className="cx-dest-p">
                <select aria-label={`Página do painel de ${nome(id)}`} value={d.pagina} disabled={travado} onChange={(e) => mudar({ ...valor, [id]: { ...d, pagina: e.target.value } })}>
                  <option value="" disabled>Escolha a página</option>
                  <option value={NOVA}>Página nova, só deste dado</option>
                  {por.map(([assunto, l]) => <optgroup key={assunto} label={assunto}>{l.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</optgroup>)}
                </select>
                {d.pagina === NOVA && <input aria-label={`Nome da página nova de ${nome(id)}`} placeholder={traz ? `Nome da página (${traz})` : 'Nome da página'} maxLength={60} value={d.titulo ?? ''} disabled={travado} onChange={(e) => mudar({ ...valor, [id]: { ...d, titulo: e.target.value } })} />}
              </div>
              <button type="button" className="quieto cx-x" aria-label={`Tirar ${nome(id)}`} title="Tirar" disabled={travado} onClick={() => tirar(id)}><Ic n="x" t={18} l={2} /></button>
            </div>
          )
        })}
      </div>}
    </div>
  )
}

/** Dono 27/12: "quero saber como aquela informação vai ser coletada". */
function ComoColeta({ orgao, host, aCada, semChave, ultima, proxima, destinos, nome, paginas }: { orgao: string; host?: string; aCada: number; semChave: boolean; ultima?: number; proxima?: number; destinos: Destinos; nome: (id: string) => string; paginas: Paginas | null }) {
  const vai = Object.entries(destinos).filter(([, d]) => d.pagina), cada = A_CADA.find((x) => x.v === aCada)?.t
  return (
    <div className="cx-caixa cx-coleta">
      <p className="cx-rot">Como a informação é coletada</p>
      <ol>
        <li><b>De onde vem</b><span>{orgao || 'Sistema do órgão'}{host ? <>, no endereço <code>{host}</code></> : ''}. {semChave ? 'É um dado público, sem chave.' : 'O servidor entra com a chave que eles deram, e só lê.'}</span></li>
        <li><b>Quando</b><span>Sozinho, a cada {cada}.{ultima ? ` Última busca: ${quandoCurto(ultima)}.` : ''}{proxima ? ` Próxima: ${proxima <= Date.now() ? 'na próxima hora' : 'por volta de ' + new Date(proxima).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.` : ''}</span></li>
        <li><b>Para onde vai</b><span>{vai.length ? vai.map(([id, d], i) => <Fragment key={id}>{i > 0 && <br />}{nome(id)}: <b>{nomeDaPagina(d, paginas)}</b></Fragment>) : 'Escolha o cliente e a página.'}</span></li>
        <li><b>Como aparece</b><span>Num quadro só dele, com o nome do órgão e a data. Os números que a página já tem não mudam, e dados que identificam pessoas não aparecem.</span></li>
        <li><b>Se falhar</b><span>O último dado bom continua na tela, você recebe um aviso e o Nosso Time tenta de novo.</span></li>
      </ol>
    </div>
  )
}

/** Recebemos: de onde, para quais clientes e páginas, de quanto em quanto tempo, trocar a chave deles. */
function BuscaEntrada({ c, clientes, mudou }: { c: Conexao; clientes: Cliente[]; mudou: () => void }) {
  const [trocando, setTrocando] = useState(false)
  const [chave, setChave] = useState('')
  const [fazendo, setFazendo] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const { paginas, erroPag, lerPaginas } = usePaginas()
  const guardados = useMemo(() => destinosDe(c), [c])
  const [destinos, setDestinos] = useState<Destinos>(guardados)
  useEffect(() => setDestinos(guardados), [guardados])
  const nomeCli = (id: string) => clientes.find((x) => x.id === id)?.nome ?? guardados[id]?.nome ?? id
  const resumo = (d: Destinos) => JSON.stringify(Object.entries(d).map(([k, x]) => [k, x.pagina, x.pagina === NOVA ? x.titulo ?? '' : '']).sort())
  const alterou = resumo(destinos) !== resumo(guardados), tirados = Object.keys(guardados).filter((k) => !destinos[k])
  const semPagina = Object.values(guardados).some((d) => !d.pagina)
  const mudar = async (b: Parameters<typeof mudarEntrada>[1]) => {
    setErro(''); setOk(''); setFazendo(true)
    try { const r = await mudarEntrada(c.id, b); if (r.resultado) setOk(r.resultado); setChave(''); setTrocando(false); mudou() } catch (x) { setErro(msg(x)) } finally { setFazendo(false) }
  }
  return (
    <div className="cx-corpo">
      <div className="cx-tres">
        <Caixa rot="Traz"><p className="cx-grande">{c.traz || 'Dados'}</p><p className="dica">de {c.host}</p></Caixa>
        <Caixa rot="Vai para"><p className="cx-grande">{Object.keys(guardados).length} {Object.keys(guardados).length === 1 ? 'cliente' : 'clientes'}</p><p className="dica">{semPagina ? 'Falta escolher a página do painel.' : 'Cada um na página escolhida abaixo.'}</p></Caixa>
        <Caixa rot="Busca a cada">
          <select aria-label="Buscar a cada" value={c.a_cada_h ?? 6} disabled={fazendo} onChange={(e) => void mudar({ a_cada_h: Number(e.target.value) })}>{A_CADA.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select>
          <p className="dica">Última: {c.ultima_busca ? quandoCurto(c.ultima_busca) : 'ainda não buscou'}</p>
        </Caixa>
      </div>
      <div className={'cx-faixa cx-tom-' + (c.busca_ok === false ? 'erro' : c.busca_ok ? 'ok' : 'novo')}>
        <span><b className="cx-num">{(c.registros ?? 0).toLocaleString('pt-BR')}</b> registros na última busca</span>
        <span>{c.ultimo_resultado ?? 'Esperando a primeira busca'}</span>
      </div>
      <div className="cx-caixa">
        <p className="cx-rot">Para quais clientes e em qual página</p>
        <ParaOnde clientes={clientes} paginas={paginas} erro={erroPag} tentar={lerPaginas} valor={destinos} mudar={setDestinos} traz={c.traz ?? ''} travado={fazendo || c.estado === 'cortada'} situacao />
        {alterou && <div className="linha">
          <button type="button" className="primario" disabled={fazendo} aria-busy={fazendo} onClick={() => { const f = faltaDestino(destinos, nomeCli); if (f) setErro(f); else void mudar({ destinos }) }}>{fazendo ? 'Guardando…' : 'Guardar e buscar agora'}</button>
          <button type="button" className="quieto" disabled={fazendo} onClick={() => { setDestinos(guardados); setErro('') }}>Voltar como estava</button>
        </div>}
        {tirados.length > 0 && <p className="dica">Ao guardar, o dado sai do painel de {tirados.map(nomeCli).join(', ')}.</p>}
      </div>
      <ComoColeta orgao={c.orgao} host={c.host} aCada={c.a_cada_h ?? 6} semChave={c.cabecalho === SEM_CHAVE} ultima={c.ultima_busca} proxima={c.estado === 'cortada' ? undefined : c.proxima} destinos={guardados} nome={nomeCli} paginas={paginas} />
      {erro && <p className="erro" role="alert">{erro}</p>}
      {ok && <p className="ok-txt" role="status">{ok}</p>}
      {c.cabecalho !== SEM_CHAVE && <div className="cx-caixa">
        <p className="cx-rot">Chave deles</p>
        <p className="cx-forte"><Ic n="lock" t={16} /> Trancada no servidor. Nem esta tela volta a mostrar.</p>
        {trocando ? (
          <form className="cx-form-linha" onSubmit={(e) => { e.preventDefault(); if (chave.trim()) void mudar({ chave: chave.trim() }) }}>
            <input type="password" autoComplete="off" placeholder="Cole a chave nova que o órgão mandou" aria-label="Chave nova do órgão" value={chave} onChange={(e) => setChave(e.target.value)} />
            <button className="primario" disabled={fazendo || !chave.trim()}>{fazendo ? 'Testando…' : 'Testar e guardar'}</button>
            <button type="button" className="quieto" onClick={() => { setTrocando(false); setChave('') }}>Voltar</button>
          </form>
        ) : <button type="button" onClick={() => setTrocando(true)}><Ic n="key" t={17} />Trocar a chave deles</button>}
      </div>}
    </div>
  )
}

function Recebido({ c, clientes }: { c: Conexao; clientes: Cliente[] }) {
  const [r, setR] = useState<Awaited<ReturnType<typeof carregarRecebido>> | undefined>(undefined)
  const ids = Object.keys(destinosDe(c)), nomeCli = (id: string) => clientes.find((x) => x.id === id)?.nome ?? c.destinos?.[id]?.nome ?? id
  const [escolhido, setEscolhido] = useState(''), de = ids.includes(escolhido) ? escolhido : ids[0] ?? ''
  useEffect(() => { let vale = true; void carregarRecebido(c, clientes, de).then((x) => vale && setR(x)).catch(() => vale && setR(null)); return () => { vale = false } }, [c.id, c.ultima_busca, de])
  const qualCliente = ids.length > 1 && <label className="cx-de"><span className="cx-rot">Ver o que chegou para</span><select value={de} onChange={(e) => setEscolhido(e.target.value)}>{ids.map((id) => <option key={id} value={id}>{nomeCli(id)}</option>)}</select></label>
  const texto = useMemo(() => (r?.dados ? JSON.stringify(r.dados, null, 2).split('\n').slice(0, 60).join('\n') : ''), [r])
  if (r === undefined) return <p className="dica">Carregando…</p>
  if (!r) return <div className="cx-corpo">{qualCliente}<p className="dica">Nada chegou ainda. Os dados aparecem aqui depois da primeira busca que der certo.</p></div>
  return (
    <div className="cx-corpo">
      {qualCliente}
      <p className="cx-forte">{r.registros.toLocaleString('pt-BR')} registros, de {quandoCurto(r.em)}, guardados em {nomeCli(de)}</p>
      {r.grande_demais ? <p className="dica">A resposta passou de 2 MB e não foi guardada inteira. Peça ao órgão um endereço com menos dados por vez.</p>
        : <pre className="cx-pre" tabIndex={0} aria-label="Começo dos dados recebidos">{texto}</pre>}
    </div>
  )
}

function Registro({ c, clientes }: { c: Conexao; clientes: Cliente[] }) {
  const [l, setL] = useState<LinhaRegistro[] | null>(null)
  useEffect(() => { void carregarRegistro(c, clientes).then(setL).catch(() => setL([])) }, [c.id, c.ultimo_acesso, c.ultima_busca, c.estado])
  if (!l) return <p className="dica">Carregando…</p>
  if (!l.length) return <p className="dica cx-corpo">Nenhum acesso ainda.</p>
  return (
    <ol className="cx-reg">
      {l.map((x, i) => <li key={i}><time>{quandoCurto(x.em)}</time><span className={'cx-ponto cx-tom-' + x.tom} aria-hidden="true" /><span>{x.texto}</span></li>)}
    </ol>
  )
}

/** Dono 22/12: "Todos os órgãos". Leituras, buscas e trocas de chave de todos, do mais novo ao mais antigo, com o órgão em cada linha. */
function RegistroTodos({ lista, clientes, abrir }: { lista: Conexao[]; clientes: Cliente[]; abrir: (id: string) => void }) {
  const [l, setL] = useState<LinhaTodos[] | null>(null)
  const [periodo, setPeriodo] = useState<Periodo>('7')
  const chave = lista.map((c) => `${c.id}:${c.ultimo_acesso ?? 0}:${c.ultima_busca ?? 0}:${c.estado}`).join('|')
  useEffect(() => { setL(null); void carregarRegistroTodos(lista, clientes).then(setL).catch(() => setL([])) }, [chave])
  const vis = (l ?? []).filter((x) => noPeriodo(x.em, periodo))
  return (
    <>
      <div className="cx-fcab">
        <div className="cx-fcab-t">
          <span className="cx-chip cx-todos-chip">Todos os órgãos</span>
          <h1>Registro de todas as conexões</h1>
          <p className="dica">{lista.length} {lista.length === 1 ? 'órgão' : 'órgãos'} · do mais novo ao mais antigo</p>
        </div>
        <div className="cx-seg" role="group" aria-label="Período do registro">
          {PERIODOS.map((p) => <button key={p.v} type="button" className={periodo === p.v ? 'on' : ''} aria-pressed={periodo === p.v} onClick={() => setPeriodo(p.v)}>{p.t}</button>)}
        </div>
      </div>
      {!l ? <p className="dica">Carregando…</p> : !vis.length ? <p className="dica cx-corpo">Nenhum acesso {periodo === 'tudo' ? 'ainda' : 'nesse período'}.</p> : (
        <ol className="cx-reg cx-reg-todos">
          {vis.map((x, i) => (
            <li key={i}>
              <time>{quandoCurto(x.em)}</time><span className={'cx-ponto cx-tom-' + x.tom} aria-hidden="true" />
              <span><button type="button" className={'cx-reg-org cx-' + x.sentido} onClick={() => abrir(x.id)}>{x.orgao}</button> {x.texto}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

/** A chave aparece uma vez só. Fica só na memória desta tela e some ao fechar. */
function ChaveUmaVez({ chave, orgao, fechar }: { chave: string; orgao: string; fechar: () => void }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <div className="cx-chave" role="status">
      <p className="cx-rot">Chave do {orgao}</p>
      <code>{chave}</code>
      <p><b>Ela só aparece agora.</b> <span className="dica">Copie e mande ao órgão. O Nosso Time guarda só uma impressão dela, que não serve para entrar. Se perder, troque a chave.</span></p>
      <div className="linha">
        <button type="button" className="primario" onClick={async () => { await navigator.clipboard.writeText(chave).catch(() => undefined); setCopiado(true) }}><Ic n={copiado ? 'check' : 'copy'} t={17} />{copiado ? 'Copiada' : 'Copiar chave'}</button>
        <button type="button" className="quieto" onClick={fechar}>Já mandei</button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ nova conexão (3 passos) */
function NovaConexao({ inicio, clientes, fechar }: { inicio: 'sai' | 'entra' | 'escolher'; clientes: Cliente[]; fechar: (id?: string) => void }) {
  const [passo, setPasso] = useState(inicio === 'escolher' ? 1 : 2)
  const [sentido, setSentido] = useState<'sai' | 'entra'>(inicio === 'entra' ? 'entra' : 'sai')
  const [orgao, setOrgao] = useState('')
  const [sub, setSub] = useState('')
  const [clis, setClis] = useState<Record<string, true>>({})
  const [tipos, setTipos] = useState<Partial<Record<Tipo, true>>>({ plano: true, indicadores: true })
  const [dias, setDias] = useState(90)
  const [limite, setLimite] = useState(2000)
  const [traz, setTraz] = useState('')
  const [url, setUrl] = useState('')
  const [cab, setCab] = useState('Authorization')
  const [chaveDeles, setChaveDeles] = useState('')
  const [destinos, setDestinos] = useState<Destinos>({})
  const { paginas, erroPag, lerPaginas } = usePaginas(sentido === 'entra')
  const [aCada, setACada] = useState(6)
  const [filtro, setFiltro] = useState('')
  const [fazendo, setFazendo] = useState(false)
  const [erro, setErro] = useState('')
  const [feito, setFeito] = useState<{ id: string; chave?: string; ok?: boolean; resultado?: string } | null>(null)
  const [copiado, setCopiado] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(feito?.id) }
    window.addEventListener('keydown', f)
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = o; antes?.focus?.() }
  }, [feito?.id])
  useEffect(() => { caixa.current?.querySelector<HTMLElement>('input, button.cx-op, .primario')?.focus() }, [passo])
  const lista = clientes.filter((c) => !filtro || c.nome.toLowerCase().includes(filtro.toLowerCase()))
  // receber tem um passo a mais: para quais clientes e em qual página (dono 27/12)
  const total = sentido === 'sai' ? 3 : 4, ondeVai = sentido === 'entra' && passo === 3, fim = passo === total
  const nomeCli = (id: string) => clientes.find((x) => x.id === id)?.nome ?? id
  const titulo = passo === 1 ? 'Para que lado vai o dado?' : passo === 2 ? (sentido === 'sai' ? 'O que o órgão pode ver' : 'Onde o Nosso Time vai buscar') : ondeVai ? 'Para quem vai e em qual página' : sentido === 'sai' ? 'Chave pronta' : feito?.ok ? 'Conexão funcionando' : 'Conexão guardada'
  async function seguir() {
    setErro('')
    if (passo === 1) return setPasso(2)
    if (fim) return fechar(feito?.id)
    if (orgao.trim().length < 2) return setErro('Escreva o nome do órgão.')
    if (sentido === 'entra' && passo === 2) {
      if (!/^https:\/\//i.test(url.trim())) return setErro('O endereço tem que começar com https://')
      if (cab !== SEM_CHAVE && !chaveDeles.trim()) return setErro('Cole a chave que o órgão te deu, ou marque que não precisa de chave.')
      return setPasso(3)
    }
    if (ondeVai) { const f = faltaDestino(destinos, nomeCli); if (f) return setErro(f) }
    setFazendo(true)
    try {
      if (sentido === 'sai') {
        const ids = Object.keys(clis)
        if (!ids.length) throw new Error('Escolha pelo menos um cliente.')
        if (!Object.keys(tipos).length) throw new Error('Escolha pelo menos um tipo de dado.')
        const permissoes: Permissoes = Object.fromEntries(ids.map((id) => [id, { ...tipos }]))
        const r = await criarSaida({ orgao: orgao.trim(), sub: sub.trim(), permissoes, dias, limite })
        setFeito({ id: r.id, chave: r.chave })
      } else {
        const r = await guardarEntrada({ orgao: orgao.trim(), sub: sub.trim(), traz: traz.trim(), url: url.trim(), cabecalho: cab, chave: cab === SEM_CHAVE ? '' : chaveDeles.trim(), destinos, a_cada_h: aCada })
        setChaveDeles('')
        setFeito({ id: r.id, ok: r.ok, resultado: r.resultado })
      }
      setPasso(total)
    } catch (x) { setErro(msg(x)) } finally { setFazendo(false) }
  }
  return (
    <div className="cx-veu" onClick={() => !fazendo && fechar(feito?.id)}>
      <div ref={caixa} className="cx-folha" role="dialog" aria-modal="true" aria-label="Nova conexão" onClick={(e) => e.stopPropagation()}>
        <div className="cx-folha-cab">
          <div><p className="cx-rot">Nova conexão · passo {passo} de {total}</p><h2>{titulo}</h2></div>
          <button type="button" className="quieto cx-x" aria-label="Fechar" onClick={() => fechar(feito?.id)}><Ic n="x" t={20} l={2} /></button>
        </div>
        <div className="cx-passos" aria-hidden="true">{Array.from({ length: total }, (_, i) => i + 1).map((p) => <span key={p} className={p <= passo ? 'on' : ''} />)}</div>
        {passo === 1 && (
          <div className="cx-zero-op">
            <button type="button" className={'cx-op cx-sai' + (sentido === 'sai' ? ' sel' : '')} aria-pressed={sentido === 'sai'} onClick={() => setSentido('sai')}><span className="cx-chip">→ O Nosso Time entrega</span><b>Dar acesso a um órgão</b><span className="dica">O órgão recebe uma chave e lê só o que você escolher, pelo tempo que você marcar.</span></button>
            <button type="button" className={'cx-op cx-entra' + (sentido === 'entra' ? ' sel' : '')} aria-pressed={sentido === 'entra'} onClick={() => setSentido('entra')}><span className="cx-chip">← O Nosso Time recebe</span><b>Ler dados de outro sistema</b><span className="dica">Você guarda aqui a chave que o órgão te deu, e o Nosso Time busca os dados sozinho.</span></button>
          </div>
        )}
        {passo === 2 && (
          <form className="cx-form" onSubmit={(e) => { e.preventDefault(); void seguir() }}>
            <div className="cx-duas">
              <label><span className="cx-rot">{sentido === 'sai' ? 'Órgão que vai ler' : 'Órgão que te deu a chave'}</span><input value={orgao} onChange={(e) => setOrgao(e.target.value)} placeholder="Governo de Alagoas" maxLength={80} required /></label>
              <label><span className="cx-rot">Setor (opcional)</span><input value={sub} onChange={(e) => setSub(e.target.value)} placeholder="Gabinete Civil" maxLength={80} /></label>
            </div>
            {sentido === 'sai' ? <>
              <div>
                <div className="cx-quadro-cab"><p className="cx-rot">De quais clientes</p>{clientes.length > 8 && <input type="search" className="cx-filtro" placeholder="Filtrar" aria-label="Filtrar clientes" value={filtro} onChange={(e) => setFiltro(e.target.value)} />}</div>
                <div className="cx-fila">{lista.map((c) => <button key={c.id} type="button" className={'cx-tog' + (clis[c.id] ? ' on' : '')} aria-pressed={Boolean(clis[c.id])} onClick={() => setClis((x) => { const y = { ...x }; if (y[c.id]) delete y[c.id]; else y[c.id] = true; return y })}>{c.nome}</button>)}</div>
              </div>
              <div>
                <p className="cx-rot">O que ele pode ver</p>
                <div className="cx-fila">{TIPOS.map((t) => <button key={t.id} type="button" className={'cx-tog' + (tipos[t.id] ? ' on' : '')} aria-pressed={Boolean(tipos[t.id])} onClick={() => setTipos((x) => { const y = { ...x }; if (y[t.id]) delete y[t.id]; else y[t.id] = true; return y })}>{t.t}</button>)}</div>
              </div>
              <div className="cx-tres-c">
                <label><span className="cx-rot">Vale por</span><select value={dias} onChange={(e) => setDias(Number(e.target.value))}>{DIAS.map((d) => <option key={d.v} value={d.v}>{d.t}</option>)}</select></label>
                <label><span className="cx-rot">Limite por dia</span><select value={limite} onChange={(e) => setLimite(Number(e.target.value))}>{LIMITES.map((l) => <option key={l.v} value={l.v}>{l.t}</option>)}</select></label>
                <label><span className="cx-rot">Pode</span><select disabled value="ler"><option value="ler">Só ler</option></select></label>
              </div>
              <p className="dica">Nomes, e-mails e fotos de pessoas nunca saem por aqui. Depois dá para ajustar cliente por cliente.</p>
            </> : <>
              <label><span className="cx-rot">Endereço do sistema deles</span><input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://api.orgao.gov.br/dados" required /><small className="dica">Se cada cidade tem o seu endereço, escreva <code>{'{ibge}'}</code> ou <code>{'{uf}'}</code> no lugar do código. O Nosso Time troca pelo de cada cliente.</small></label>
              <div className="cx-duas">
                <label><span className="cx-rot">Como a chave vai</span><select value={cab} onChange={(e) => setCab(e.target.value)}>{CABECALHOS.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select></label>
                {cab !== SEM_CHAVE && <label><span className="cx-rot">Chave que eles te deram</span><input type="password" autoComplete="off" value={chaveDeles} onChange={(e) => setChaveDeles(e.target.value)} required /></label>}
              </div>
              <div className="cx-duas">
                <label><span className="cx-rot">O que traz</span><input value={traz} onChange={(e) => setTraz(e.target.value)} placeholder="Unidades e leitos" maxLength={80} /></label>
                <label><span className="cx-rot">Buscar a cada</span><select value={aCada} onChange={(e) => setACada(Number(e.target.value))}>{A_CADA.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select></label>
              </div>
              {cab !== SEM_CHAVE && <p className="dica">A chave fica trancada no servidor. Nem a tela do Time ADM volta a mostrar.</p>}
            </>}
            <button type="submit" hidden />
          </form>
        )}
        {ondeVai && (
          <div className="cx-form">
            <ParaOnde clientes={clientes} paginas={paginas} erro={erroPag} tentar={lerPaginas} valor={destinos} mudar={(d) => { setErro(''); setDestinos(d) }} traz={traz} travado={fazendo} />
            <ComoColeta orgao={orgao} host={hostDe(url)} aCada={aCada} semChave={cab === SEM_CHAVE} destinos={destinos} nome={nomeCli} paginas={paginas} />
          </div>
        )}
        {fim && feito && (sentido === 'sai' && feito.chave ? (
          <div className="cx-form">
            <div className="cx-chave"><p className="cx-rot">Chave do {orgao}</p><code>{feito.chave}</code>
              <button type="button" className="primario" onClick={async () => { await navigator.clipboard.writeText(feito.chave ?? '').catch(() => undefined); setCopiado(true) }}><Ic n={copiado ? 'check' : 'copy'} t={17} />{copiado ? 'Copiada' : 'Copiar chave'}</button></div>
            <p><b>Ela só aparece agora.</b> <span className="dica">Copie e mande ao órgão. O Nosso Time guarda só uma impressão dela, que não serve para entrar. Se perder, troque a chave.</span></p>
            <p className="dica">Endereço para o sistema deles: <code className="cx-url">{URL_API}</code></p>
          </div>
        ) : (
          <div className="cx-form">
            <div className={'cx-chave cx-tom-' + (feito.ok ? 'ok' : 'erro')}><p className="cx-rot">{feito.ok ? 'Conexão testada agora' : 'O teste não passou'}</p><p className="cx-grande">{feito.resultado}</p></div>
            <p className="dica">{feito.ok ? `O Nosso Time busca sozinho a cada ${A_CADA.find((x) => x.v === aCada)?.t}. Se o sistema deles recusar a chave, você recebe o aviso no WhatsApp.` : 'A conexão ficou guardada. Confira o endereço e a chave com o órgão e toque em "Buscar agora" na ficha.'}</p>
          </div>
        ))}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="cx-folha-pe">
          {!fim ? <button type="button" className="quieto" disabled={fazendo} onClick={() => { setErro(''); if (ondeVai) setPasso(2); else if (passo === 1 || inicio !== 'escolher') fechar(); else setPasso(1) }}>{!ondeVai && (passo === 1 || inicio !== 'escolher') ? 'Cancelar' : 'Voltar'}</button> : <span />}
          <button type="button" className="primario" disabled={fazendo} aria-busy={fazendo} onClick={() => void seguir()}>
            {fazendo ? <><span className="gira-p" aria-hidden="true" />{sentido === 'sai' ? 'Gerando…' : 'Testando…'}</> : fim ? 'Pronto' : passo === 1 || (passo === 2 && sentido === 'entra') ? 'Continuar' : sentido === 'sai' ? 'Gerar a chave' : 'Testar e guardar'}
          </button>
        </div>
      </div>
    </div>
  )
}
