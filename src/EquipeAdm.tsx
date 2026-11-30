import { useEffect, useState } from 'react'
import logoNT from './nossotime-logo.svg'
import { sair, traduzirErro } from './lib'
import { formatoPin } from './pin'
import {
  aceitarConviteAdm, apagarConviteAdm, carregarEquipeAdm, criarConviteAdm, limparLink, mudarAtivoAdm, revogarConviteAdm, situacaoConviteAdm, tirarDaEquipe,
  type ConviteAdm, type MembroAdm,
} from './equipeAdm'

const quando = (ms?: number) => (ms ? new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '')
const SIT: Record<string, string> = { valendo: 'Valendo', usado: 'Usado', revogado: 'Cancelado', vencido: 'Vencido' }

function erroConvite(x: unknown) {
  const t = String((x as { code?: string })?.code ?? '') + String((x as Error)?.message ?? '')
  if (/permission.denied/i.test(t)) return 'Este convite já foi usado, foi cancelado ou venceu. Peça um novo ao dono.'
  if (/email-already-in-use/i.test(t)) return 'Este e-mail já tem conta. Toque em "Já tenho conta" e use a senha dela.'
  if (/weak-password/i.test(t)) return 'A senha precisa ter pelo menos 8 caracteres.'
  return traduzirErro(x)
}

/* Tela de quem abriu o link de convite do Time ADM (timeadm.site/?adm=...). */
export function EntrarConviteAdm({ token, logado, pronto }: { token: string; logado: boolean; pronto: () => void }) {
  const [novaConta, setNovaConta] = useState(true)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  return (
    <main className="entrada">
      <form className="cartao" onSubmit={async (e) => {
        e.preventDefault(); setErro('')
        if (novaConta && senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.')
        setOcupado(true)
        try { if (logado) await sair(); await aceitarConviteAdm(token, { nome, email, senha, novaConta }); pronto() } catch (x) { setErro(erroConvite(x)) } finally { setOcupado(false) }
      }}>
        <img className="logo-nt" src={logoNT} alt="Nosso Time" />
        <h1>Convite para o Time ADM</h1>
        <p className="dica">O dono convidou você para a equipe do Time ADM. Link de uso único.</p>
        <div className="chips">
          <button type="button" className={'chip' + (novaConta ? ' on' : '')} onClick={() => setNovaConta(true)}>Criar conta</button>
          <button type="button" className={'chip' + (!novaConta ? ' on' : '')} onClick={() => setNovaConta(false)}>Já tenho conta</button>
        </div>
        {novaConta && <label>Seu nome<input autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required /></label>}
        <label>E-mail<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>{novaConta ? 'Crie uma senha (mínimo 8)' : 'Senha'}<input type="password" autoComplete={novaConta ? 'new-password' : 'current-password'} value={senha} onChange={(e) => setSenha(e.target.value)} required /></label>
        {erro && <p className="erro">{erro}</p>}
        <button className="primario" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar na equipe'}</button>
        <button type="button" className="link" onClick={() => { limparLink(); location.reload() }}>Não é para mim</button>
      </form>
    </main>
  )
}

/* Só o dono vê: quem está na equipe do Time ADM, gerar convite, cancelar, desativar e tirar.
 * Desativar e tirar pedem a senha de 6 dígitos, como as outras ações graves do Time ADM. */
export function EquipeAdm({ confirmarPin }: { confirmarPin: (pin: string) => Promise<void> }) {
  const [pedindo, setPedindo] = useState<{ m: MembroAdm; tirar: boolean } | null>(null)
  const [pin, setPin] = useState('')
  const [dados, setDados] = useState<{ membros: MembroAdm[]; convites: ConviteAdm[] } | null>(null)
  const [nome, setNome] = useState('')
  const [link, setLink] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const carregar = () => carregarEquipeAdm().then(setDados).catch((x) => setErro(traduzirErro(x)))
  useEffect(() => { void carregar() }, [])
  const agir = async (f: () => Promise<unknown>) => { setErro(''); try { await f(); await carregar() } catch (x) { setErro(traduzirErro(x)) } }
  const valendo = (dados?.convites ?? []).filter((c) => situacaoConviteAdm(c) === 'valendo')
  return (
    <section className="painel equipe-adm">
      <p className="secao">Equipe do Time ADM</p>
      <p className="dica">Quem entra pelo convite vê e cuida de todos os clientes, como você. Só você convida, desativa ou tira alguém da equipe.</p>
      {link ? (
        <div className="convite-pronto">
          <p className="dica">Link pronto. Uso único, vence em 72 horas.</p>
          <code>{link}</code>
          <div className="linha">
            <button className="primario" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => undefined); setCopiado(true) }}>{copiado ? 'Copiado' : 'Copiar link'}</button>
            <a className="botao" href={`https://wa.me/?text=${encodeURIComponent('Seu convite para a equipe do Time ADM (uso único, vence em 72 h): ' + link)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <button className="quieto" onClick={() => { setLink(''); setNome(''); setCopiado(false) }}>Novo convite</button>
          </div>
        </div>
      ) : (
        <div className="linha quebra">
          <label className="cresce">Nome de quem vai entrar (opcional)<input value={nome} onChange={(e) => setNome(e.target.value)} /></label>
          <button className="primario" disabled={ocupado} onClick={async () => {
            setErro(''); setOcupado(true)
            try { setLink(await criarConviteAdm(nome)); await carregar() } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
          }}>{ocupado ? 'Gerando…' : 'Gerar convite para o Time ADM'}</button>
        </div>
      )}
      {erro && <p className="erro">{erro}</p>}
      {dados === null ? <p className="dica">Carregando…</p> : (
        <>
          <p className="dica"><b>Na equipe</b></p>
          {!dados.membros.length && <p className="dica">Só você por enquanto.</p>}
          {dados.membros.map((m) => (
            <div key={m.uid} className="linha-equipe">
              <div><b>{m.nome}</b><small>{m.email}{m.ativo ? '' : ' · desativado'} · desde {quando(m.desde)}</small></div>
              <div className="linha">
                <button className="quieto" onClick={() => (m.ativo ? (setPin(''), setPedindo({ m, tirar: false })) : void agir(() => mudarAtivoAdm(m.uid, true)))}>{m.ativo ? 'Desativar' : 'Reativar'}</button>
                <button className="quieto" onClick={() => { setPin(''); setPedindo({ m, tirar: true }) }}>Tirar</button>
              </div>
              {pedindo?.m.uid === m.uid && (
                <form className="confirma-senha" onSubmit={async (e) => {
                  e.preventDefault()
                  if (!formatoPin(pin)) return setErro('Digite os 6 números da sua senha.')
                  const { tirar } = pedindo
                  await agir(async () => { await confirmarPin(pin); await (tirar ? tirarDaEquipe(m.uid) : mudarAtivoAdm(m.uid, false)); setPedindo(null) })
                }}>
                  <p className="dica">{pedindo.tirar ? <>Tirar <b>{m.nome}</b> da equipe? Perde o acesso na hora e só volta com convite novo.</> : <>Desativar <b>{m.nome}</b>? Perde o acesso na hora; você pode reativar depois.</>}</p>
                  <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Senha de 6 dígitos" aria-label="Senha de 6 dígitos" />
                  <div className="linha"><button className="suspender">{pedindo.tirar ? 'Tirar da equipe' : 'Desativar'}</button><button type="button" className="quieto" onClick={() => setPedindo(null)}>Cancelar</button></div>
                </form>
              )}
            </div>
          ))}
          {dados.convites.length > 0 && <p className="dica"><b>Convites</b> ({valendo.length} valendo)</p>}
          {dados.convites.slice(0, 20).map((c) => {
            const s = situacaoConviteAdm(c)
            return (
              <div key={c.hash} className="linha-equipe">
                <div><b>{c.nome_sugerido || 'Sem nome'}</b><small>{SIT[s]} · criado {quando(c.criado_em)}{s === 'valendo' ? ' · vence ' + quando(c.expira_em) : ''}</small></div>
                <div className="linha">
                  {s === 'valendo' && <button className="quieto" onClick={() => void agir(() => revogarConviteAdm(c.hash))}>Cancelar</button>}
                  {s !== 'valendo' && <button className="quieto" onClick={() => void agir(() => apagarConviteAdm(c.hash))}>Apagar</button>}
                </div>
              </div>
            )
          })}
        </>
      )}
    </section>
  )
}
