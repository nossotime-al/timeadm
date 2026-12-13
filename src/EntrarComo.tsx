/*
 * Painel "Entrar como" de cada pessoa (pedido do dono, 13/12). Fica no menu ⋯ da pessoa, só para o dono.
 * Escolhe o app (quando a pessoa está nos dois), pede a senha de 6 dígitos do dono e abre o app numa aba nova
 * já como a pessoa. Ver entrarComo.ts.
 */
import { useState, type FormEvent } from 'react'
import { CaixasPin } from './PedirSenha'
import { Ic } from './icones'
import { traduzirErro, type Cliente, type MembroNT, type Usuario } from './lib'
import { entrarComo, type AppDestino } from './entrarComo'
import './entrarComo.css'

type Alvo = { uid: string; nome: string; email?: string; op?: Usuario; nt?: MembroNT }
const primeiroNome = (n: string) => n.trim().split(/\s+/)[0] || n

export function EntrarComo({ cli, p, cargoNt, cargoOp, fechar }: { cli: Cliente; p: Alvo; cargoNt: (t: string) => string; cargoOp: (r: string) => string; fechar: () => void }) {
  const apps: { id: AppDestino; nome: string; cargo: string; ativo: boolean }[] = [
    ...(p.nt ? [{ id: 'nt' as const, nome: 'Nosso Time', cargo: cargoNt(p.nt.tipo) + (p.nt.adm ? ' · ADM' : ''), ativo: p.nt.ativo === true }] : []),
    ...(p.op ? [{ id: 'op' as const, nome: 'Time em Campo', cargo: cargoOp(p.op.role), ativo: p.op.ativo === true }] : []),
  ]
  const [app, setApp] = useState<AppDestino | ''>(apps[0]?.id ?? '')
  const [pin, setPin] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [abriu, setAbriu] = useState('')
  const escolhido = apps.find((a) => a.id === app)
  const nome = primeiroNome(p.nome)

  async function entrar(e: FormEvent) {
    e.preventDefault()
    if (!escolhido || pin.length !== 6 || ocupado) return
    setOcupado(true); setErro(''); setAbriu('')
    try {
      await entrarComo(escolhido.id, cli, p.uid, pin)
      setAbriu(`${escolhido.nome} aberto numa aba nova como ${nome}.`)
      setPin('')
    } catch (x) { setErro(traduzirErro(x)); setPin('') } finally { setOcupado(false) }
  }

  if (!apps.length) return (
    <div className="ec">
      <p className="dica">{p.nome} ainda não tem acesso ao Nosso Time nem ao Time em Campo de {cli.nome}. Dê um acesso em Editar e volte aqui.</p>
    </div>
  )

  return (
    <form className="ec" onSubmit={(e) => void entrar(e)} aria-labelledby={'ec-t-' + p.uid}>
      <div className="ec-cab">
        <span className="ec-ic" aria-hidden="true"><Ic n="eye" t={20} /></span>
        <span><b id={'ec-t-' + p.uid}>Entrar como {p.nome}</b><small>{cli.nome}</small></span>
      </div>
      {apps.length > 1 && (
        <div className="ec-apps" role="radiogroup" aria-label="Em qual app">
          {apps.map((a) => (
            <label key={a.id} className={'ec-app' + (app === a.id ? ' on' : '')}>
              <input type="radio" name={'ec-app-' + p.uid} value={a.id} checked={app === a.id} onChange={() => setApp(a.id)} disabled={ocupado} />
              <span className="ec-app-n">{a.nome}</span>
              <span className="ec-app-c">{a.cargo}</span>
            </label>
          ))}
        </div>
      )}
      {apps.length === 1 && escolhido && <p className="ec-um"><b>{escolhido.nome}</b> · {escolhido.cargo}</p>}
      <p className="dica">Abre numa aba nova, como se fosse {nome}: você vê e faz tudo o que {nome} pode. O seu login aqui não muda. Fica no registro e fecha sozinha em 1 hora.</p>
      {escolhido && !escolhido.ativo && <p className="ec-aviso" role="note">{nome} está desativado(a) no {escolhido.nome}. O app vai abrir como abre para {nome}: sem acesso.</p>}
      <div className="ec-pin">
        <span className="rot">Sua senha de 6 dígitos</span>
        <CaixasPin valor={pin} onChange={setPin} disabled={ocupado} autoFocus />
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {abriu && <p className="ok-txt" role="status">{abriu}</p>}
      <div className="linha ec-bts">
        <button type="submit" className="primario ec-ir" disabled={!escolhido || pin.length !== 6 || ocupado} aria-busy={ocupado}>
          {ocupado ? 'Abrindo…' : <><Ic n="ext" t={18} />Entrar como {nome}</>}
        </button>
        <button type="button" className="quieto" onClick={fechar} disabled={ocupado}>Cancelar</button>
      </div>
    </form>
  )
}
