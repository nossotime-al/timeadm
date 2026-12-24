/*
 * Aparências do Time ADM (dono, 13/12/2026: "Aparência 1, 2 e 3 ... deixa a marca com padrão").
 *  1 · Aurora: clara, vidro, barra flutuante.
 *  2 · Cockpit: escura, densa, console de operação.
 *  3 · Marca (padrão): azul-marinho do Nosso Time com dourado.
 * As duas de antes (Noite premium e Cartão premium) saíram. Quem tinha uma delas guardada passa para a Marca;
 * a chave antiga (adm-tema) fica onde está, sem ser apagada, e nenhuma outra configuração muda.
 * A escolha fica neste aparelho.
 */
import { useEffect, useRef, useState } from 'react'
import './aparencia.css'
import './aparencias.css'
import { aoMudarLayout, layoutEmUso } from './layout'

export type Aparencia = 'aurora' | 'cockpit' | 'marca'
export const APARENCIAS: { id: Aparencia; numero: number; nome: string; dica: string; cor: string }[] = [
  { id: 'aurora', numero: 1, nome: 'Aurora', dica: 'clara, com vidro e muito ar', cor: '#F4F7FC' },
  { id: 'cockpit', numero: 2, nome: 'Cockpit', dica: 'escura, números em primeiro plano', cor: '#061630' },
  { id: 'marca', numero: 3, nome: 'Marca', dica: 'azul-marinho e dourado do Nosso Time', cor: '#0A2540' },
]
export const PADRAO: Aparencia = 'marca'
const CHAVE = 'adm-aparencia'

export function lerAparencia(): Aparencia {
  try { const t = localStorage.getItem(CHAVE) as Aparencia | null; if (t && APARENCIAS.some((x) => x.id === t)) return t } catch { /* */ }
  return PADRAO
}

function carregarFontes() {
  if (document.getElementById('adm-fontes')) return
  const l = document.createElement('link'); l.id = 'adm-fontes'; l.rel = 'stylesheet'
  l.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap'
  document.head.appendChild(l)
}

/** A aparência que vale agora: os layouts cinematográficos usam a base escura do Cockpit. */
const aparenciaEmUso = (): Aparencia => (layoutEmUso() === 'hoje' ? lerAparencia() : 'cockpit')

/** Aplica a aparência na página (atributos data-tema e data-layout no html). */
let ouvindo = false
export function aplicarTema(t: Aparencia = aparenciaEmUso()) {
  const layout = layoutEmUso()
  document.documentElement.dataset.tema = t
  if (layout === 'hoje') delete document.documentElement.dataset.layout
  else document.documentElement.dataset.layout = layout
  if (!ouvindo) { ouvindo = true; aoMudarLayout(() => { aplicarTema(); window.dispatchEvent(new Event('adm-aparencia')) }) }
  const cor = layout !== 'hoje' ? '#04091a' : APARENCIAS.find((x) => x.id === t)?.cor ?? '#0A2540'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', cor)
  carregarFontes()
}

export function escolherAparencia(t: Aparencia) {
  try { localStorage.setItem(CHAVE, t) } catch { /* */ }
  aplicarTema()
  window.dispatchEvent(new Event('adm-aparencia'))
}

/** Aparência atual; a tela muda junto quando a pessoa troca. */
export function useAparencia() {
  const [a, setA] = useState<Aparencia>(aparenciaEmUso)
  useEffect(() => { const f = () => setA(aparenciaEmUso()); window.addEventListener('adm-aparencia', f); return () => window.removeEventListener('adm-aparencia', f) }, [])
  return a
}

/** As três opções, uma por linha (no menu do topo e na folha "Mais"). */
export function ListaAparencias({ depois }: { depois?: () => void }) {
  const atual = useAparencia()
  return (
    <div className="ap-lista" role="radiogroup" aria-label="Escolher aparência">
      {APARENCIAS.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={atual === t.id} className={'ap-op' + (atual === t.id ? ' ativo' : '')} onClick={() => { escolherAparencia(t.id); depois?.() }}>
          <i className={'ap-amostra ap-amostra-' + t.id} aria-hidden="true"><em>{t.numero}</em></i>
          <span><b>{t.numero} · {t.nome}</b><small>{t.dica}{t.id === PADRAO ? ' · padrão' : ''}</small></span>
          <svg className="ap-ok" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      ))}
    </div>
  )
}

/** Botão de paleta no topo: abre a lista de aparências. */
export function BotaoAparencia() {
  const [aberto, setAberto] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    window.addEventListener('keydown', f)
    menu.current?.querySelector<HTMLButtonElement>('.ap-op.ativo')?.focus()
    return () => window.removeEventListener('keydown', f)
  }, [aberto])
  return (
    <>
      <button className="quieto btn-aparencia ic-topo" title="Aparência" aria-label="Aparência" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.1-1.6-1.1-2.8 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.3 17 3 12 3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10" cy="7" r="1" fill="currentColor" /><circle cx="14.5" cy="7" r="1" fill="currentColor" /></svg>
      </button>
      {aberto && (
        <div className="aparencia-fundo" onClick={() => setAberto(false)}>
          <div ref={menu} className="aparencia-menu" role="dialog" aria-modal="true" aria-label="Aparência" onClick={(e) => e.stopPropagation()}>
            <b>Aparência</b>
            <small>Fica guardada neste aparelho.</small>
            <ListaAparencias depois={() => setAberto(false)} />
          </div>
        </div>
      )}
    </>
  )
}
