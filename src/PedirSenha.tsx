import { useEffect, useRef, useState } from 'react'
import { formatoPin } from './pin'

/*
 * Regra do dono (07/12): NENHUMA alteração grande no Time ADM se faz sem a senha de 6 dígitos.
 * Uso: `await pedirSenha('Salvar os dados de SEMED Maceió')` antes de gravar. Se a pessoa cancelar, dá erro
 * "cancelado" (use `cancelou(e)` para não mostrar mensagem). A janela fica montada uma vez no App.
 */

/** Senha de 6 dígitos: 6 caixinhas (Modelo A, Caixinhas, escolhido pelo dono em 29/11). */
export function CaixasPin({ valor, onChange, disabled, autoFocus }: { valor: string; onChange: (v: string) => void; disabled?: boolean; autoFocus?: boolean }) {
  return (
    <label className="caixas-pin">
      <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={valor} disabled={disabled} aria-label="Senha de 6 dígitos" autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      <span className="caixas-desenho" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < valor.length ? 'on' : i === valor.length ? 'cur' : ''}>{i < valor.length ? '•' : ''}</i>)}</span>
    </label>
  )
}

type Pedido = { motivo: string; ok: () => void; nao: (e: Error) => void }
let abrir: ((p: Pedido) => void) | null = null
const CANCELADO = 'cancelado'

/** Abre a janela da senha e só resolve depois da senha certa. */
export function pedirSenha(motivo: string): Promise<void> {
  return new Promise((ok, nao) => {
    if (!abrir) return nao(new Error('A janela da senha não está pronta. Recarregue a página.'))
    abrir({ motivo, ok, nao })
  })
}
export const cancelou = (e: unknown) => e instanceof Error && e.message === CANCELADO

export function JanelaSenha({ confirmar }: { confirmar: (pin: string) => Promise<void> }) {
  const [p, setP] = useState<Pedido | null>(null)
  const [pin, setPin] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const atual = useRef<Pedido | null>(null)
  useEffect(() => {
    abrir = (n) => { atual.current?.nao(new Error(CANCELADO)); atual.current = n; setP(n); setPin(''); setErro('') }
    return () => { abrir = null }
  }, [])
  if (!p) return null
  const fechar = () => { atual.current = null; setP(null); setPin('') }
  const cancelar = () => { p.nao(new Error(CANCELADO)); fechar() }
  return (
    <div className="ps-fundo" role="dialog" aria-modal="true" aria-label="Senha de 6 dígitos" onKeyDown={(e) => { if (e.key === 'Escape') cancelar() }}>
      <form className="ps-janela" onSubmit={async (e) => {
        e.preventDefault(); setErro('')
        if (!formatoPin(pin)) return setErro('Digite os 6 números da sua senha.')
        setOcupado(true)
        try { await confirmar(pin); const ok = p.ok; fechar(); ok() } catch (x) { setErro(x instanceof Error ? x.message : 'Senha errada.'); setPin('') } finally { setOcupado(false) }
      }}>
        <b>Confirme com a sua senha de 6 dígitos</b>
        <p className="dica">{p.motivo}</p>
        <CaixasPin valor={pin} onChange={setPin} disabled={ocupado} autoFocus />
        {erro && <p className="erro">{erro}</p>}
        <div className="linha"><button className="primario" disabled={ocupado || pin.length !== 6}>Confirmar</button><button type="button" className="quieto" onClick={cancelar}>Cancelar</button></div>
      </form>
    </div>
  )
}
