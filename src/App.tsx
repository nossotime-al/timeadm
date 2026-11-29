import { useEffect, useState } from 'react'
import iconeNT from './icone-nt.svg'
import logoNT from './nossotime-logo.svg'
import { AvisoVersao, BotaoAtualizar, definirNumeros } from './Atualizar'
import { BotaoAparencia } from './Aparencia'
import type { User } from 'firebase/auth'
import {
  DONO, MODELOS, MODULOS, aoMudarSessao, apagarConvite, carregarClientes, carregarConvites, carregarUsuarios, criarConvite, NIVEIS_CONVITE,
  ehDono, enviarLogo, marcaDe, mesmaInstituicao, salvarLogoInstituicao, entrar, existeOrgao, mudarAtivo, numerosDoCliente, auditoriaNT, espacoUsado, tamanho, redefinirSenha, revogarConvite, sair, salvarCliente, situacaoConvite, slug, traduzirErro,
  type Cliente, type Convite, type ModeloId, type Status, type Usuario,
} from './lib'

/*
 * Time ADM · Modelo 2 "Executivo claro" (escolhido pelo dono em 29/11).
 * Abas: Clientes, Modelos, Convites, Auditoria. Mínima digitação: quase tudo é toque.
 */
type Aba = 'clientes' | 'modelos' | 'convites' | 'auditoria'
const STATUS: Record<Status, { t: string; c: string }> = {
  ativo: { t: 'Ativo', c: 'st-ok' }, implantando: { t: 'Implantando', c: 'st-imp' }, suspenso: { t: 'Suspenso', c: 'st-sus' },
}
const quando = (ms?: number) => (ms ? new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '')

function Logo({ c, grande }: { c: Pick<Cliente, 'logo_url' | 'nome'>; grande?: boolean }) {
  return c.logo_url
    ? <img className={'logo-cli' + (grande ? ' g' : '')} src={c.logo_url} alt={'Brasão ' + c.nome} />
    : <div className={'logo-cli vazio' + (grande ? ' g' : '')} aria-hidden="true">🏛️</div>
}

/* ------------------------------------------------------------------ entrada (só o dono) */
function Entrar({ usuario }: { usuario: User | null }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  if (usuario && !ehDono(usuario)) return (
    <main className="entrada"><div className="cartao">
      <img className="marca" src={iconeNT} alt="Nosso Time" />
      <h1>Sem acesso</h1><p className="dica">Esta conta não tem acesso.</p>
      <button onClick={() => void sair()}>Sair</button>
    </div></main>
  )
  return (
    <main className="entrada">
      <form className="cartao" onSubmit={async (e) => {
        e.preventDefault(); setErro(''); setOcupado(true)
        try { await entrar(email, senha) } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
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
  return (
    <section className="painel form">
      <div className="linha"><h2>Novo cliente</h2><button className="quieto" onClick={() => fechar()}>✕</button></div>
      <p className="rot">Modelo</p>
      <div className="chips">{MODELOS.map((x) => (
        <button key={x.id} disabled={!x.ativo} className={'chip' + (modelo === x.id ? ' on' : '')} onClick={() => setModelo(x.id)}>{x.nome}{!x.ativo && ' (futuro)'}</button>
      ))}</div>
      <p className="dica">{m.desc}</p>
      {modelo === 'prefeitura' && (
        <>
          <p className="rot">Prefeitura</p>
          <input value={prefeitura} onChange={(e) => setPrefeitura(e.target.value)} placeholder="Ex.: Prefeitura de Maceió" list="prefs" />
          <datalist id="prefs">{prefeituras.map((p) => <option key={p} value={p} />)}</datalist>
        </>
      )}
      <p className="rot">{modelo === 'prefeitura' ? 'Secretaria / órgão' : 'Nome do cliente'}</p>
      <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder={modelo === 'prefeitura' ? 'Ex.: Secretaria de Saúde de Maceió' : 'Ex.: SEMED Arapiraca'} />
      <p className="rot">Endereço interno</p>
      <input value={idFinal} onChange={(e) => { setMexeuId(true); setId(slug(e.target.value)) }} />
      <p className="dica">Vai no link do convite (?orgao={idFinal || '…'}). Não muda depois.</p>
      <p className="rot">Brasão / logo oficial</p>
      <label className="botao">🖼️ {logo ? logo.name : 'Escolher imagem'}<input hidden type="file" accept="image/*" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} /></label>
      {erro && <p className="erro">{erro}</p>}
      <button className="primario" disabled={ocupado} onClick={async () => {
        setErro('')
        if (nome.trim().length < 3) return setErro('Escreva o nome.')
        if (modelo === 'prefeitura' && prefeitura.trim().length < 3) return setErro('Escreva a prefeitura.')
        if (idFinal.length < 3) return setErro('Endereço interno muito curto.')
        setOcupado(true)
        try {
          if (await existeOrgao(idFinal)) throw new Error('Já existe um cliente com esse endereço interno. Mude o nome ou o endereço.')
          const c: Cliente = {
            id: idFinal, nome: nome.trim(), modelo, status: 'implantando', criado_em: Date.now(),
            modulos: Object.fromEntries(m.modulos.map((x) => [x, true])), prefeitura: modelo === 'prefeitura' ? prefeitura.trim() : undefined,
          }
          if (logo) c.logo_url = await enviarLogo(c.id, logo)
          await salvarCliente(c)
          fechar(c)
        } catch (x) { setErro(traduzirErro(x)); setOcupado(false) }
      }}>{ocupado ? 'Criando…' : 'Criar cliente'}</button>
    </section>
  )
}

/* ------------------------------------------------------------------ convite de ADM (master ou não; o link aparece uma vez) */
function GerarConvite({ c, aoGerar }: { c: Cliente; aoGerar?: () => void }) {
  const [link, setLink] = useState('')
  const [app, setApp] = useState<'op' | 'nt'>('op')
  const [nivelId, setNivelId] = useState('op-master')
  const nomeApp = app === 'op' ? 'Time Operação' : `Nosso Time ${marcaDe(c)}`
  const niveis = NIVEIS_CONVITE[app]
  const nivel = niveis.find((n) => n.id === nivelId) ?? niveis[0]
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  if (link) return (
    <div className="convite-pronto">
      <p><b>Link de {nivel.t} de {c.nome} no {nomeApp}</b> (uso único, vence em 72 h). Ele só aparece agora: copie e mande.</p>
      <code>{link}</code>
      <div className="linha">
        <button className="primario" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => undefined); setCopiado(true) }}>{copiado ? '✓ Copiado' : 'Copiar link'}</button>
        <a className="botao" href={`https://wa.me/?text=${encodeURIComponent(`Seu acesso (${nivel.t}) ao ${nomeApp} (uso único, vence em 72 h): ` + link)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <button onClick={() => { setLink(''); setNome(''); setCopiado(false) }}>Fechar</button>
      </div>
    </div>
  )
  return (
    <div className="convite-form">
      {c.modulos.nosso_time && (
        <div className="chips">
          <button className={'chip' + (app === 'op' ? ' on' : '')} onClick={() => { setApp('op'); setNivelId('op-master') }}>Time Operação</button>
          <button className={'chip' + (app === 'nt' ? ' on' : '')} onClick={() => { setApp('nt'); setNivelId('nt-master') }}>Nosso Time</button>
        </div>
      )}
      <p className="dica">Tipo de acesso</p>
      <div className="niveis-convite">
        {niveis.map((n) => (
          <button key={n.id} className={'nivel-convite' + (n.id === nivel.id ? ' on' : '')} onClick={() => setNivelId(n.id)}>
            <b>{n.t}</b><span>{n.desc}</span>
          </button>
        ))}
      </div>
      <div className="linha quebra">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome de quem vai receber (opcional)" />
        <button className="primario" onClick={async () => {
          try { setLink(await criarConvite(c, app, nivel, nome.trim())); aoGerar?.() } catch (x) { setErro(traduzirErro(x)) }
        }}>✉️ Gerar convite</button>
      </div>
      {erro && <p className="erro">{erro}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ cartão do cliente */
function CartaoCliente({ c, todos, aoMudar }: { c: Cliente; todos: Cliente[]; aoMudar: (c: Cliente) => void }) {
  const [modo, setModo] = useState<'' | 'logo' | 'modulos' | 'convite'>('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const m = MODELOS.find((x) => x.id === c.modelo)
  async function gravar(n: Cliente) {
    setErro(''); setOcupado(true)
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
              const f = e.target.files?.[0]; if (!f) return
              setOcupado(true); setErro('')
              try { const url = await enviarLogo(c.id, f); (await salvarLogoInstituicao(todos, c, url)).forEach(aoMudar) } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
            }} /></label>
            {c.logo_url && <button disabled={ocupado} onClick={() => { if (confirm('Apagar a logo da prefeitura? Em todas as secretarias dela volta a aparecer a marca Nosso Time.')) { setOcupado(true); void salvarLogoInstituicao(todos, c, '').then((l) => l.forEach(aoMudar)).catch((x) => setErro(traduzirErro(x))).finally(() => setOcupado(false)) } }}>Apagar logo</button>}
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
          {c.status !== 'suspenso' && <button className="suspender" disabled={ocupado} onClick={() => { if (confirm(`Suspender ${c.nome}? Ninguém desse cliente entra até você reativar. Os dados ficam guardados.`)) void gravar({ ...c, status: 'suspenso' }) }}>⏸️ Suspender cliente</button>}
        </div>
      )}
      {erro && <p className="erro">{erro}</p>}
    </article>
  )
}

/* ------------------------------------------------------------------ abas */
function Clientes({ clientes, setClientes, novo, setNovo }: { clientes: Cliente[]; setClientes: (f: (l: Cliente[]) => Cliente[]) => void; novo: ModeloId | null; setNovo: (m: ModeloId | null) => void }) {
  const prefeituras = [...new Set(clientes.map((c) => c.prefeitura).filter(Boolean) as string[])]
  const grupos = new Map<string, Cliente[]>()
  for (const c of clientes) { const k = c.prefeitura || ''; grupos.set(k, [...(grupos.get(k) ?? []), c]) }
  return (
    <>
      {novo ? <NovoCliente modeloInicial={novo} prefeituras={prefeituras} fechar={(c) => { setNovo(null); if (c) setClientes((l) => [...l, c].sort((a, b) => a.nome.localeCompare(b.nome))) }} />
        : <button className="primario largo" onClick={() => setNovo('secretaria')}>＋ Novo cliente</button>}
      <p className="secao">Clientes</p>
      {!clientes.length && <p className="painel dica">Nenhum cliente ainda.</p>}
      {[...grupos].map(([pref, cs]) => (
        <div key={pref} className="grupo">
          {pref && <p className="secao sub">{pref}</p>}
          {cs.map((c) => <CartaoCliente key={c.id} c={c} todos={clientes} aoMudar={(n) => setClientes((l) => l.map((x) => (x.id === n.id ? n : x)))} />)}
        </div>
      ))}
    </>
  )
}

function Modelos({ usar }: { usar: (m: ModeloId) => void }) {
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
  return (
    <>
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
              <span className="dica">{c.app === 'nt' ? 'Nosso Time · ' : 'Time Operação · '}{c.master ? 'ADM master' : c.adm ? 'ADM' : ''}{(c.master || c.adm) && c.app === 'nt' ? ' · ' : ''}{c.role === 'adm_operacao' ? (c.master ? '' : 'ADM') : c.role === 'secretario' ? 'Secretário(a)' : c.role === 'gabinete' ? 'Equipe de Gabinete' : c.role === 'assessoria' ? 'Assessoria' : c.role === 'setor' ? 'Setor' : c.role === 'inspetor' ? 'Inspetor(a)' : c.app === 'nt' ? 'Membro' : 'Operador(a) de chamados'}{c.nome_sugerido ? ` · ${c.nome_sugerido}` : ''} · criado {quando(c.criado_em)}</span>
              <span className={'status ' + (s === 'valendo' ? 'st-imp' : s === 'usado' ? 'st-ok' : 'st-sus')}>● {s === 'valendo' ? `Valendo até ${quando(c.expira_em)}` : s === 'usado' ? `Usado ${quando(c.usado_em)}` : s === 'vencido' ? 'Vencido' : 'Revogado'}</span>
            </div>
            <div className="linha">
              {s === 'valendo' && <button className="suspender" onClick={async () => { await revogarConvite(c.cli, c); await carregar() }}>Revogar</button>}
              {s !== 'valendo' && s !== 'usado' && <button className="quieto" onClick={async () => { await apagarConvite(c.cli, c); await carregar() }}>Apagar</button>}
            </div>
          </article>
        )
      })}
      <p className="dica">Para gerar um convite novo, abra o cliente na aba Clientes e toque em "Convidar ADM". Se um link foi perdido, revogue e gere outro.</p>
    </>
  )
}

function Auditoria({ clientes }: { clientes: Cliente[] }) {
  const [sel, setSel] = useState(clientes[0]?.id ?? '')
  const [nums, setNums] = useState<Awaited<ReturnType<typeof numerosDoCliente>> | null>(null)
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  async function carregar() {
    if (!sel) return
    setNums(null); setUsuarios(null); setErro('')
    try { const [n, u] = await Promise.all([numerosDoCliente(sel), carregarUsuarios(sel)]); setNums(n); setUsuarios(u) } catch (x) { setErro(traduzirErro(x)) }
  }
  const cli = clientes.find((x) => x.id === sel)
  const [nt, setNt] = useState<Awaited<ReturnType<typeof auditoriaNT>> | null>(null)
  const [esp, setEsp] = useState<Awaited<ReturnType<typeof espacoUsado>> | null>(null)
  const [contando, setContando] = useState(-1)
  useEffect(() => { void carregar(); setEsp(null); setNt(null); if (cli?.modulos.nosso_time) void auditoriaNT(cli).then(setNt).catch(() => undefined) }, [sel])
  return (
    <>
      <p className="secao">Auditoria</p>
      <div className="chips">{clientes.map((c) => <button key={c.id} className={'chip' + (sel === c.id ? ' on' : '')} onClick={() => setSel(c.id)}>{c.nome}</button>)}</div>
      {erro && <p className="erro">{erro}</p>}
      {aviso && <p className="ok-txt" onClick={() => setAviso('')}>{aviso}</p>}
      {nums && (
        <div className="kpis">
          <div><b>{nums.usuarios}</b><span>Usuários ativos</span></div>
          <div><b>{nums.inspecoes}</b><span>Vistorias</span></div>
          <div><b className="laranja">{nums.chamadosAbertos}</b><span>Chamados abertos</span></div>
          <div><b className="verde">{nums.chamadosResolvidos}</b><span>Resolvidos</span></div>
        </div>
      )}
      {usuarios && <p className="secao">🛠️ Time Operação · pessoas</p>}
      {usuarios?.map((u) => (
        <article key={u.uid} className="cartao-cli">
          <div className="cli-info">
            <b>{u.nome || '(sem nome)'}</b>
            <span className="dica">{u.email} · {u.role === 'adm_operacao' ? 'ADM' : u.role === 'inspetor' ? 'Inspetor(a)' : 'Operador(a) de chamados'} · desde {quando(u.criado_em)}</span>
            <span className={'status ' + (u.ativo ? 'st-ok' : 'st-sus')}>● {u.ativo ? 'Ativo' : 'Desativado'}</span>
          </div>
          <div className="linha">
            <button onClick={async () => { try { await redefinirSenha(u.email); setAviso(`Link de nova senha enviado para ${u.email}.`) } catch (x) { setErro(traduzirErro(x)) } }}>🔑 Redefinir senha</button>
            {u.email !== DONO && <button className={u.ativo ? 'suspender' : 'reativar'} onClick={async () => { await mudarAtivo(sel, u.uid, !u.ativo); await carregar() }}>{u.ativo ? 'Desativar' : 'Reativar'}</button>}
          </div>
        </article>
      ))}
      {cli && (
        <section className="painel">
          <p className="secao">📦 Espaço usado</p>
          {esp ? (
            <div className="kpis">
              <div><b>{tamanho(esp.bytes)}</b><span>Fotos e arquivos ({esp.arquivos}{esp.parcial ? '+' : ''})</span></div>
              <div><b>{tamanho(esp.banco)}</b><span>Banco de dados</span></div>
              <div><b>{tamanho(esp.bytes + esp.banco)}</b><span>Total</span></div>
            </div>
          ) : (
            <button disabled={contando >= 0} onClick={async () => { setContando(0); try { setEsp(await espacoUsado(cli, setContando)) } catch (x) { setErro(traduzirErro(x)) } finally { setContando(-1) } }}>
              {contando >= 0 ? `Contando… ${contando} arquivos` : 'Calcular espaço usado'}
            </button>
          )}
          <p className="dica">Áudios e fotos do chat privado não entram na conta: só as duas pessoas da conversa podem abrir.</p>
        </section>
      )}
      {cli?.modulos.nosso_time && (
        <section className="painel">
          <p className="secao">🤝 Nosso Time {marcaDe(cli)}</p>
          {!nt && <p className="dica">Carregando…</p>}
          {nt && (
            <>
              <div className="kpis">
                <div><b>{nt.ativos}</b><span>Pessoas ativas</span></div>
                <div><b className="laranja">{nt.abertos}</b><span>Comandos/Chamados abertos</span></div>
                <div><b className="laranja">{nt.atrasados}</b><span>Atrasados</span></div>
                <div><b className="verde">{nt.resolvidos}</b><span>Resolvidos</span></div>
              </div>
              {nt.membros.map((m) => (
                <article key={m.uid} className="cartao-cli">
                  <div className="cli-info">
                    <b>{m.nome || '(sem nome)'}</b>
                    <span className="dica">{m.email ? m.email + ' · ' : ''}{({ secretario: 'Secretário(a)', gabinete: 'Equipe de Gabinete', assessoria: 'Assessoria', setor: 'Setor' } as Record<string, string>)[m.tipo] ?? m.tipo}{m.adm ? ' · ADM' : ''}{m.criado_em ? ` · desde ${quando(m.criado_em)}` : ''}</span>
                    <span className={'status ' + (m.ativo ? 'st-ok' : 'st-sus')}>● {m.ativo ? 'Ativo' : 'Desativado'}</span>
                  </div>
                  {m.email && <div className="linha"><button onClick={async () => { try { await redefinirSenha(m.email!); setAviso(`Link de nova senha enviado para ${m.email}.`) } catch (x) { setErro(traduzirErro(x)) } }}>🔑 Redefinir senha</button></div>}
                </article>
              ))}
              {!nt.membros.length && <p className="dica">Ninguém entrou no Nosso Time deste cliente ainda.</p>}
            </>
          )}
        </section>
      )}
      <p className="dica">Senhas nunca aparecem aqui (LGPD). Use "Redefinir senha": a pessoa recebe o link no e-mail.</p>
    </>
  )
}

/* ------------------------------------------------------------------ app */
export default function App() {
  const [usuario, setUsuario] = useState<User | null | undefined>(undefined)
  const [clientes, setClientes] = useState<Cliente[] | null>(null)
  const [aba, setAba] = useState<Aba>('clientes')
  const [novo, setNovo] = useState<ModeloId | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => aoMudarSessao(setUsuario), [])
  useEffect(() => {
    if (ehDono(usuario ?? null)) void carregarClientes().then(setClientes).catch((x) => setErro(traduzirErro(x)))
  }, [usuario])

  if (usuario === undefined) return <main className="entrada"><p className="dica">Carregando…</p></main>
  if (!ehDono(usuario)) return <Entrar usuario={usuario} />

  const usuariosTotal = clientes?.length ?? 0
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
  const NAV: [Aba, string, string][] = [['clientes', '🏢', 'Clientes'], ['modelos', '🧩', 'Modelos'], ['convites', '✉️', 'Convites'], ['auditoria', '🔎', 'Auditoria']]
  return (
    <div className="app">
      <header>
        <img className="marca" src={iconeNT} alt="Nosso Time" />
        <div className="titulo"><b>ADM</b><small>Painel mestre do ecossistema</small></div>
        <BotaoAparencia />
        <BotaoAtualizar className="quieto" />
        <button className="quieto sair" onClick={() => void sair()}>Sair</button>
        <AvisoVersao />
      </header>
      <nav className="lateral">{NAV.map(([a, i, t]) => <button key={a} className={aba === a ? 'on' : ''} onClick={() => setAba(a)}><i>{i}</i>{t}</button>)}</nav>
      <main className="conteudo">
        {erro && <p className="erro">{erro}</p>}
        {clientes === null ? <p className="dica">Carregando clientes…</p> : (
          <>
            {aba === 'clientes' && (
              <div className="kpis tres">
                <div><b>{usuariosTotal}</b><span>Clientes</span></div>
                <div><b>{clientes.filter((c) => c.status === 'ativo').length}</b><span>Ativos</span></div>
                <div><b className="laranja">{implantando}</b><span>Implantando</span></div>
              </div>
            )}
            {aba === 'clientes' && <Clientes clientes={clientes} setClientes={(f) => setClientes((l) => f(l ?? []))} novo={novo} setNovo={setNovo} />}
            {aba === 'modelos' && <Modelos usar={(m) => { setNovo(m); setAba('clientes') }} />}
            {aba === 'convites' && <Convites clientes={clientes} />}
            {aba === 'auditoria' && <Auditoria clientes={clientes} />}
          </>
        )}
      </main>
      <nav className="inferior">{NAV.map(([a, i, t]) => <button key={a} className={aba === a ? 'on' : ''} onClick={() => setAba(a)}><i>{i}</i>{t}</button>)}</nav>
    </div>
  )
}
