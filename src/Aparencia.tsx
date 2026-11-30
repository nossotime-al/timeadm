/*
 * Aparências do Time ADM (29/11/2026), iguais às do Nosso Time e do Time Operação:
 * Noite premium (padrão) e Cartão premium; o Briefing saiu (dono, 29/11). A terceira opção espera a referência de cor do dono.
 * A escolha fica neste aparelho.
 */
import { useEffect, useState } from 'react'
import './aparencia.css'
import { PAINEIS, definirPainel, lerPainel, type Painel } from './Torre'
import { TELAS, definirTela, lerTela, type TelaGrande } from './TelaGrande'

export type Tema = 'noite' | 'cartao' | 'claro'
export const TEMAS: { id: Tema; nome: string; dica: string; cor: string }[] = [
  { id: 'noite', nome: 'Noite premium', dica: 'azul escuro com dourado', cor: '#061630' },
  { id: 'cartao', nome: 'Cartão premium', dica: 'claro, cartões brancos', cor: '#F3F6FB' },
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
  const [secao, setSecao] = useState<'' | 'cores' | 'painel' | 'tela'>('')
  const fechar = () => { setAberto(false); setSecao('') }
  useEffect(() => { aplicarTema(tema); try { localStorage.setItem('adm-tema', tema) } catch { /* */ } }, [tema])
  return (
    <>
      <button className="quieto btn-aparencia" title="Aparência" aria-label="Aparência" onClick={() => { setSecao(''); setAberto((a) => !a) }}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block' }}><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7h2a4 4 0 0 0 4-4c0-4-3.8-7.2-8.5-7.2zM7.5 12.5h.01M9.5 8h.01M14.5 8h.01M17 11.5h.01" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
      {aberto && (
        <div className="aparencia-fundo" onClick={fechar}>
          <div className="aparencia-menu" role="dialog" aria-label="Aparência" onClick={(e) => e.stopPropagation()}>
            {!secao && <>
              <b>Aparência</b>
              <small>Fica guardada neste aparelho.</small>
              {/* Uma configuração por botão (regra geral do dono 30/11: sem poluição) */}
              <button onClick={() => setSecao('cores')}><span><b>🎨 Cores do app</b><small>{TEMAS.find((t) => t.id === tema)?.nome}</small></span><em className="cfg-seta">›</em></button>
              <button onClick={() => setSecao('painel')}><span><b>🧱 Painel do cliente</b><small>{PAINEIS.find((p) => p.id === painel)?.nome}</small></span><em className="cfg-seta">›</em></button>
              <button onClick={() => setSecao('tela')}><span><b>🖥️ Navegação no computador</b><small>{TELAS.find((t) => t.id === tela)?.nome}</small></span><em className="cfg-seta">›</em></button>
            </>}
            {secao && <button className="cfg-volta" onClick={() => setSecao('')}>‹ Aparência</button>}
            {secao === 'cores' && TEMAS.map((t) => (
              <button key={t.id} className={tema === t.id ? 'ativo' : ''} onClick={() => { setTema(t.id); fechar() }}>
                <i className={'amostra amostra-' + t.id} aria-hidden="true" />
                <span><b>{t.nome}</b><small>{t.dica}</small></span>
              </button>
            ))}
            {secao === 'painel' && PAINEIS.map((p) => (
              <button key={p.id} className={painel === p.id ? 'ativo' : ''} onClick={() => { setPainel(p.id); definirPainel(p.id); fechar() }}>
                <i className={'amostra amostra-p-' + p.id} aria-hidden="true" />
                <span><b>{p.nome}</b><small>{p.dica}</small></span>
              </button>
            ))}
            {secao === 'tela' && TELAS.map((t) => (
              <button key={t.id} className={tela === t.id ? 'ativo' : ''} onClick={() => { setTela(t.id); definirTela(t.id); fechar() }}>
                <i className={'amostra amostra-t-' + t.id} aria-hidden="true" />
                <span><b>{t.id} · {t.nome}{t.id === '1' ? ' (principal)' : ''}</b><small>{t.dica}</small></span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
