import { cancelou, pedirSenha } from './PedirSenha'
import { useEffect, useState } from 'react'
import { onValue, ref, set } from 'firebase/database'
import { db, instituicaoDe, type Cliente } from './lib'

type Mes = { reais?: number; chamadas?: number }
const PADRAO = 50
const mesAtual = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Maceio' }).slice(0, 7)
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/**
 * IA do app (pedido do dono 05/12): todas as IAs usam o Gemini, com limite de gasto por cliente (por prefeitura/governo).
 * O servidor (functions/ia.js no nossotime) soma o gasto em instituicoes_extensoes/{inst}/consumo_ia/meses/{AAAA-MM}
 * e para a IA do cliente quando passa de consumo_ia/limite_reais (sem valor = R$ 50 por mês).
 */
export function LimiteIa({ c }: { c: Cliente }) {
  const base = `instituicoes_extensoes/${instituicaoDe(c)}/consumo_ia`
  const [limite, setLimite] = useState<number | null>(null)
  const [mes, setMes] = useState<Mes | null>(null)
  const [valor, setValor] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => onValue(ref(db, base + '/limite_reais'), (s) => { const v = s.val(); setLimite(typeof v === 'number' ? v : null); setValor(String(typeof v === 'number' ? v : PADRAO)) }, () => setLimite(null)), [base])
  useEffect(() => onValue(ref(db, `${base}/meses/${mesAtual()}`), (s) => setMes(s.val() as Mes | null), () => setMes(null)), [base])
  const lim = limite ?? PADRAO
  const gasto = mes?.reais ?? 0
  const salvar = () => {
    const v = Number(valor.replace(',', '.'))
    if (!Number.isFinite(v) || v < 0 || v > 100000) return setMsg('Escreva um valor em reais, de 0 a 100.000.')
    setMsg('')
    void pedirSenha(`Mudar o limite de gasto com IA de ${c.nome}.`)
      .then(() => set(ref(db, base + '/limite_reais'), Math.round(v * 100) / 100))
      .then(() => setMsg('Limite salvo.'), (x) => { if (!cancelou(x)) setMsg('Não deu para salvar. Tente de novo.') })
  }
  return (
    <>
      <p className="rot">Limite de gasto com IA (Gemini) por mês</p>
      <p className={'dica' + (gasto >= lim ? ' erro' : '')}>
        Este mês: {reais(gasto)} de {reais(lim)}{limite == null ? ' (padrão)' : ''} · {mes?.chamadas ?? 0} pedido(s) à IA.
        {gasto >= lim ? ' Limite alcançado: a IA está parada para este cliente até o mês que vem ou até aumentar o limite.' : ''}
      </p>
      <div className="linha">
        <input value={valor} inputMode="decimal" onChange={(e) => setValor(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="Ex.: 50" aria-label="Limite em reais por mês" />
        <button onClick={salvar}>Salvar limite</button>
      </div>
      <p className="dica">Vale para a prefeitura (ou governo) inteira, somando todas as secretarias. Zero desliga a IA deste cliente.{msg ? ' ' + msg : ''}</p>
    </>
  )
}
