/*
 * Tela do código das 2 etapas (SMS), na aparência escolhida (dono, 13/12: Aurora, Cockpit ou Marca).
 * Serve para entrar (login) e para ligar as 2 etapas em Configurações.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { traduzirErro } from './lib'
import { Ic } from './icones'

type Props = {
  marca?: ReactNode
  destino: string
  enviar: () => Promise<string>
  confirmar: (vid: string, codigo: string) => Promise<void>
  voltar: () => void
  rotulo?: string
  /** Dono 13/12: o mesmo código também pode vir pelo WhatsApp (só na entrada do dono). */
  whats?: { enviar: () => Promise<string>; confirmar: (desafio: string, codigo: string) => Promise<void> }
}

export function TelaCodigo({ marca, destino, enviar, confirmar, voltar, rotulo = 'Entrar', whats }: Props) {
  const [via, setVia] = useState<'sms' | 'whats'>('sms')
  const [vid, setVid] = useState('')
  const [cod, setCod] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [espera, setEspera] = useState(0)
  const campo = useRef<HTMLInputElement>(null)
  const pedido = useRef(false)

  async function mandar(v = via) {
    setErro(''); setOcupado(true)
    try { setVid(v === 'whats' && whats ? await whats.enviar() : await enviar()); setEspera(60); campo.current?.focus() } catch (e) { setErro(traduzirErro(e)) } finally { setOcupado(false) }
  }
  const trocarVia = () => { const v = via === 'sms' ? 'whats' : 'sms'; setVia(v); setVid(''); setCod(''); setEspera(0); void mandar(v) }
  useEffect(() => { if (!pedido.current) { pedido.current = true; void mandar() } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (espera <= 0) return; const t = setTimeout(() => setEspera((s) => s - 1), 1000); return () => clearTimeout(t) }, [espera])

  async function ok(c = cod) {
    if (c.length !== 6 || !vid || ocupado) return
    setErro(''); setOcupado(true)
    try { if (via === 'whats' && whats) await whats.confirmar(vid, c); else await confirmar(vid, c) } catch (e) { setErro(traduzirErro(e)); setCod('') } finally { setOcupado(false) }
  }
  const digitar = (v: string) => { const c = v.replace(/\D/g, '').slice(0, 6); setCod(c); if (c.length === 6) void ok(c) }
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
        <p>Mandamos um código de 6 números {via === 'whats' ? 'pelo WhatsApp' : 'por SMS'} para <b>{destino}</b>.</p>
      </div>
      <div className="e2n-cartao">
        <label className="e2-caixas" onClick={() => campo.current?.focus()}>
          {Array.from({ length: 6 }, (_, i) => <b key={i} className={(i === cod.length ? 'on' : '') + (cod[i] ? ' cheio' : '')}>{cod[i] ?? ''}</b>)}
          <input ref={campo} className="e2-campo" inputMode="numeric" autoComplete="one-time-code" aria-label="Código de 6 números"
            value={cod} onChange={(e) => digitar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void ok() }} autoFocus />
        </label>
        {erro && <p className="erro e2-erro" role="alert">{erro}</p>}
        <button type="button" className="primario e2-botao" disabled={ocupado || cod.length !== 6} onClick={() => void ok()}>{ocupado ? 'Aguarde…' : rotulo}</button>
        <button type="button" className="e2-link" disabled={espera > 0 || ocupado} onClick={() => void mandar()}>
          {espera > 0 ? <>Não chegou? Mandar de novo em <b>{relogio}</b></> : 'Mandar de novo'}
        </button>
        {whats && <button type="button" className="e2-link e2-via" disabled={ocupado} onClick={trocarVia}>
          <Ic n={via === 'sms' ? 'wa' : 'sms'} t={16} />{via === 'sms' ? 'Receber pelo WhatsApp' : 'Receber por SMS'}
        </button>}
      </div>
      <p className="e2n-dica">O teclado de números abre sozinho. O código também é colado direto {via === 'whats' ? 'do WhatsApp' : 'do SMS'}.</p>
    </section>
  )
}
