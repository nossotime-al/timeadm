import { useEffect, useMemo, useRef, useState } from 'react'
import type { Cliente } from './lib'

/* Barra de comando (proposta "Comando inteligente", aprovada pelo dono em 01/12).
   Escreva o nome de um cliente ou o que quer fazer; Enter faz a primeira sugestão.
   Atalho: Ctrl+K ou "/" em qualquer lugar. */

export type AcaoComando = 'novo' | 'convidar' | 'aovivo' | 'relatorios' | 'modelos' | 'registro'

const ACOES: { id: AcaoComando; texto: string; palavras: string }[] = [
  { id: 'novo', texto: '＋ Novo cliente', palavras: 'novo cliente criar cadastrar secretaria prefeitura' },
  { id: 'convidar', texto: '✉️ Convidar pessoa', palavras: 'convidar convite pessoa chamar' },
  { id: 'aovivo', texto: '● Ver quem está ao vivo', palavras: 'ao vivo online agora quem' },
  { id: 'relatorios', texto: '📊 Abrir relatórios', palavras: 'relatorio relatorios baixar exportar dados' },
  { id: 'modelos', texto: '▦ Criar pelos modelos (prefeitura, governo, secretaria)', palavras: 'modelo modelos prefeitura governo' },
  { id: 'registro', texto: '🕘 Registro de mudanças', palavras: 'registro historico log mudancas' },
]

const limpar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

type Sugestao = { chave: string; texto: string; detalhe?: string; fazer: () => void }

export function BarraComando({ clientes, abrirCliente, acao }: { clientes: Cliente[]; abrirCliente: (id: string) => void; acao: (a: AcaoComando) => void }) {
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const campo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null
      const digitando = alvo?.closest('input,textarea,select,[contenteditable="true"]')
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !digitando)) { e.preventDefault(); campo.current?.focus() }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])

  const sugestoes = useMemo<Sugestao[]>(() => {
    const t = limpar(q)
    if (!t) return []
    const pedacos = t.split(/\s+/)
    const acoes = ACOES.filter((a) => pedacos.every((p) => limpar(a.palavras + ' ' + a.texto).includes(p)))
      .map((a) => ({ chave: 'a-' + a.id, texto: a.texto, fazer: () => acao(a.id) }))
    const clis = clientes.filter((c) => pedacos.every((p) => limpar(c.nome + ' ' + (c.prefeitura ?? '')).includes(p))).slice(0, 6)
      .map((c) => ({ chave: 'c-' + c.id, texto: c.nome, detalhe: c.prefeitura || undefined, fazer: () => abrirCliente(c.id) }))
    return [...clis, ...acoes].slice(0, 8)
  }, [q, clientes, abrirCliente, acao])

  useEffect(() => { setI(0) }, [q])

  const escolher = (s?: Sugestao) => { if (!s) return; s.fazer(); setQ(''); campo.current?.blur() }

  return (
    <div className="cmd" role="search">
      <div className="cmd-caixa">
        <span className="cmd-icone" aria-hidden="true">✦</span>
        <input ref={campo} className="cmd-campo" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="O que você quer fazer? Ex.: SEMED, novo cliente, relatórios"
          aria-label="Barra de comando" aria-expanded={sugestoes.length > 0} aria-controls="cmd-lista" autoComplete="off" enterKeyHint="go"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, sugestoes.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)) }
            else if (e.key === 'Enter') { e.preventDefault(); escolher(sugestoes[i]) }
            else if (e.key === 'Escape') setQ('')
          }} />
        <kbd className="cmd-atalho" aria-hidden="true">Ctrl K</kbd>
      </div>
      {q && (
        <ul id="cmd-lista" className="cmd-lista" role="listbox">
          {sugestoes.length === 0 && <li className="cmd-vazio">Nada encontrado para “{q}”.</li>}
          {sugestoes.map((s, k) => (
            <li key={s.chave} role="option" aria-selected={k === i}>
              <button type="button" className={'cmd-item' + (k === i ? ' on' : '')} onMouseEnter={() => setI(k)} onClick={() => escolher(s)}>
                <b>{s.texto}</b>{s.detalhe && <small>{s.detalhe}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
