/*
 * Aparências do Time ADM (29/11/2026), iguais às do Nosso Time e do Time Operação:
 * Noite premium (padrão), Cartão premium e a terceira opção forte; o Briefing saiu (dono, 29/11).
 * A escolha fica neste aparelho.
 */
import { useEffect, useState } from 'react'
import './aparencia.css'
import { PAINEIS, definirPainel, lerPainel, type Painel } from './Torre'
import { TELAS, definirTela, lerTela, type TelaGrande } from './TelaGrande'

export type Tema = 'noite' | 'cartao' | 'grafite' | 'esmeralda' | 'platina' | 'claro'
export const TEMAS: { id: Tema; nome: string; dica: string; cor: string }[] = [
  { id: 'noite', nome: 'Noite premium', dica: 'azul escuro com dourado', cor: '#061630' },
  { id: 'cartao', nome: 'Cartão premium', dica: 'claro, cartões brancos', cor: '#F3F6FB' },
  { id: 'grafite', nome: 'Grafite', dica: 'preto profundo com dourado', cor: '#0c0d10' },
  { id: 'esmeralda', nome: 'Esmeralda', dica: 'verde institucional escuro', cor: '#04231c' },
  { id: 'platina', nome: 'Platina', dica: 'claro, preto e dourado, alto contraste', cor: '#0B0D10' },
]

function lerTema(): Tema {
  try { const t = localStorage.getItem('adm-tema') as Tema | null; if (t && TEMAS.some((x) => x.id === t)) return t } catch { /* */ }
  return 'noite'
}

function carregarFontes() {
  if (document.getElementById('adm-fontes')) return
  const l = document.createElement('link'); l.id = 'adm-fontes'; l.rel = 'stylesheet'
  l.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@200;300;400;500;600;700&family=Inter:wght@400;500;600;700&display=swap'
  document.head.appendChild(l)
}

export function aplicarTema(t: Tema = lerTema()) {
  document.documentElement.dataset.tema = t
  const cor = TEMAS.find((x) => x.id === t)?.cor ?? '#f4f6f9'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', cor)
  if (t !== 'claro') carregarFontes()
}

/** Botão 🎨 no topo: abre a lista de aparências. */
export function BotaoAparencia() {
  const [aberto, setAberto] = useState(false)
  const [tema, setTema] = useState<Tema>(lerTema)
  const [painel, setPainel] = useState<Painel>(lerPainel)
  const [tela, setTela] = useState<TelaGrande>(lerTela)
  useEffect(() => { aplicarTema(tema); try { localStorage.setItem('adm-tema', tema) } catch { /* */ } }, [tema])
  return (
    <>
      <button className="quieto btn-aparencia" title="Aparência" aria-label="Aparência" onClick={() => setAberto((a) => !a)}>🎨</button>
      {aberto && (
        <div className="aparencia-fundo" onClick={() => setAberto(false)}>
          <div className="aparencia-menu" role="dialog" aria-label="Aparência" onClick={(e) => e.stopPropagation()}>
            <b>Aparência</b>
            <small>Fica guardada neste aparelho.</small>
            {TEMAS.map((t) => (
              <button key={t.id} className={tema === t.id ? 'ativo' : ''} onClick={() => { setTema(t.id); setAberto(false) }}>
                <i className={'amostra amostra-' + t.id} aria-hidden="true" />
                <span><b>{t.nome}</b><small>{t.dica}</small></span>
              </button>
            ))}
            <b className="aparencia-sec">Painel do cliente</b>
            {PAINEIS.map((p) => (
              <button key={p.id} className={painel === p.id ? 'ativo' : ''} onClick={() => { setPainel(p.id); definirPainel(p.id); setAberto(false) }}>
                <i className={'amostra amostra-p-' + p.id} aria-hidden="true" />
                <span><b>{p.nome}</b><small>{p.dica}</small></span>
              </button>
            ))}
            <b className="aparencia-sec">Tela do computador</b>
            {TELAS.map((t) => (
              <button key={t.id} className={tela === t.id ? 'ativo' : ''} onClick={() => { setTela(t.id); definirTela(t.id); setAberto(false) }}>
                <i className={'amostra amostra-t-' + t.id} aria-hidden="true" />
                <span><b>{t.id} · {t.nome}{t.id === 'A' ? ' (padrão)' : ''}</b><small>{t.dica}</small></span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
