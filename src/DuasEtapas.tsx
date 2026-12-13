/*
 * Tela do código das 2 etapas, na aparência escolhida (dono, 13/12: Aurora, Cockpit ou Marca).
 * Dono 13/12: SMS saiu. O código vem pelo WhatsApp ou pelo app autenticador; com as duas ligadas, a pessoa troca com um toque.
 * Mesmo layout de antes: só os textos e o botão de trocar a forma mudaram.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { traduzirErro } from './lib'
import { Ic } from './icones'
import type { Metodos, Via } from './segundaEtapa'

type Props = {
  marca?: ReactNode
  /** Número do WhatsApp (com parte escondida) para "mandamos para ...". */
  destino: string
  metodos: Metodos
  voltar: () => void
  rotulo?: string
}

export function TelaCodigo({ marca, destino, metodos, voltar, rotulo = 'Entrar' }: Props) {
  const vias: Via[] = [...(metodos.app ? ['app' as const] : []), ...(metodos.whats ? ['whats' as const] : [])]
  const [via, setVia] = useState<Via>(vias[0] ?? 'whats')
  const [desafio, setDesafio] = useState('')
  const [cod, setCod] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [espera, setEspera] = useState(0)
  const campo = useRef<HTMLInputElement>(null)
  const pedido = useRef(false)
  const whats = via === 'whats'

  async function mandar() {
    if (!metodos.whats) return
    setErro(''); setOcupado(true)
    try { setDesafio(await metodos.whats.enviar()); setEspera(60); campo.current?.focus() } catch (e) { setErro(traduzirErro(e)) } finally { setOcupado(false) }
  }
  // WhatsApp: manda sozinho na primeira vez que a forma aparece. App: nada a mandar, o número já está no app.
  useEffect(() => { if (whats && !pedido.current) { pedido.current = true; void mandar() } }, [whats]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (espera <= 0) return; const t = setTimeout(() => setEspera((s) => s - 1), 1000); return () => clearTimeout(t) }, [espera])

  const pronto = whats ? !!desafio : true
  async function ok(c = cod) {
    if (c.length !== 6 || !pronto || ocupado) return
    setErro(''); setOcupado(true)
    try { if (whats) await metodos.whats!.confirmar(desafio, c); else await metodos.app!.confirmar(c) } catch (e) { setErro(traduzirErro(e)); setCod('') } finally { setOcupado(false) }
  }
  const digitar = (v: string) => { const c = v.replace(/\D/g, '').slice(0, 6); setCod(c); if (c.length === 6) void ok(c) }
  const trocarVia = () => { setVia(whats ? 'app' : 'whats'); setCod(''); setErro(''); campo.current?.focus() }
  const relogio = `${Math.floor(espera / 60)}:${String(espera % 60).padStart(2, '0')}`

  // Dono 13/12: a tela do código segue a aparência escolhida (Aurora, Cockpit ou Marca); os 3 modelos antigos saíram.
  return (
    <section className="e2n">
      <div className="e2n-topo">
        <button type="button" className="e2n-voltar" aria-label="Voltar" onClick={voltar}><Ic n="back" t={20} /></button>
        {marca && <div className="e2n-marca">{marca}</div>}
        <ol className="e2n-passos" aria-label="Etapas para entrar">
          <li className="feito"><span aria-hidden="true"><Ic n="check" t={14} l={2.6} /></span>Senha</li>
          <li className="traco" aria-hidden="true" />
          <li aria-current="step"><span aria-hidden="true">2</span>Código</li>
        </ol>
        <h2>Confirme que é você</h2>
        {whats
          ? <p>Mandamos um código de 6 números pelo WhatsApp para <b>{destino}</b>.</p>
          : <p>Abra o app autenticador no seu celular e digite os 6 números de <b>Nosso Time</b>.</p>}
      </div>
      <div className="e2n-cartao">
        <label className="e2-caixas" onClick={() => campo.current?.focus()}>
          {Array.from({ length: 6 }, (_, i) => <b key={i} className={(i === cod.length ? 'on' : '') + (cod[i] ? ' cheio' : '')}>{cod[i] ?? ''}</b>)}
          <input ref={campo} className="e2-campo" inputMode="numeric" autoComplete="one-time-code" aria-label="Código de 6 números"
            value={cod} onChange={(e) => digitar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void ok() }} autoFocus />
        </label>
        {erro && <p className="erro e2-erro" role="alert">{erro}</p>}
        <button type="button" className="primario e2-botao" disabled={ocupado || cod.length !== 6 || !pronto} onClick={() => void ok()}>{ocupado ? 'Aguarde…' : rotulo}</button>
        {whats && <button type="button" className="e2-link" disabled={espera > 0 || ocupado} onClick={() => void mandar()}>
          {espera > 0 ? <>Não chegou? Mandar de novo em <b>{relogio}</b></> : 'Mandar de novo'}
        </button>}
        {vias.length > 1 && <button type="button" className="e2-link e2-via" disabled={ocupado} onClick={trocarVia}>
          <Ic n={whats ? 'app' : 'wa'} t={16} />{whats ? 'Usar o app autenticador' : 'Receber pelo WhatsApp'}
        </button>}
      </div>
      <p className="e2n-dica">{whats
        ? 'O teclado de números abre sozinho. O código também é colado direto do WhatsApp.'
        : 'O teclado de números abre sozinho. O código do app muda a cada 30 segundos.'}</p>
    </section>
  )
}
