import { useEffect, useState } from 'react'
import { cancelou, pedirSenha } from './PedirSenha'
import { get, ref, remove, set } from 'firebase/database'
import { db, instituicaoDe, limpo, traduzirErro, chefeDe, type Cliente } from './lib'

/*
 * Telas padrão (pedido do dono, 30/11/2026): o dono edita e cria aqui, no Time ADM, a tela que cada perfil
 * vê ao entrar no Nosso Time e quando toca em "Configurar ação padrão".
 * Grava em instituicoes/{inst}/config/painel_padrao/{perfil}, no mesmo formato de paineis/{uid}
 * (src/lib/meuPainel.ts do Nosso Time): ordem por coluna, bloco maximizado, blocos tirados e quadros adicionados.
 */
type Perfil = 'prefeito' | 'vice_prefeito' | 'gabinete_prefeito' | 'secretario' | 'gabinete_secretario' | 'servidor'
type TipoFx = 'secretaria' | 'chamados' | 'inspecoes'
type Fixado = { id: string; tipo: TipoFx; org: string; titulo: string; sub?: string; em: number }
type Config = { ordem?: Record<string, string[]>; max?: string; ocultos?: string[]; fixados?: Record<string, Fixado> }
const COLS: [string, string][] = [['resumo', 'Coluna 1 · Resumo'], ['meio', 'Coluna 2 · Meio'], ['lado', 'Coluna 3 · Lado']]
const BLOCOS: Record<string, [string, string]> = {
  topo: ['resumo', 'Topo do painel (números do dia)'], radar: ['resumo', 'Radar de atrasados'], pedidos: ['resumo', 'Pedidos de outras secretarias'],
  convocacoes: ['resumo', 'Convocações de reunião'], lista: ['meio', 'Meus comandos e monitoramentos'], equipe: ['meio', 'Chamados da equipe'],
  lado: ['lado', 'Agenda, online e obras'], operacao: ['lado', 'Chamados das unidades (Time em Campo)'], inspecao: ['lado', 'Inspeções das unidades'], blocos: ['lado', 'Meus blocos (câmeras e links)'],
}
const TIPOS: [TipoFx, string][] = [['secretaria', 'Resumo'], ['chamados', 'Chamados'], ['inspecoes', 'Inspeções']]

export function TelasPadrao({ c, todos, confirmarPin }: { c: Cliente; todos: Cliente[]; confirmarPin: (pin: string) => Promise<void> }) {
  const inst = instituicaoDe(c)
  const ch = chefeDe(c)
  const perfis: [Perfil, string][] = c.gabinete
    ? [['prefeito', `${ch}(a)`], ['vice_prefeito', `Vice-${ch.toLowerCase()}(a)`], ['gabinete_prefeito', `Gabinete do ${ch}`]]
    : [['secretario', 'Secretário(a)'], ['gabinete_secretario', 'Gabinete do Secretário'], ['servidor', 'Servidor(a)']]
  const [perfil, setPerfil] = useState<Perfil>(perfis[0][0])
  const [cfg, setCfg] = useState<Config | null>(null)
  const [mudou, setMudou] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [pin, setPin] = useState<{ acao: () => Promise<void>; t: string } | null>(null)
  const [senha, setSenha] = useState('')
  const [pessoa, setPessoa] = useState('')
  const [pessoas, setPessoas] = useState<{ uid: string; nome: string }[]>([])
  useEffect(() => { void get(ref(db, `instituicoes/${inst}/orgaos/${c.id}/membros`)).then((s) => setPessoas(Object.entries((s.val() ?? {}) as Record<string, { nome?: string; ativo?: boolean }>).filter(([, x]) => x?.ativo !== false).map(([uid, x]) => ({ uid, nome: x?.nome ?? uid })))).catch(() => setPessoas([])) }, [inst, c.id])
  const caminho = pessoa ? `paineis/${pessoa}` : `instituicoes/${inst}/config/painel_padrao/${perfil}`
  // Gabinete: todas as secretarias da instituição; secretaria: só ela
  const secs = c.gabinete ? todos.filter((x) => instituicaoDe(x) === inst && !x.gabinete && x.modulos.nosso_time) : [c]
  useEffect(() => { setCfg(null); setMudou(false); setOk(''); void get(ref(db, caminho)).then((s) => setCfg((s.val() as Config) ?? {})).catch((x) => setErro(traduzirErro(x))) }, [caminho])
  if (!cfg) return <div className="sub"><p className="dica">Carregando…</p></div>
  const ocultos = new Set(cfg.ocultos ?? [])
  const fixados = Object.values(cfg.fixados ?? {})
  const col = (k: string) => {
    const nativos = Object.entries(BLOCOS).filter(([, [cc]]) => cc === k).map(([id]) => id)
    const extra = k === 'lado' ? fixados.map((f) => f.id) : []
    const todosIds = [...nativos, ...extra]
    const salvo = (cfg.ordem?.[k] ?? []).filter((x) => todosIds.includes(x))
    return [...salvo, ...todosIds.filter((x) => !salvo.includes(x))]
  }
  const nome = (id: string) => BLOCOS[id]?.[1] ?? cfg.fixados?.[id]?.titulo ?? id
  const mexer = (n: Config) => { setCfg(n); setMudou(true); setOk('') }
  const mover = (k: string, id: string, d: -1 | 1) => {
    const l = col(k); const i = l.indexOf(id); const j = i + d
    if (j < 0 || j >= l.length) return
    ;[l[i], l[j]] = [l[j], l[i]]
    mexer({ ...cfg, ordem: { ...cfg.ordem, [k]: l } })
  }
  const alternar = (id: string) => {
    if (ocultos.has(id)) return mexer({ ...cfg, ocultos: [...ocultos].filter((x) => x !== id) })
    setPin({ t: `Tirar "${nome(id)}" da tela padrão`, acao: async () => mexer({ ...cfg, ocultos: [...ocultos, id], max: cfg.max === id ? undefined : cfg.max }) })
  }
  const adicionar = (org: Cliente, tipo: TipoFx) => {
    const id = 'fx' + Date.now().toString(36)
    const t = TIPOS.find((x) => x[0] === tipo)![1]
    mexer({ ...cfg, fixados: { ...cfg.fixados, [id]: { id, tipo, org: org.id, titulo: `${t} · ${org.nome}`, sub: secs.length > 1 ? org.nome : '', em: Date.now() } }, ordem: { ...cfg.ordem, lado: [id, ...col('lado')] } })
  }
  const tirarFixado = (id: string) => setPin({ t: `Tirar "${nome(id)}" da tela padrão`, acao: async () => {
    const fx = { ...cfg.fixados }; delete fx[id]
    mexer({ ...cfg, fixados: fx, ordem: Object.fromEntries(Object.entries(cfg.ordem ?? {}).map(([k, v]) => [k, v.filter((x) => x !== id)])), max: cfg.max === id ? undefined : cfg.max })
  } })
  const salvar = async () => {
    setErro('')
    try { await pedirSenha(`Salvar a tela padrão em ${c.nome}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    try { await set(ref(db, caminho), limpo(cfg)); setMudou(false); setOk('Tela padrão salva. Quem ainda não mexeu no painel já vê assim; os outros veem ao tocar em "Configurar ação padrão".') } catch (x) { setErro(traduzirErro(x)) }
  }
  return (
    <div className="sub telas-padrao">
      <p className="dica">Monte a tela que cada perfil vê ao entrar no Nosso Time. Ela vale para {secs.length > 1 ? `o ${c.nome}` : c.nome} e é a tela do botão "Configurar ação padrão".</p>
      <div className="chips"><select value={pessoa} onChange={(e) => { if (!mudou || confirm('Sair sem salvar as mudanças?')) { setPessoa(e.target.value); setMudou(false) } }} aria-label="Editar o painel de uma pessoa"><option value="">Tela padrão do perfil</option>{pessoas.map((x) => <option key={x.uid} value={x.uid}>Painel de {x.nome}</option>)}</select></div>
      <div className="chips">{perfis.map(([p, t]) => <button key={p} className={'chip' + (perfil === p ? ' on' : '')} onClick={() => { if (!mudou || confirm('Sair sem salvar as mudanças?')) setPerfil(p) }}>{t}</button>)}</div>
      {COLS.map(([k, t]) => (
        <div key={k}>
          <p className="rot">{t}</p>
          {col(k).map((id, i, l) => (
            <div key={id} className={'tp-linha' + (ocultos.has(id) ? ' fora' : '')}>
              <span>{nome(id)}{cfg.max === id && <b className="tp-max"> · começa maximizado</b>}</span>
              <button className="mini quieto" disabled={i === 0} onClick={() => mover(k, id, -1)} aria-label="Subir">↑</button>
              <button className="mini quieto" disabled={i === l.length - 1} onClick={() => mover(k, id, 1)} aria-label="Descer">↓</button>
              <button className="mini quieto" onClick={() => mexer({ ...cfg, max: cfg.max === id ? undefined : id })}>{cfg.max === id ? 'Tamanho normal' : 'Maximizar'}</button>
              {BLOCOS[id] ? <button className="mini" onClick={() => alternar(id)}>{ocultos.has(id) ? 'Mostrar' : 'Tirar'}</button> : <button className="mini" onClick={() => tirarFixado(id)}>Tirar</button>}
            </div>
          ))}
        </div>
      ))}
      <p className="rot">Adicionar à tela padrão</p>
      {secs.map((s) => (
        <div key={s.id} className="tp-linha">
          <span>{s.nome}</span>
          {TIPOS.map(([tp, t]) => <button key={tp} className="mini" onClick={() => adicionar(s, tp)}>＋ {t}</button>)}
        </div>
      ))}
      {pin && (
        <form className="confirma-senha" onSubmit={async (e) => {
          e.preventDefault(); setErro('')
          try { await confirmarPin(senha); await pin.acao(); setPin(null); setSenha('') } catch (x) { setErro(x instanceof Error ? x.message : traduzirErro(x)) }
        }}>
          <p><b>{pin.t}</b>. Digite sua senha de 6 dígitos.</p>
          <input inputMode="numeric" maxLength={6} value={senha} onChange={(e) => setSenha(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-label="Senha de 6 dígitos" autoFocus />
          <div className="linha"><button className="primario" disabled={senha.length !== 6}>Confirmar</button><button type="button" onClick={() => { setPin(null); setSenha('') }}>Cancelar</button></div>
        </form>
      )}
      {erro && <p className="erro">{erro}</p>}
      {ok && <p className="ok-txt">{ok}</p>}
      <div className="linha">
        <button className="primario" disabled={!mudou} onClick={() => void salvar()}>Salvar tela padrão</button>
        <button onClick={() => setPin({ t: 'Apagar a tela padrão deste perfil', acao: async () => { await remove(ref(db, caminho)); setCfg({}); setMudou(false); setOk('Tela padrão apagada: volta a de fábrica.') } })}>Voltar à de fábrica</button>
      </div>
      <p className="dica">O(A) {ch.toLowerCase()}(a) {c.gabinete ? 'e o gabinete também podem' : 'e o(a) secretário(a) também podem'} arrastar, maximizar, adicionar e tirar quadros no próprio painel; isso não muda a tela padrão.</p>
    </div>
  )
}
