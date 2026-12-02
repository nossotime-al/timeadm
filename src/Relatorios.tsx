import { useEffect, useState } from 'react'
import { inspecoesDoCliente, type InspecaoOp } from './lib'
import type { Cliente } from './lib'

/*
 * Aba Relatórios do Time ADM (item 05): lista de todos os clientes; ao escolher um, aparecem as
 * secretarias/setores com as inspeções e o PDF de cada uma. Botões: "Baixar tudo" (abre cada PDF)
 * e "Baixar resumo" (um texto com nível e problemas por inspeção). Nada junta tudo num arquivo só.
 */
export function Relatorios({ clientes }: { clientes: Cliente[] }) {
  const [sel, setSel] = useState<string>('')
  const [lista, setLista] = useState<InspecaoOp[]>([])
  const [erro, setErro] = useState('')
  const [pronto, setPronto] = useState(false)
  const cli = clientes.find((c) => c.id === sel)

  useEffect(() => {
    if (!sel) return
    setLista([]); setErro(''); setPronto(false)
    inspecoesDoCliente(sel).then(setLista).catch(() => setErro('Não consegui carregar os relatórios deste cliente.')).finally(() => setPronto(true))
  }, [sel])

  const imprimir = () => window.print()
  const baixarTudo = () => lista.forEach((i) => { if (i.pdf) window.open(i.pdf, '_blank', 'noopener') })
  const baixarResumo = () => {
    const linhas = lista.map((i) => `${i.dia} · ${i.unidade} · ${i.status || 'sem status'} · péssimos: ${i.pessimos} · regulares: ${i.regulares}${i.resumo?.nivel ? ' · nível: ' + i.resumo.nivel : ''}`)
    const blob = new Blob([`Resumo · ${cli?.nome ?? ''}\n\n${linhas.join('\n')}\n`], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `resumo-${sel}.txt`; a.click()
  }

  return (
    <section className="relatorios">
      <h2>Relatórios</h2>
      <p className="dica">Escolha o cliente. Cada secretaria ou setor baixa separado, sem juntar tudo num arquivo só.</p>
      <select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Cliente">
        <option value="">Escolha um cliente…</option>
        {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
      {erro && <p className="erro">{erro}</p>}
      {cli && (
        <>
          <div className="acoes-rel">
            <button onClick={baixarTudo} disabled={!lista.length}>Baixar tudo (PDF)</button>
            <button onClick={baixarResumo} disabled={!lista.length}>Baixar resumo</button>
            <button onClick={imprimir}>Imprimir</button>
          </div>
          {!pronto && <p className="dica">Carregando…</p>}
          {pronto && !erro && !lista.length && <p className="dica">Nenhuma inspeção registrada para {cli.nome} até agora. Não há dados para o relatório neste período.</p>}
          <ul>
            {lista.map((i) => (
              <li key={i.id}>
                <b>{i.unidade}</b> · {i.dia} · péssimos: {i.pessimos}
                {i.pdf ? <a href={i.pdf} target="_blank" rel="noopener noreferrer"> 📄 PDF</a> : <small> sem PDF</small>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
