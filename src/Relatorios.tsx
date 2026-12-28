import { Ic } from './icones'
import { useEffect, useMemo, useState } from 'react'
import { inspecaoParaPdf, inspecoesDoCliente, motivoDoErro, renovarLogin, type InspecaoOp } from './lib'
import type { Cliente } from './lib'
import { appDoIphone, cartaoArquivoPronto } from './entregarArquivo'

/*
 * Aba Relatórios do Time ADM (item 05; refeita no B2-01).
 * Antes ela só listava o PDF que o inspetor enviou pelo celular. Agora:
 *  1. "Gerar PDF" monta o relatório na hora, no mesmo modelo do Time em Campo, com as fotos da nuvem;
 *  2. quando a leitura falha, mostra o motivo e "Tentar de novo" (renova o login);
 *  3. "Baixar tudo" baixa um PDF por inspeção, um depois do outro, sem abrir abas (nada junta num arquivo só);
 *  4. filtro de período e inspeções agrupadas por unidade.
 */
type Periodo = 7 | 30 | 90 | 0
const PERIODOS: { p: Periodo; t: string }[] = [{ p: 7, t: '7 dias' }, { p: 30, t: '30 dias' }, { p: 90, t: '90 dias' }, { p: 0, t: 'Tudo' }]
const dataBR = (d: string) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : d || 'sem data')
/**
 * PDF já enviado (link do Storage): baixa como arquivo. Se o Storage não deixar ler daqui (CORS do bucket ainda
 * não configurado), abre o link, que funciona sempre, mas só quando foi um toque direto (abrir = true).
 */
async function baixarLink(url: string, nome: string, abrir = true): Promise<boolean> {
  try {
    const r = await fetch(url)
    if (!r.ok) throw new Error(String(r.status))
    salvar(await r.blob(), nome)
    return true
  } catch {
    if (!abrir) return false
    window.open(url, '_blank', 'noopener')
    return true
  }
}
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/** Baixa o arquivo. No iPhone com o Time ADM instalado na tela inicial o download por link não faz nada:
 *  lá aparece o cartão "Seu arquivo está pronto" e o toque abre o Compartilhar (trava: travas/relatorios.trava.mjs). */
export function salvar(blob: Blob, nome: string) {
  if (appDoIphone()) { cartaoArquivoPronto(blob, nome); return }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = nome; a.rel = 'noopener'
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 120_000)
}
/** "Imprimir lista": só a lista de relatórios vai para a folha, sem menu, botões e topo do Time ADM. */
function imprimirLista() {
  document.body.classList.add('imprimir-relatorios')
  const tirar = () => { document.body.classList.remove('imprimir-relatorios'); removeEventListener('afterprint', tirar) }
  addEventListener('afterprint', tirar)
  window.print()
  setTimeout(tirar, 1000)
}

export function Relatorios({ clientes }: { clientes: Cliente[] }) {
  const [sel, setSel] = useState<string>('')
  const [lista, setLista] = useState<InspecaoOp[]>([])
  const [erro, setErro] = useState('')
  const [pronto, setPronto] = useState(false)
  const [periodo, setPeriodo] = useState<Periodo>(30)
  const [gerando, setGerando] = useState<Record<string, string>>({})
  const [aviso, setAviso] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const cli = clientes.find((c) => c.id === sel)

  useEffect(() => {
    if (!sel) return
    let vivo = true
    setLista([]); setErro(''); setPronto(false); setAviso('')
    inspecoesDoCliente(sel)
      .then((l) => { if (vivo) setLista(l) })
      .catch((e) => { if (vivo) setErro(motivoDoErro(e)) })
      .finally(() => { if (vivo) setPronto(true) })
    return () => { vivo = false }
  }, [sel, tentativa])

  const tentarDeNovo = async () => { await renovarLogin().catch(() => undefined); setTentativa((t) => t + 1) }

  const desde = periodo ? new Date(Date.now() - periodo * 864e5).toISOString().slice(0, 10) : ''
  const filtradas = useMemo(() => lista.filter((i) => !desde || i.dia >= desde), [lista, desde])
  const grupos = useMemo(() => {
    const m = new Map<string, InspecaoOp[]>()
    for (const i of filtradas) m.set(i.unidade, [...(m.get(i.unidade) ?? []), i])
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
  }, [filtradas])

  /** Monta o PDF da inspeção no navegador. Devolve quantas fotos não puderam ser baixadas. */
  const gerarPdf = async (i: InspecaoOp): Promise<{ blob: Blob; nome: string; faltaram: number }> => {
    const [{ gerarPdf: montar }, { definirCliente }, { definirArea }] = await Promise.all([import('./pdfInspecao/pdf'), import('./pdfInspecao/config'), import('./pdfInspecao/termos')])
    const { v, unidade, config } = await inspecaoParaPdf(sel, i.id)
    definirCliente({ nome: config.nome || cli?.nome || sel, prefeitura: config.orgao || cli?.prefeitura, vinculo: config.vinculo, cidade: config.cidade, uf: config.uf, area: config.area, logo_url: config.logo_url || cli?.logo_url })
    definirArea(config.area || (/saude|saúde/i.test(config.nome || cli?.nome || '') ? 'saude' : ''))
    const r = await montar(v as never, unidade as never)
    return { blob: new Blob([r.bytes as BlobPart], { type: 'application/pdf' }), nome: r.nome, faltaram: r.fotosSemArquivo }
  }

  const gerarUm = async (i: InspecaoOp) => {
    setGerando((g) => ({ ...g, [i.id]: 'gerando…' })); setAviso('')
    try {
      const r = await gerarPdf(i)
      salvar(r.blob, r.nome)
      if (r.faltaram) setAviso(`PDF de ${i.unidade} baixado, mas ${r.faltaram} foto(s) não puderam ser baixadas da nuvem e ficaram de fora.`)
      setGerando((g) => ({ ...g, [i.id]: 'baixado' }))
    } catch (e) {
      // sem os dados completos (inspeção antiga compactada), usa o PDF que o inspetor enviou
      if (i.pdf && await baixarLink(i.pdf, `Relatorio ${i.unidade} ${i.dia}.pdf`)) { setGerando((g) => ({ ...g, [i.id]: 'baixado' })); return }
      setGerando((g) => ({ ...g, [i.id]: '' }))
      setAviso(`Não deu para gerar o PDF de ${i.unidade}: ${motivoDoErro(e)}`)
    }
  }

  const baixarTudo = async () => {
    setAviso('')
    let ok = 0, falhas = 0, fotos = 0
    for (const i of filtradas) {
      setGerando((g) => ({ ...g, [i.id]: 'na fila…' }))
    }
    for (const i of filtradas) {
      setGerando((g) => ({ ...g, [i.id]: 'gerando…' }))
      try {
        const r = await gerarPdf(i)
        salvar(r.blob, r.nome); ok++; fotos += r.faltaram
        setGerando((g) => ({ ...g, [i.id]: 'baixado' }))
      } catch {
        if (i.pdf && await baixarLink(i.pdf, `Relatorio ${i.unidade} ${i.dia}.pdf`, false)) { ok++; setGerando((g) => ({ ...g, [i.id]: 'baixado' })); await espera(700); continue }
        falhas++
        setGerando((g) => ({ ...g, [i.id]: 'falhou' }))
      }
      await espera(700) // o navegador aceita vários downloads seguidos quando há um intervalo
    }
    setAviso(`${ok} PDF(s) baixado(s)${falhas ? `, ${falhas} com falha` : ''}${fotos ? `; ${fotos} foto(s) não vieram da nuvem` : ''}. Se o navegador perguntar, permita vários downloads.`)
  }

  const baixarResumo = () => {
    const linhas = filtradas.map((i) => `${dataBR(i.dia)} · ${i.unidade} · ${i.status || 'sem status'} · péssimos: ${i.pessimos} · regulares: ${i.regulares}${i.resumo?.nivel ? ' · nível: ' + i.resumo.nivel : ''}`)
    const per = PERIODOS.find((x) => x.p === periodo)!.t
    salvar(new Blob([`Resumo · ${cli?.nome ?? ''} · ${periodo ? 'últimos ' + per : 'todo o período'}\n\n${linhas.join('\n')}\n`], { type: 'text/plain;charset=utf-8' }), `resumo-${sel}.txt`)
  }

  return (
    <section className="relatorios">
      <div className="ar-cab"><span className="ar-cab-ic" aria-hidden="true"><Ic n="doc" t={20} /></span><div className="ar-cab-txt"><p className="ar-cap">Inspeções em PDF</p><h2>Relatórios</h2></div></div>
      <p className="dica">Escolha o cliente. Cada inspeção vira um PDF separado, no mesmo modelo do Time em Campo, com as fotos.</p>
      <select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Cliente">
        <option value="">Escolha um cliente…</option>
        {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
      {erro && (
        <div className="rel-erro" role="alert">
          <p>{erro}</p>
          <button onClick={() => void tentarDeNovo()}>Tentar de novo</button>
        </div>
      )}
      {cli && !erro && (
        <>
          <div className="rel-periodo chips filtros" role="group" aria-label="Período">
            {PERIODOS.map((x) => <button key={x.p} aria-pressed={periodo === x.p} className={'chip' + (periodo === x.p ? ' on' : '')} onClick={() => setPeriodo(x.p)}>{x.t}</button>)}
          </div>
          <div className="acoes-rel">
            <button className="primario" onClick={() => void baixarTudo()} disabled={!filtradas.length}><Ic n="doc" t={18} />Baixar tudo ({filtradas.length} PDF)</button>
            <button onClick={baixarResumo} disabled={!filtradas.length}>Baixar resumo</button>
            <button onClick={imprimirLista}>Imprimir lista</button>
          </div>
          {aviso && <p className="rel-aviso">{aviso}</p>}
          {!pronto && <p className="dica">Carregando…</p>}
          {pronto && !lista.length && <p className="dica">Nenhuma inspeção registrada para {cli.nome} até agora.</p>}
          {pronto && !!lista.length && !filtradas.length && <p className="dica">Nenhuma inspeção neste período. Escolha um período maior.</p>}
          {grupos.map(([unidade, itens]) => (
            <div key={unidade} className="rel-grupo">
              <h3><span className="li-ic ci" aria-hidden="true"><Ic n="school" t={16} /></span>{unidade} <small>{itens.length} inspeç{itens.length === 1 ? 'ão' : 'ões'}</small></h3>
              <ul>
                {itens.map((i) => (
                  <li key={i.id}>
                    <span className="rel-info">
                      <b>{dataBR(i.dia)}</b>
                      <small>{i.inspetor || 'sem vistoriador'} · {i.ambientes} ambientes · péssimos: {i.pessimos} · regulares: {i.regulares}{i.status === 'draft' ? ' · rascunho' : ''}</small>
                    </span>
                    <span className="rel-botoes">
                      {gerando[i.id] && <small className={'rel-st' + (gerando[i.id] === 'falhou' ? ' ruim' : '')}>{gerando[i.id]}</small>}
                      <button onClick={() => void gerarUm(i)} disabled={gerando[i.id] === 'gerando…'}>Gerar PDF</button>
                      {i.pdf && <button className="sec" onClick={() => void baixarLink(i.pdf!, `Relatorio ${i.unidade} ${i.dia}.pdf`)}>PDF enviado</button>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
