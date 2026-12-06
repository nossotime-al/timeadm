import { useEffect, useState } from 'react'
import { onValue, ref } from 'firebase/database'
import { db, instituicaoDe, type Cliente } from './lib'

type Lugar = { tipo?: 'municipio' | 'estado'; codigo?: string; nome?: string; uf?: string; como?: string; erro?: string; achado_em?: number; tentativa_em?: number }

/**
 * Bloco 1 (dados públicos): mostra a cidade ou o estado que o motor de coleta achou no IBGE para o cliente
 * (instituicoes_extensoes/{inst}/indicadores/lugar, gravado por functions/coleta.js no repo nossotime).
 */
export function LugarIbge({ c }: { c: Cliente }) {
  const [l, setL] = useState<Lugar | null>(null)
  useEffect(() => onValue(ref(db, `instituicoes_extensoes/${instituicaoDe(c)}/indicadores/lugar`), (s) => setL(s.val() as Lugar | null), () => setL(null)), [c])
  if (!l) return <p className="dica">Dados públicos (IBGE): a cidade ou o estado é achado sozinho pelo nome na próxima coleta (todo dia às 6h).</p>
  const achado = l.nome ? `${l.tipo === 'estado' ? 'Estado' : 'Cidade'}: ${l.nome}${l.tipo === 'municipio' && l.uf ? ` (${l.uf})` : ''}, código ${l.codigo}` : ''
  return (
    <p className={'dica' + (l.erro && !achado ? ' erro' : '')}>
      Dados públicos (IBGE): {achado || l.erro}{achado && l.como ? ` · ${l.como}` : ''}
      {achado && l.erro ? ` · última tentativa falhou: ${l.erro}` : ''}
    </p>
  )
}
