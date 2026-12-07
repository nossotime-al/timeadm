import { useEffect, useState } from 'react'
import { chamar, fotoLeve, paraB64, type Anexo } from './Assistente'
import { cancelou, pedirSenha } from './PedirSenha'
import { auth, ehDono, salvarSetoresNT, setoresNT, traduzirErro, type Cliente } from './lib'

/*
 * B3-13 (PDF dos 77): setores da secretaria no Nosso Time. Tudo editável: renomear, ligar/desligar, somar e apagar.
 * O organograma (PDF ou foto) é lido pelo assistente: os setores achados entram DESLIGADOS até o ADM marcar.
 * Setor desligado não aparece no convite nem no cadastro; quem já está nele continua.
 */
type S = { id?: string; nome: string; ativo: boolean }
export function SetoresCliente({ c }: { c: Cliente }) {
  const [l, setL] = useState<S[] | null>(null)
  const [orig, setOrig] = useState<string>('')
  const [apagar, setApagar] = useState<string[]>([])
  const [novo, setNovo] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [lendo, setLendo] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  async function carregar() {
    const x = await setoresNT(c, true)
    setL(x); setOrig(JSON.stringify(x)); setApagar([])
  }
  useEffect(() => { void carregar().catch((x) => setErro(traduzirErro(x))) }, [c.id])
  if (!l) return <div className="sub"><p className="dica">Carregando setores…</p>{erro && <p className="erro">{erro}</p>}</div>
  const mudou = JSON.stringify(l) !== orig || apagar.length > 0
  const somar = (nomes: string[], ativo: boolean) => setL((a) => {
    const b = [...(a ?? [])]
    for (const n of nomes) { const t = n.trim(); if (t.length > 1 && !b.some((x) => x.nome.toLowerCase() === t.toLowerCase())) b.push({ nome: t, ativo }) }
    return b
  })
  async function lerOrganograma(f: File) {
    setErro(''); setOk(''); setLendo(true)
    try {
      const a: Anexo = f.type === 'application/pdf' ? { mime: 'application/pdf', b64: await paraB64(f), nome: f.name } : await fotoLeve(f)
      const j = await chamar({ tipo: 'setores', secretaria: c.nome, mensagem: { papel: 'user', texto: `Organograma da ${c.nome}. Liste os setores.`, anexos: [a] } })
      const achados = (j.setores as string[] | undefined) ?? []
      somar(achados, false)
      setOk(`${String(j.texto || '')} ${achados.length} setores lidos. Eles entram desligados: marque os que ficam ativos e salve.`)
    } catch (x) { setErro(traduzirErro(x)) } finally { setLendo(false) }
  }
  async function salvar() {
    setErro(''); setOk('')
    try { await pedirSenha(`Salvar os setores de ${c.nome}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    try { await salvarSetoresNT(c, l!, apagar); await carregar(); setOk('Setores salvos.') } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
  }
  const ativos = l.filter((x) => x.ativo).length
  return (
    <div className="sub nc-setores">
      <p className="rot">Setores no Nosso Time ({ativos} ativos de {l.length})</p>
      <p className="dica">Desligado não aparece no convite nem no cadastro; quem já está nele continua. Nada muda até você salvar com a senha.</p>
      {ehDono(auth.currentUser) && (
        <label className="botao">{lendo ? 'Lendo o organograma…' : 'Ler organograma (PDF ou foto)'}<input hidden type="file" accept="application/pdf,image/*" disabled={lendo} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void lerOrganograma(f) }} /></label>
      )}
      {l.length > 1 && <div className="linha"><button className="quieto" onClick={() => setL(l.map((x) => ({ ...x, ativo: true })))}>Ligar todos</button><button className="quieto" onClick={() => setL(l.map((x) => ({ ...x, ativo: false })))}>Desligar todos</button></div>}
      {l.map((s, i) => (
        <label key={(s.id ?? 'n') + i} className="interruptor">
          <input type="checkbox" checked={s.ativo} onChange={(e) => setL(l.map((x, j) => (j === i ? { ...x, ativo: e.target.checked } : x)))} />
          <input value={s.nome} onChange={(e) => setL(l.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} />
          <button type="button" className="quieto" aria-label={'Apagar ' + s.nome} onClick={() => { if (s.id) setApagar([...apagar, s.id]); setL(l.filter((_, j) => j !== i)) }}>✕</button>
        </label>
      ))}
      <div className="ar-somar"><input value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); somar([novo], true); setNovo('') } }} placeholder="Novo setor" /><button type="button" onClick={() => { somar([novo], true); setNovo('') }}>Adicionar</button></div>
      {erro && <p className="erro">{erro}</p>}
      {ok && <p className="ok-txt">{ok}</p>}
      <div className="linha"><button className="primario" disabled={ocupado || !mudou} onClick={() => void salvar()}>{ocupado ? 'Salvando…' : 'Salvar setores'}</button>{mudou && <button className="quieto" onClick={() => void carregar()}>Desfazer</button>}</div>
    </div>
  )
}
