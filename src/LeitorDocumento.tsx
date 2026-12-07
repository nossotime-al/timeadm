import { useState } from 'react'
import { get, ref, update } from 'firebase/database'
import { chamar, fotoLeve, paraB64, type Anexo } from './Assistente'
import { cancelou, pedirSenha } from './PedirSenha'
import { NIVEIS_CONVITE, criarConvite, criarSetorNT, db, limpo, setoresNT, traduzirErro, type Cliente } from './lib'

/*
 * IA Extra 3 (PDF dos 77): leitor inteligente de documentos. O ADM sobe ofício, PDF escaneado, planilha, foto ou recorte do
 * Diário Oficial; o assistente tira escolas/unidades e servidores; a tabela mostra tudo para conferir e editar; 1 toque confirma.
 * Unidades: entram em orgaos/{cliente}/unidades (não duplica por código nem por nome; nada que existe muda).
 * Servidores: viram convites de Servidor(a) no setor lido (setor novo é criado), um link por pessoa.
 */
type Un = { ok: boolean; nome: string; codigo: string; tipo: string; endereco: string; bairro: string; regional: string; telefone: string; gestor: string }
type Sv = { ok: boolean; nome: string; email: string; whatsapp: string; cargo: string; setor: string }
type Link = { nome: string; whatsapp: string; link: string }
const sem = (t = '') => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const cod = (c = '') => c.replace(/\D/g, '')

export function LeitorDocumento({ c }: { c: Cliente }) {
  const [uns, setUns] = useState<Un[]>([])
  const [svs, setSvs] = useState<Sv[]>([])
  const [texto, setTexto] = useState('')
  const [colado, setColado] = useState('')
  const [lendo, setLendo] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [links, setLinks] = useState<Link[]>([])
  const nt = Boolean(c.modulos.nosso_time) && !c.gabinete
  const op = Boolean(c.modulos.inspecao || c.modulos.chamados)

  async function ler(f?: File) {
    setErro(''); setOk(''); setLinks([]); setLendo(true)
    try {
      const anexos: Anexo[] = f ? [f.type === 'application/pdf' ? { mime: 'application/pdf', b64: await paraB64(f), nome: f.name } : await fotoLeve(f)] : []
      const j = await chamar({ tipo: 'documento', secretaria: c.nome, mensagem: { papel: 'user', texto: colado.trim() || 'Leia o documento anexo.', anexos } })
      setTexto(String(j.texto || ''))
      setUns(((j.unidades as Omit<Un, 'ok'>[]) ?? []).map((x) => ({ ...x, ok: true })))
      setSvs(((j.servidores as Omit<Sv, 'ok'>[]) ?? []).map((x) => ({ ...x, ok: true })))
    } catch (x) { setErro(traduzirErro(x)) } finally { setLendo(false) }
  }

  async function confirmar() {
    const u = op ? uns.filter((x) => x.ok && x.nome.trim()) : []
    const s = nt ? svs.filter((x) => x.ok && x.nome.trim()) : []
    if (!u.length && !s.length) return setErro('Marque pelo menos uma linha.')
    setErro(''); setOk('')
    try { await pedirSenha(`Somar ${u.length} unidade(s) e gerar ${s.length} convite(s) em ${c.nome}.`) } catch (x) { if (!cancelou(x)) setErro(traduzirErro(x)); return }
    setOcupado(true)
    try {
      let somadas = 0, repetidas = 0
      if (u.length) {
        const v = (await get(ref(db, `orgaos/${c.id}/unidades`))).val() || {}
        const agora = (Array.isArray(v) ? v : Object.values(v)).filter(Boolean) as { id: number; name?: string; cnes?: string }[]
        const codigos = new Set(agora.map((x) => cod(x.cnes)).filter(Boolean)), nomes = new Set(agora.map((x) => sem(x.name)))
        let id = Math.max(0, ...agora.map((x) => Number(x.id) || 0))
        const mud: Record<string, unknown> = {}
        for (const x of u) {
          if ((cod(x.codigo) && codigos.has(cod(x.codigo))) || nomes.has(sem(x.nome))) { repetidas++; continue }
          id++; somadas++; codigos.add(cod(x.codigo)); nomes.add(sem(x.nome))
          mud[String(id)] = limpo({ id, name: x.nome.trim(), district: x.bairro || '', kind: x.tipo || '', address: x.endereco || '', cnes: cod(x.codigo), status: '', fone: x.telefone || undefined, referencia: [x.regional && `Regional: ${x.regional}`, x.gestor && `Gestor(a): ${x.gestor}`].filter(Boolean).join(' · ') || undefined, origem: 'pdf' })
        }
        if (somadas) await update(ref(db, `orgaos/${c.id}/unidades`), mud)
      }
      const feitos: Link[] = []
      if (s.length) {
        const nivel = NIVEIS_CONVITE.nt.find((n) => n.dados.tipo === 'setor')!
        const setores = await setoresNT(c, true)
        for (const x of s) {
          let sid = ''
          if (x.setor.trim().length > 1) { const ja = setores.find((y) => sem(y.nome) === sem(x.setor)); sid = ja ? ja.id : (await criarSetorNT(c, x.setor)).id; if (!ja) setores.push({ id: sid, nome: x.setor, ativo: true }) }
          const link = await criarConvite(c, 'nt', { ...nivel, dados: { ...nivel.dados, ...(sid ? { setor_id: sid } : { sem_setor: true }) } }, x.nome.trim(), 72)
          feitos.push({ nome: x.nome.trim(), whatsapp: x.whatsapp.replace(/\D/g, ''), link })
        }
      }
      setLinks(feitos); setUns([]); setSvs([]); setColado('')
      setOk(`${somadas} unidade(s) somadas${repetidas ? `, ${repetidas} já existiam e ficaram como estavam` : ''}. ${feitos.length} convite(s) gerados (valem 72 h, uso único).`)
    } catch (x) { setErro(traduzirErro(x)) } finally { setOcupado(false) }
  }

  const campoU = (i: number, k: keyof Un, v: string | boolean) => setUns(uns.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const campoS = (i: number, k: keyof Sv, v: string | boolean) => setSvs(svs.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  return (
    <div className="sub ld">
      <p className="dica">Suba um ofício, PDF (mesmo escaneado), foto, planilha salva em PDF ou recorte do Diário Oficial, ou cole a lista. O assistente tira {op ? 'escolas e unidades' : ''}{op && nt ? ' e ' : ''}{nt ? 'servidores' : ''} e mostra a tabela para você conferir. Nada é gravado sem a senha.</p>
      <textarea rows={3} value={colado} onChange={(e) => setColado(e.target.value)} placeholder="Cole aqui a lista (opcional)" />
      <div className="linha">
        <label className="botao primario">{lendo ? 'Lendo…' : 'Escolher documento'}<input hidden type="file" accept="application/pdf,image/*" disabled={lendo} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void ler(f) }} /></label>
        <button disabled={lendo || colado.trim().length < 5} onClick={() => void ler()}>Ler o texto colado</button>
      </div>
      {texto && <p className="ok-txt">{texto}</p>}
      {op && uns.length > 0 && <>
        <p className="rot">Unidades ({uns.filter((x) => x.ok).length} de {uns.length})</p>
        <div className="ld-tabela"><table><thead><tr><th></th><th>Nome</th><th>Código</th><th>Bairro</th><th>Endereço</th><th>Regional</th><th>Telefone</th><th>Gestor(a)</th></tr></thead><tbody>
          {uns.map((x, i) => <tr key={i} className={x.ok ? '' : 'off'}>
            <td><input type="checkbox" checked={x.ok} onChange={(e) => campoU(i, 'ok', e.target.checked)} /></td>
            {(['nome', 'codigo', 'bairro', 'endereco', 'regional', 'telefone', 'gestor'] as const).map((k) => <td key={k}><input value={x[k]} onChange={(e) => campoU(i, k, e.target.value)} /></td>)}
          </tr>)}
        </tbody></table></div>
      </>}
      {nt && svs.length > 0 && <>
        <p className="rot">Servidores ({svs.filter((x) => x.ok).length} de {svs.length}) · cada um recebe um convite de Servidor(a) no setor</p>
        <div className="ld-tabela"><table><thead><tr><th></th><th>Nome</th><th>Setor</th><th>Cargo</th><th>WhatsApp</th><th>E-mail</th></tr></thead><tbody>
          {svs.map((x, i) => <tr key={i} className={x.ok ? '' : 'off'}>
            <td><input type="checkbox" checked={x.ok} onChange={(e) => campoS(i, 'ok', e.target.checked)} /></td>
            {(['nome', 'setor', 'cargo', 'whatsapp', 'email'] as const).map((k) => <td key={k}><input value={x[k]} onChange={(e) => campoS(i, k, e.target.value)} /></td>)}
          </tr>)}
        </tbody></table></div>
      </>}
      {(uns.length > 0 || svs.length > 0) && <button className="primario" disabled={ocupado} onClick={() => void confirmar()}>{ocupado ? 'Gravando…' : 'Confirmar tudo'}</button>}
      {erro && <p className="erro">{erro}</p>}
      {ok && <p className="ok-txt">{ok}</p>}
      {links.map((l) => (
        <div key={l.link} className="linha-conv">
          <span><b>{l.nome}</b></span>
          <span className="linha">
            <button className="quieto" onClick={() => void navigator.clipboard?.writeText(l.link)}>Copiar link</button>
            <a className="botao quieto" href={`https://wa.me/${l.whatsapp ? '55' + l.whatsapp.replace(/^55/, '') : ''}?text=${encodeURIComponent(`Olá, ${l.nome}! Seu acesso ao Nosso Time (Servidor(a)) está pronto. O link vale 72 horas e só funciona uma vez:\n${l.link}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </span>
        </div>
      ))}
    </div>
  )
}
