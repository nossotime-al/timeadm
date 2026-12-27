/*
 * Casca das três aparências (dono, 13/12): o que muda é a navegação, não as funções.
 *  Celular: barra de baixo com 5 lugares.
 *    Aurora e Cockpit: Início, Clientes, Pessoas, Ao vivo, Mais.
 *    Marca: Início, Clientes, botão dourado de criar no meio, Ao vivo, Mais.
 *  Tablet e computador: Aurora = trilho de ícones; Cockpit = barra lateral por grupos; Marca = abas na faixa azul.
 *  "Mais" abre uma folha com o resto das telas, a aparência e o Sair.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { ListaAparencias, type Aparencia } from './Aparencia'
import { Ic, type NomeIcone } from './icones'

export type AbaNav = 'inicio' | 'clientes' | 'aovivo' | 'convites' | 'acessos' | 'conexoes' | 'relatorios' | 'registro' | 'ia' | 'robo' | 'demo'
export type ItemNav = { a: AbaNav; t: string; curto: string; ic: NomeIcone; g: 'Operação' | 'Pessoas' | 'Gestão' }
export const ITENS: ItemNav[] = [
  { a: 'inicio', t: 'Início', curto: 'Início', ic: 'home', g: 'Operação' },
  { a: 'clientes', t: 'Clientes', curto: 'Clientes', ic: 'building', g: 'Operação' },
  { a: 'aovivo', t: 'Ao vivo', curto: 'Ao vivo', ic: 'pulse', g: 'Operação' },
  { a: 'convites', t: 'Pessoas e convites', curto: 'Pessoas', ic: 'users', g: 'Pessoas' },
  { a: 'acessos', t: 'Acessos', curto: 'Acessos', ic: 'acess', g: 'Pessoas' },
  // dono 22/12: Central de conexões (dar e receber dados de outros órgãos por chave)
  { a: 'conexoes', t: 'Conexões', curto: 'Conexões', ic: 'link', g: 'Pessoas' },
  { a: 'relatorios', t: 'Relatórios', curto: 'Relatórios', ic: 'chart', g: 'Gestão' },
  { a: 'ia', t: 'IA e gastos', curto: 'IA', ic: 'chip', g: 'Gestão' },
  { a: 'robo', t: 'Robôs', curto: 'Robôs', ic: 'doc', g: 'Gestão' },
  { a: 'registro', t: 'Lixeira', curto: 'Lixeira', ic: 'trash', g: 'Gestão' },
]
const NA_BARRA: Record<Aparencia, (AbaNav | '+' | 'mais')[]> = {
  aurora: ['inicio', 'clientes', 'convites', 'aovivo', 'mais'],
  cockpit: ['inicio', 'clientes', 'convites', 'aovivo', 'mais'],
  marca: ['inicio', 'clientes', '+', 'aovivo', 'mais'],
}
export const naBarra = (ap: Aparencia, a: AbaNav) => NA_BARRA[ap].includes(a)

/** Menu lateral (tablet e computador). Cockpit agrupa por assunto; Aurora mostra ícone e nome curto; Marca vira abas. */
export function NavLateral({ ap, cine, itens, aba, ir, acoes, extra }: { ap: Aparencia; cine?: boolean; itens: ItemNav[]; aba: AbaNav; ir: (a: AbaNav) => void; acoes: ReactNode; extra?: ReactNode }) {
  const grupos = ap === 'cockpit' && !cine
  const botao = (i: ItemNav) => (
    <button key={i.a} type="button" className={aba === i.a ? 'on' : ''} aria-current={aba === i.a ? 'page' : undefined} onClick={() => ir(i.a)} title={ap === 'aurora' ? i.t : undefined}>
      <i><Ic n={i.ic} t={ap === 'cockpit' ? 18 : 20} /></i><span>{grupos ? i.t : i.curto}</span>
    </button>
  )
  return (
    <nav className="lateral" aria-label="Telas">
      {grupos
        ? (['Operação', 'Pessoas', 'Gestão'] as const).map((g) => {
            const l = itens.filter((i) => i.g === g)
            return l.length ? <div key={g} className="nav-grupo" role="group" aria-label={g}><p className="nav-cap" aria-hidden="true">{g}</p>{l.map(botao)}</div> : null
          })
        : <div className="nav-itens">{itens.map(botao)}</div>}
      <div className="lateral-acoes">{acoes}</div>
      {extra}
    </nav>
  )
}

/** Barra de baixo do celular. */
export function BarraInferior({ ap, itens, aba, ir, maisAberto, abrirMais, abrirCriar }: { ap: Aparencia; itens: ItemNav[]; aba: AbaNav; ir: (a: AbaNav) => void; maisAberto: boolean; abrirMais: () => void; abrirCriar: () => void }) {
  const fora = !NA_BARRA[ap].includes(aba)
  return (
    <nav className="inferior" aria-label="Telas">
      {NA_BARRA[ap].map((k) => {
        if (k === '+') return (
          <span key="+" className="nb-encaixe">
            <button type="button" className="nb-criar" aria-label="Criar: novo cliente ou convite" aria-haspopup="dialog" onClick={abrirCriar}><Ic n="plus" t={26} l={2.4} /></button>
          </span>
        )
        if (k === 'mais') return (
          <button key="mais" type="button" className={'nb-tab' + (fora || maisAberto ? ' on' : '')} aria-haspopup="dialog" aria-expanded={maisAberto} onClick={abrirMais}>
            <span className="nb-ic"><Ic n="grid" t={21} l={1.7} /></span>Mais
          </button>
        )
        const i = itens.find((x) => x.a === k)
        if (!i) return null
        return (
          <button key={k} type="button" className={'nb-tab' + (aba === k && !maisAberto ? ' on' : '')} aria-current={aba === k ? 'page' : undefined} onClick={() => ir(k)}>
            <span className="nb-ic"><Ic n={i.ic} t={21} l={1.7} /></span>{i.curto}
          </button>
        )
      })}
    </nav>
  )
}

/** Folha que sobe de baixo (Mais e Criar). Fecha no fundo, no X e com Esc; o foco vai para o primeiro botão e volta depois. */
export function Folha({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    caixa.current?.querySelector<HTMLButtonElement>('.folha-corpo button')?.focus()
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar()
      if (e.key === 'Tab' && caixa.current) {
        const b = [...caixa.current.querySelectorAll<HTMLElement>('button:not([disabled])')]
        if (!b.length) return
        if (e.shiftKey && document.activeElement === b[0]) { e.preventDefault(); b[b.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === b[b.length - 1]) { e.preventDefault(); b[0].focus() }
      }
    }
    window.addEventListener('keydown', f)
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = o; antes?.focus?.() }
  }, [])
  return (
    <div className="folha-fundo" onClick={fechar}>
      <div ref={caixa} className="folha" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <span className="folha-pega" aria-hidden="true" />
        <div className="folha-cab"><b>{titulo}</b><button type="button" className="folha-x" aria-label="Fechar" onClick={fechar}><Ic n="x" t={20} l={2} /></button></div>
        <div className="folha-corpo">{children}</div>
      </div>
    </div>
  )
}

export function LinhaFolha({ ic, t, d, onClick, perigo }: { ic: NomeIcone; t: string; d?: string; onClick: () => void; perigo?: boolean }) {
  return (
    <button type="button" className={'folha-linha' + (perigo ? ' perigo' : '')} onClick={onClick}>
      <span className="folha-ic"><Ic n={ic} t={20} /></span>
      <span className="folha-txt"><b>{t}</b>{d && <small>{d}</small>}</span>
      {!perigo && <Ic n="chev" t={18} className="folha-seta" />}
    </button>
  )
}

/** Folha "Mais": as telas que não cabem na barra, criar, aparência e sair. */
export function FolhaMais({ ap, itens, ir, fechar, novoCliente, convidar, demo, sair, minhaFoto }: { ap: Aparencia; itens: ItemNav[]; ir: (a: AbaNav) => void; fechar: () => void; novoCliente: () => void; convidar: () => void; demo?: () => void; sair: () => void; minhaFoto?: () => void }) {
  const resto = itens.filter((i) => !naBarra(ap, i.a))
  return (
    <Folha titulo="Mais" fechar={fechar}>
      <div className="folha-grupo">{resto.map((i) => <LinhaFolha key={i.a} ic={i.ic} t={i.t} onClick={() => ir(i.a)} />)}</div>
      {ap !== 'marca' && <div className="folha-grupo"><p className="folha-cap">Criar</p>
        <LinhaFolha ic="building" t="Novo cliente" d="Prefeitura, governo ou avulso" onClick={novoCliente} />
        <LinhaFolha ic="mailplus" t="Convidar pessoa" d="Link com secretarias e vistorias" onClick={convidar} />
        {demo && <LinhaFolha ic="app" t="Demonstração para vendas" d="Prefeitura ou Governo do Estado" onClick={demo} />}
      </div>}
      <div className="folha-grupo"><p className="folha-cap">Aparência</p><ListaAparencias /></div>
      {minhaFoto && <div className="folha-grupo"><p className="folha-cap">Conta</p><LinhaFolha ic="perfil" t="Minha foto" d="Foto do perfil nos 4 apps" onClick={minhaFoto} /></div>}
      <div className="folha-grupo"><LinhaFolha ic="shield" t="Termo de uso e privacidade" d="Regras, dados guardados e permissões" onClick={() => { fechar(); location.hash = '#termo' }} /></div>
      <div className="folha-grupo"><LinhaFolha ic="sair" t="Sair" onClick={sair} perigo /></div>
    </Folha>
  )
}

/** Folha do botão dourado (Marca): o que dá para criar. */
export function FolhaCriar({ fechar, novoCliente, convidar, demo }: { fechar: () => void; novoCliente: () => void; convidar: () => void; demo?: () => void }) {
  return (
    <Folha titulo="Criar" fechar={fechar}>
      <div className="folha-grupo">
        <LinhaFolha ic="building" t="Novo cliente" d="Prefeitura, governo ou avulso" onClick={novoCliente} />
        <LinhaFolha ic="mailplus" t="Convidar pessoa" d="Link com secretarias e vistorias" onClick={convidar} />
        {demo && <LinhaFolha ic="app" t="Demonstração para vendas" d="Prefeitura ou Governo do Estado" onClick={demo} />}
      </div>
    </Folha>
  )
}
