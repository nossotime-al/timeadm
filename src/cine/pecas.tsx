/* Peças das cenas do Time ADM: palco que se ajusta à tela, fitas de luz, números, botões e a régua dos quatro números. */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

export type Tom = 'r' | 'y' | 'g' | 'a' | 'v' | 'c'
export const COR: Record<Tom, string> = { r: '#ff6b6b', y: '#f0bd4c', g: '#4ade9a', a: '#5bb4f5', v: '#8b93ff', c: '#46e0ea' }
export const FUNDO: Record<Tom, string> = { r: '#3d2030', y: '#332f28', g: '#12372f', a: '#16304a', v: '#23285a', c: '#123a48' }
export const NOITE = '#04091a', PAINEL = '#0a1a38', CLARO = '#eaf1fc'

/** O que precisa do dono agora. */
export type Caso = { k: string; v: string; quem: string; rot: string; det: string; acao: string; manchete: string; tom: Tom; fazer: () => void }
/** `s` é a explicação inteira; `c` é a curta, para onde o espaço é pouco. */
export type Numero = { v: string; t: string; s: string; c: string; tom: Tom; fazer: () => void }
export type ClienteCena = { id: string; nome: string; lido: boolean; p: number; o: number; h: number; tom: Tom; s: string; ia: string; acao: string; fazer: () => void }
export type Cena = { W: number; H: number; casos: Caso[]; numeros: Numero[]; clientes: ClienteCena[]; carregando: boolean; pessoas: string; online: string; verClientes: () => void; convidar: () => void; dia: string }

export const plural = (q: number, um: string, varios: string) => `${q.toLocaleString('pt-BR')} ${q === 1 ? um : varios}`
/** Tamanho do número para caber na largura dada. */
export const cabe = (v: string, largura: number, max: number) => Math.min(max, largura / Math.max(.6, [...v].reduce((t, x) => t + (x === '%' ? .98 : x === '.' || x === ',' || x === ' ' ? .3 : .6), 0)))
export const gente = (c: ClienteCena) => (c.lido ? c.p.toLocaleString('pt-BR') : '…')

/** Palco: a cena é desenhada em medidas próprias e ajustada para ocupar a tela, do notebook ao telão. */
export function Palco({ desenhar }: { desenhar: (W: number, H: number) => ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null)
  const [m, setM] = useState({ z: 1, W: 1920, H: 960 })
  useLayoutEffect(() => {
    const medir = () => {
      const e = caixa.current; if (!e) return
      const larg = e.clientWidth, alt = window.innerHeight - (e.getBoundingClientRect().top + window.scrollY)
      const z = Math.max(.62, Math.min(1.5, larg / 1880, alt / 870))
      setM({ z, W: larg / z, H: Math.max(870, alt / z) })
    }
    medir()
    const o = new ResizeObserver(medir); if (caixa.current) o.observe(caixa.current)
    window.addEventListener('resize', medir)
    return () => { o.disconnect(); window.removeEventListener('resize', medir) }
  }, [])
  return <div ref={caixa} className="cn" style={{ height: m.H * m.z }}><div className="cn-palco" style={{ width: m.W, height: m.H, transform: `scale(${m.z})` }}>{desenhar(m.W, m.H)}</div></div>
}

export type Fita = { d: string; w: number; tom?: Tom; cor?: string }
/** Fitas de luz: o brilho fica parado e só o traço claro corre (leve para o computador). */
export function Fitas({ W, H, fitas, children }: { W: number; H: number; fitas: Fita[]; children?: ReactNode }) {
  return (
    <svg className="cn-svg" width={W} height={H} aria-hidden="true">
      <defs><filter id="cn-luz" x="-60" y="-60" width={W + 120} height={H + 120} filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="9" /></filter></defs>
      {children}
      {fitas.map((f, i) => { const c = f.cor ?? COR[f.tom ?? 'a']; return (
        <g key={i} fill="none" strokeLinecap="round"><path d={f.d} stroke={c} strokeWidth={f.w + 16} opacity=".2" filter="url(#cn-luz)" /><path d={f.d} stroke={c} strokeWidth={f.w} />
          <path d={f.d} className="cn-corre" stroke="#fff" strokeWidth={Math.min(6, f.w * .4)} style={{ animationDelay: `${-i * 1.7}s` }} /></g>) })}
    </svg>
  )
}
export const lado = (x1: number, y1: number, x2: number, y2: number) => `M${x1},${y1}C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`

/** Lugar na cena. `d`: preso pela direita. `c`: centrado em x. */
export function Em({ x, y, w, d, c, className = '', children, style }: { x: number; y: number; w?: number; d?: boolean; c?: boolean; className?: string; children: ReactNode; style?: CSSProperties }) {
  return <div className={'cn-em ' + className} style={{ [d ? 'right' : 'left']: x, top: y, width: w, transform: c ? 'translateX(-50%)' : undefined, textAlign: c ? 'center' : d ? 'right' : undefined, ...style }}>{children}</div>
}
export const Num = ({ v, z, c = CLARO, style }: { v: string; z: number; c?: string; style?: CSSProperties }) => <span data-t className="cn-n" style={{ fontSize: z, color: c, ...style }}>{v}</span>
export const Tit = ({ children, z = 28, l = 1, style }: { children: string; z?: number; l?: number; style?: CSSProperties }) => <span data-t title={children} className="cn-t" style={{ fontSize: z, WebkitLineClamp: l, ...style }}>{children}</span>
export const Det = ({ children, z = 22, l = 1, style }: { children: string; z?: number; l?: number; style?: CSSProperties }) => <span data-t title={children} className="cn-m" style={{ fontSize: z, WebkitLineClamp: l, ...style }}>{children}</span>
/** Desenho de botão: o toque é do cartão inteiro que está em volta. */
export const Acao = ({ children, forte, style }: { children: string; forte?: boolean; style?: CSSProperties }) => <span data-t className={'cn-b' + (forte ? ' forte' : '')} style={style}>{children}</span>
export const Toque = ({ fazer, className = '', style, children, rotulo }: { fazer: () => void; className?: string; style?: CSSProperties; children: ReactNode; rotulo?: string }) => <button type="button" className={'cn-toque ' + className} style={style} onClick={fazer} aria-label={rotulo}>{children}</button>

export const frase = (n: number, carregando: boolean) => (n ? (n === 1 ? 'coisa precisa de você hoje' : 'coisas precisam de você hoje') : carregando ? 'conferindo os clientes…' : 'nada precisa de você agora')
export const fraseInteira = (n: number, carregando: boolean) => (n ? `${n} ${frase(n, carregando)}` : carregando ? 'Conferindo os clientes…' : 'Nada precisa de você agora')

/** Os quatro números numa linha, no pé da cena. */
export function Regua({ y, numeros, mais }: { y: number; numeros: Numero[]; mais?: ReactNode }) {
  return <div className="cn-regua" style={{ top: y }}>{numeros.map((x) => <Toque key={x.t} fazer={x.fazer}><Num v={x.v} z={46} c={COR[x.tom]} /><span className="cn-col"><span data-t className="cn-rt">{x.t}</span><span data-t className="cn-rs">{x.c}</span></span></Toque>)}{mais && <span className="cn-regua-mais">{mais}</span>}</div>
}
/** O que não coube na cena continua a um toque. */
export const Mais = ({ q, um, varios, fazer }: { q: number; um: string; varios: string; fazer: () => void }) => (q > 0 ? <Toque fazer={fazer} className="cn-mais"><Acao>{`Mais ${plural(q, um, varios)}`}</Acao></Toque> : null)
