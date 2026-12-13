import { useEffect, useState } from 'react'
import { onValue, ref, set } from 'firebase/database'
import { db } from './lib'
import { cancelou, pedirSenha } from './PedirSenha'

/*
 * Contador de gastos das chamadas de voz e vídeo (dono, 13/12).
 * Quando a rede da pessoa não deixa ligar direto, a chamada passa pelo servidor da Cloudflare: 1.000 GB por mês são
 * grátis e depois custa US$ 0,05 por GB. Cada aparelho anota no fim da chamada quanto passou pelo servidor
 * (chamadas_uso) e o servidor soma o mês (chamadas_uso_total, functions/chamadas.js do nossotime).
 * Teto (chamadas_config/limite_gb): passou dele, o servidor para de entregar o acesso e nada mais é cobrado no mês;
 * a chamada segue pela ligação direta. Sem teto marcado, vale 1.000 GB, então por padrão o custo é zero.
 */
const GRATIS = 1000
const PRECO = 0.05 // US$ por GB depois dos 1.000 grátis
const DOLAR = 6 // o mesmo câmbio da estimativa do assistente nesta tela
const mesAtual = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Maceio' }).slice(0, 7)
type Total = { b?: number; chamadas?: number; apps?: Partial<Record<'NT' | 'OP' | 'ADM', number>> }
const gb = (b: number) => b / 1e9
const fmtGb = (v: number) => (v < 10 ? v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : Math.round(v).toLocaleString('pt-BR')) + ' GB'
const dolar = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'USD' }).replace('US$', 'US$ ')
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const custoChamadas = (bytes: number) => Math.max(0, gb(bytes) - GRATIS) * PRECO

function useGasto() {
  const [total, setTotal] = useState<Total | null>(null)
  const [limite, setLimite] = useState<number | null>(null)
  useEffect(() => onValue(ref(db, `chamadas_uso_total/${mesAtual()}`), (s) => setTotal(s.val() as Total | null), () => setTotal(null)), [])
  useEffect(() => onValue(ref(db, 'chamadas_config/limite_gb'), (s) => setLimite(typeof s.val() === 'number' ? (s.val() as number) : null), () => setLimite(null)), [])
  return { total, limite }
}

/** Cartão no resumo de gastos (ao lado da IA). */
export function ResumoChamadas() {
  const { total } = useGasto()
  const b = total?.b ?? 0
  return (
    <span>
      <small>Chamadas pelo servidor no mês</small>
      <b>{dolar(custoChamadas(b))}</b>
      <small>{fmtGb(gb(b))} de {GRATIS.toLocaleString('pt-BR')} GB grátis</small>
    </span>
  )
}

/** Detalhe: quanto já passou, quanto custa e o teto do mês. */
export function GastoChamadas() {
  const { total, limite } = useGasto()
  const [valor, setValor] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => setValor(String(limite ?? GRATIS)), [limite])
  const usado = gb(total?.b ?? 0)
  const teto = limite ?? GRATIS
  const parte = teto > 0 ? Math.min(usado / teto, 1) : 1
  const parado = usado >= teto
  const apps = total?.apps ?? {}
  const salvar = () => {
    const v = Number(valor.replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(v) || v < 0 || v > 100000) return setMsg('Escreva um número de GB, de 0 a 100.000.')
    setMsg('')
    void pedirSenha(`Mudar o teto do servidor das chamadas para ${Math.round(v).toLocaleString('pt-BR')} GB por mês.`)
      .then(() => set(ref(db, 'chamadas_config/limite_gb'), Math.round(v)))
      .then(() => setMsg('Teto salvo.'), (x) => { if (!cancelou(x)) setMsg('Não deu para salvar. Tente de novo.') })
  }
  return (
    <div className="gc">
      <p className="rot">Servidor das chamadas de voz e vídeo (Cloudflare)</p>
      <div className="gc-barra" role="meter" aria-valuemin={0} aria-valuemax={teto} aria-valuenow={Math.round(usado)} aria-label={`${fmtGb(usado)} usados de ${fmtGb(teto)} do teto`}>
        <i style={{ width: `${Math.round(parte * 1000) / 10}%` }} className={parado ? 'cheio' : parte >= 0.8 ? 'quase' : ''} />
      </div>
      <p className={'dica' + (parado ? ' erro' : '')}>
        Este mês: {fmtGb(usado)} de {fmtGb(teto)} do teto{limite == null ? ' (padrão: só o que é grátis)' : ''} · {total?.chamadas ?? 0} chamada(s) pelo servidor ·
        custo {dolar(custoChamadas(total?.b ?? 0))} (~{reais(custoChamadas(total?.b ?? 0) * DOLAR)}).
        {parado ? ' Teto alcançado: as chamadas seguem só pela ligação direta até o mês que vem ou até aumentar o teto.' : ''}
      </p>
      {(apps.NT || apps.OP || apps.ADM) ? <p className="dica">Nosso Time {fmtGb(gb(apps.NT ?? 0))} · Time em Campo {fmtGb(gb(apps.OP ?? 0))} · Time ADM {fmtGb(gb(apps.ADM ?? 0))}</p> : null}
      <div className="linha">
        <input value={valor} inputMode="numeric" onChange={(e) => setValor(e.target.value.replace(/[^\d.,]/g, ''))} aria-label="Teto do servidor das chamadas, em GB por mês" />
        <button onClick={salvar}>Salvar teto</button>
      </div>
      <p className="dica">O servidor só entra quando a rede da pessoa não deixa ligar direto. Até 1.000 GB por mês não custa nada; acima disso, US$ 0,05 por GB. Zero desliga o servidor.{msg ? ' ' + msg : ''}</p>
    </div>
  )
}
