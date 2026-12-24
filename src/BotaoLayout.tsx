/* Botão Layout (computador): escolhe entre o visual de hoje e os 9 layouts cinematográficos, com um desenho de cada um. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Ic } from './icones'
import { LAYOUTS, escolherLayout, lerLayout, type Layout } from './layout'

const A = '#5bb4f5', R = '#ff6b6b', Y = '#f0bd4c', G = '#4ade9a', V = '#8b93ff', B = '#eaf1fc'
const linha = (d: string, c: string, w = 3) => <path key={d} d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" />
const caixa = (x: number, y: number, w: number, h: number, c: string, o = 1) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} fill={c} opacity={o} />
const DESENHO: Record<Layout, ReactNode> = {
  nascente: <>{[R, R, Y, Y, A].map((c, i) => linha(`M0,${36 + i * 4}H50C76,${36 + i * 4} 72,${14 + i * 15} 100,${14 + i * 15}`, c))}{caixa(18, 12, 14, 18, B)}{[0, 1, 2, 3, 4].map((i) => caixa(106, 11 + i * 15, 34, 5, B, .8))}</>,
  historia: <>{linha('M0,22H118C146,22 146,46 118,46H40C14,46 14,72 40,72H160', A, 5)}{[20, 62, 104].map((x) => <circle key={x} cx={x} cy="22" r="4" fill="#04091a" stroke={R} strokeWidth="2.5" />)}{[60, 100].map((x) => <circle key={x} cx={x} cy="46" r="4" fill="#04091a" stroke={Y} strokeWidth="2.5" />)}</>,
  numeros: <>{[[Y, 140], [R, 104], [R, 80], [G, 46], [A, 22]].map(([c, w], i) => <g key={i}>{linha(`M0,${20 + i * 15}H${w}`, c as string)}{caixa(60, 10 + i * 15, 16, 7, B)}{caixa(88, 10 + i * 15, 10, 7, B)}{caixa(110, 10 + i * 15, 10, 7, B)}</g>)}</>,
  origem: <>{[14, 38, 62].map((y, i) => <g key={y}>{linha(`M44,${y + 6}C58,${y + 6} 54,45 66,45`, [Y, R, R][i], 4)}{linha(`M116,${y + 6}C102,${y + 6} 106,45 94,45`, [G, Y, A][i], 2)}<rect x="8" y={y} width="36" height="14" rx="3" fill="#0a1a38" stroke={[Y, R, R][i]} strokeWidth="1.6" /><rect x="116" y={y} width="36" height="14" rx="3" fill="#0a1a38" stroke={[G, Y, A][i]} strokeWidth="1.6" /></g>)}{caixa(70, 36, 20, 16, B)}</>,
  mural: <>{caixa(8, 10, 58, 70, R)}{caixa(70, 10, 40, 20, '#3d2030')}{caixa(114, 10, 38, 20, '#332f28')}{caixa(70, 34, 40, 20, '#332f28')}{caixa(114, 34, 38, 20, '#16304a')}{caixa(70, 58, 18, 22, A)}{caixa(91, 58, 18, 22, '#12372f')}{caixa(112, 58, 18, 22, '#3d2030')}{caixa(133, 58, 19, 22, '#23285a')}</>,
  orbita: <><ellipse cx="80" cy="45" rx="36" ry="20" fill="none" stroke={A} opacity=".6" /><ellipse cx="80" cy="45" rx="64" ry="34" fill="none" stroke={A} opacity=".6" /><circle cx="80" cy="45" r="10" fill={A} />{[[50, 34, 9, Y], [136, 28, 7, R], [24, 62, 6, R], [112, 54, 5, G], [70, 79, 4, Y]].map(([x, y, r, c], i) => <circle key={i} cx={x as number} cy={y as number} r={r as number} fill="#04091a" stroke={c as string} strokeWidth="2.5" />)}</>,
  degraus: <>{[[R, '#3d2030'], [R, '#3d2030'], [Y, '#332f28'], [Y, '#332f28'], [A, '#16304a']].map(([c, f], i) => <g key={i}>{caixa(8, 10 + i * 14, 144 - i * 16, 14, f)}{caixa(8, 10 + i * 14, 144 - i * 16.01, 2, c)}</g>)}</>,
  cidade: <>{[[8, 40, 36, Y], [48, 30, 26, R], [78, 24, 24, R], [106, 16, 22, G], [132, 10, 20, A]].map(([x, h, w, c], i) => <g key={i}>{caixa(x as number, 78 - (h as number) * 1.5, w as number, (h as number) * 1.5, '#0f2550')}{caixa(x as number, 76 - (h as number) * 1.5, w as number, 2, c as string)}{[0, 1, 2, 3, 4, 5].filter((k) => k * 9 < (h as number) * 1.5 - 12).map((k) => <g key={k}>{caixa((x as number) + 4, 84 - (h as number) * 1.5 + k * 9, 5, 4, Y)}{caixa((x as number) + 13, 84.1 - (h as number) * 1.5 + k * 9, 5, 4, Y, i > 2 ? .2 : .8)}</g>)}</g>)}{caixa(0, 78, 160, 2, A)}</>,
  capa: <>{caixa(8, 8, 144, 3, A)}{caixa(8, 17, 112, 9, B)}{caixa(8, 30, 126, 9, B)}{caixa(8, 43, 70, 9, B)}{[R, Y, Y, A].map((c, i) => <g key={i}>{caixa(8 + i * 37, 60, 14, 3, c)}{caixa(8 + i * 37, 68, 18, 10, c, .9)}</g>)}</>,
  hoje: <><rect width="160" height="90" fill="#F3F5F9" />{caixa(0, 0, 160, 34, '#0A2540')}{caixa(8, 6, 26, 4, B)}{caixa(8, 16, 60, 6, '#f3d27a')}{[0, 1, 2, 3].map((i) => caixa(8 + i * 37, 26, 33, 14, '#1f456b'))}{caixa(8, 46, 144, 38, '#fff')}{[0, 1, 2].map((i) => caixa(14, 52 + i * 10, 90, 4, V, .35))}</>,
}

export function BotaoLayout() {
  const [aberto, setAberto] = useState(false)
  const caixaRef = useRef<HTMLDivElement>(null), botao = useRef<HTMLButtonElement>(null)
  const atual = lerLayout()
  useEffect(() => {
    if (!aberto) return
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
      if (e.key !== 'Tab' || !caixaRef.current) return
      const b = [...caixaRef.current.querySelectorAll('button')]
      if (e.shiftKey && document.activeElement === b[0]) { e.preventDefault(); b[b.length - 1].focus() }
      else if (!e.shiftKey && document.activeElement === b[b.length - 1]) { e.preventDefault(); b[0].focus() }
    }
    window.addEventListener('keydown', f)
    caixaRef.current?.querySelector<HTMLButtonElement>('.ly-op.on')?.focus()
    return () => { window.removeEventListener('keydown', f); botao.current?.focus() }
  }, [aberto])
  return (
    <>
      <button ref={botao} type="button" className="quieto ic-topo btn-layout" title="Layout" aria-label="Trocar o layout" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(true)}><Ic n="layers" t={19} /><span>Layout</span></button>
      {aberto && createPortal(
        <div className="ly-fundo" onClick={() => setAberto(false)}>
          <div ref={caixaRef} className="ly" role="dialog" aria-modal="true" aria-label="Escolher o layout" onClick={(e) => e.stopPropagation()}>
            <div className="ly-cab"><div><b>Layout</b><small>Muda a cara de todas as telas. As funções são as mesmas. Fica guardado neste aparelho.</small></div>
              <button type="button" className="ly-x" aria-label="Fechar" onClick={() => setAberto(false)}><Ic n="x" t={20} l={2} /></button></div>
            <div className="ly-grade">
              {LAYOUTS.map((l) => (
                <button key={l.id} type="button" className={'ly-op' + (l.id === atual ? ' on' : '')} aria-pressed={l.id === atual} onClick={() => { escolherLayout(l.id); setAberto(false) }}>
                  <svg viewBox="0 0 160 90" aria-hidden="true"><rect width="160" height="90" fill="#071a3e" />{DESENHO[l.id]}</svg>
                  <b>{l.nome}</b><small>{l.dica}</small>
                </button>
              ))}
            </div>
          </div>
        </div>, document.body)}
    </>
  )
}
