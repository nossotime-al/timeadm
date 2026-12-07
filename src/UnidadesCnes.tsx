import { cancelou, pedirSenha } from './PedirSenha'
import { useEffect, useState } from 'react'
import { get, onValue, ref, update } from 'firebase/database'
import { db, instituicaoDe, limpo, type Cliente } from './lib'

/*
 * B1-08: unidades de saúde do CNES entram na lista de inspeção do Time Operação (orgaos/{cliente}/unidades).
 * O robô da coleta (functions/cnes.js no repo nossotime) guarda a rede da cidade em
 * instituicoes_extensoes/{inst}/indicadores/cnes. Aqui o ADM confere e confirma.
 * Regras: nada que já existe é apagado nem mudado; não duplica (mesmo código CNES, ou mesmo nome);
 * unidade nova ganha origem "cnes".
 */
type UnidadeCnes = { cnes: string; nome: string; tipo: string; endereco?: string; bairro?: string; fone?: string }
type UnidadeOp = { id: number; name?: string; cnes?: string; arquivada?: boolean }

const sem = (t = '') => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  .replace(/\b(unidade|de|da|do|saude|ubs|usf|us|basica|familia|posto|centro|ds|ii|i)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
const codigo = (c?: string) => (c || '').replace(/\D/g, '').padStart(7, '0')

/** Cliente de Saúde: área marcada no Time Operação ou "saúde" no nome. */
export function ehClienteSaude(c: Cliente, area?: string | null) {
  return area === 'saude' || /sa[uú]de|\bsms\b|sesau|semsa/i.test(c.nome)
}

export function UnidadesCnes({ c }: { c: Cliente }) {
  const [cnes, setCnes] = useState<{ unidades?: Record<string, UnidadeCnes>; coletado_em?: number; rede?: string } | null | undefined>(undefined)
  const [ja, setJa] = useState<UnidadeOp[] | null>(null)
  const [marcadas, setMarcadas] = useState<Record<string, boolean>>({})
  const [busca, setBusca] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  useEffect(() => onValue(ref(db, `instituicoes_extensoes/${instituicaoDe(c)}/indicadores/cnes`), (s) => setCnes(s.val()), () => setCnes(null)), [c])
  useEffect(() => onValue(ref(db, `orgaos/${c.id}/unidades`), (s) => {
    const v = s.val() || {}
    setJa((Array.isArray(v) ? v : Object.values(v)).filter(Boolean) as UnidadeOp[])
  }, () => setJa([])), [c])

  if (cnes === undefined || ja === null) return <div className="sub"><p className="dica">Carregando…</p></div>
  const lista = Object.values(cnes?.unidades ?? {})
  if (!lista.length) return <div className="sub"><p className="dica">A lista do CNES aparece depois da primeira coleta automática (uma vez por semana). Depois disso, as unidades que faltam aparecem aqui para você confirmar.</p></div>

  const codigos = new Set(ja.map((u) => codigo(u.cnes)).filter((x) => x !== '0000000'))
  const nomes = new Map(ja.map((u) => [sem(u.name), u]))
  const comCodigo = lista.filter((u) => codigos.has(codigo(u.cnes)))
  const faltam = lista.filter((u) => !codigos.has(codigo(u.cnes)))
  const parece = (u: UnidadeCnes) => { const n = sem(u.nome); return n.length > 3 ? nomes.get(n) : undefined }
  const marcada = (u: UnidadeCnes) => marcadas[u.cnes] ?? !parece(u)
  const b = sem(busca)
  const visiveis = faltam.filter((u) => !b || sem(`${u.nome} ${u.bairro ?? ''} ${u.tipo}`).includes(b) || u.cnes.includes(busca.trim()))
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))
  const escolhidas = faltam.filter(marcada)

  async function adicionar() {
    try { await pedirSenha(`Somar unidades do CNES em ${c.nome}.`) } catch (x) { if (!cancelou(x)) setAviso((x as Error).message); return }
    setOcupado(true); setAviso('')
    try {
      // lê de novo na hora de gravar: outro ADM pode ter somado unidades enquanto esta tela estava aberta
      const v = (await get(ref(db, `orgaos/${c.id}/unidades`))).val() || {}
      const agora = (Array.isArray(v) ? v : Object.values(v)).filter(Boolean) as UnidadeOp[]
      const tem = new Set(agora.map((u) => codigo(u.cnes)))
      let id = Math.max(0, ...agora.map((u) => Number(u.id) || 0))
      const mud: Record<string, unknown> = {}
      for (const u of escolhidas) {
        if (tem.has(codigo(u.cnes))) continue
        id++
        mud[String(id)] = limpo({ id, name: u.nome, district: u.bairro || '', kind: u.tipo, address: u.endereco || '', cnes: codigo(u.cnes), status: '', fone: u.fone || undefined, origem: 'cnes' })
      }
      const n = Object.keys(mud).length
      if (!n) { setAviso('Nenhuma unidade nova para somar.'); return }
      await update(ref(db, `orgaos/${c.id}/unidades`), mud)
      setMarcadas({})
      setAviso(`${n} unidade(s) somadas à inspeção. As que já existiam não mudaram.`)
    } catch (e) { setAviso('Não deu para salvar: ' + ((e as Error).message || e)) } finally { setOcupado(false) }
  }

  return (
    <div className="sub cnes-sub">
      <p className="dica">Rede {cnes?.rede || 'municipal'} no CNES: <b>{lista.length}</b> unidades. Já na inspeção: <b>{comCodigo.length}</b> pelo código CNES. Faltam: <b>{faltam.length}</b>.</p>
      {faltam.length > 0 && <>
        <p className="dica">Marque as que devem entrar na inspeção. As que têm o mesmo nome de uma unidade que já existe vêm desmarcadas (confira antes).</p>
        <input placeholder="Buscar unidade, bairro ou código CNES" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="chips">
          <button className="chip" onClick={() => setMarcadas(Object.fromEntries(faltam.map((u) => [u.cnes, true])))}>Marcar todas</button>
          <button className="chip" onClick={() => setMarcadas(Object.fromEntries(faltam.map((u) => [u.cnes, false])))}>Desmarcar todas</button>
        </div>
        <div className="cnes-lista">
          {visiveis.map((u) => {
            const p = parece(u)
            return (
              <label key={u.cnes} className="cnes-item">
                <input type="checkbox" checked={marcada(u)} onChange={(e) => setMarcadas({ ...marcadas, [u.cnes]: e.target.checked })} />
                <span><b>{u.nome}</b><small>{u.tipo} · CNES {u.cnes}{u.bairro ? ` · ${u.bairro}` : ''}</small>{p && <small className="cnes-parece">Parece já existir: {p.name}</small>}</span>
              </label>
            )
          })}
        </div>
        <button className="primario" disabled={ocupado || !escolhidas.length} onClick={() => void adicionar()}>{ocupado ? 'Somando…' : `Somar ${escolhidas.length} à inspeção`}</button>
      </>}
      {aviso && <p className="dica">{aviso}</p>}
      <p className="dica">Nada que já existe é apagado nem mudado. Lista do CNES de {cnes?.coletado_em ? new Date(cnes.coletado_em).toLocaleDateString('pt-BR') : '-'}.</p>
    </div>
  )
}
