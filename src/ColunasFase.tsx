import { useState } from 'react'
import type { Cliente, Status } from './lib'

/* Comando inteligente, etapa 2 (aprovado em 01/12): clientes em colunas por fase.
   Tocar num cliente abre o cliente. No celular as colunas viram faixas roláveis para o lado. */

const FASES: { id: Status; t: string; cor: string; vazio: string }[] = [
  { id: 'implantando', t: 'Implantando', cor: '#D9A637', vazio: 'Nenhum cliente em implantação.' },
  { id: 'ativo', t: 'Ativos', cor: '#4fe3a1', vazio: 'Nenhum cliente ativo.' },
  { id: 'suspenso', t: 'Suspensos', cor: '#ff7b7b', vazio: 'Nenhum cliente suspenso.' },
]
const CHAVE = 'adm-fases-aberto'

export function ColunasFase({ clientes, abrir }: { clientes: Cliente[]; abrir: (id: string) => void }) {
  const [aberto, setAberto] = useState(() => { try { return localStorage.getItem(CHAVE) !== '0' } catch { return true } })
  const trocar = (v: boolean) => { setAberto(v); try { localStorage.setItem(CHAVE, v ? '1' : '0') } catch { /* sem armazenamento */ } }
  return (
    <details className="fases" open={aberto} onToggle={(e) => trocar((e.target as HTMLDetailsElement).open)}>
      <summary>Clientes por fase <small>{FASES.map((f) => `${clientes.filter((c) => c.status === f.id).length} ${f.t.toLowerCase()}`).join(' · ')}</small></summary>
      <div className="fases-grade">
        {FASES.map((f) => {
          const l = clientes.filter((c) => c.status === f.id)
          return (
            <section key={f.id} className="fase" style={{ '--fase': f.cor } as React.CSSProperties}>
              <h3><i aria-hidden="true" />{f.t}<b>{l.length}</b></h3>
              {l.length === 0 ? <p className="fase-vazio">{f.vazio}</p> : (
                <ul>
                  {l.map((c) => (
                    <li key={c.id}><button type="button" onClick={() => abrir(c.id)}>
                      <span>{c.nome}</span>{c.prefeitura && <small>{c.prefeitura}</small>}
                    </button></li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </details>
  )
}
