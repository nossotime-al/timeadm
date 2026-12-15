/**
 * Suporte no Time ADM (pedido do dono 30/11): chegam aqui as conversas de todos os perfis
 * (Nosso Time, Time em Campo). Fica tudo atrás de UM botão com contador; a lista só abre ao tocar.
 * Ordem: precisam de resposta primeiro, depois abertas; encerradas recolhidas.
 */
import { useEffect, useMemo, useState } from 'react'
import { onValue, push, ref, set, update } from 'firebase/database'
import { getDownloadURL, ref as sref } from 'firebase/storage'
import { auth, db, storage } from './lib'
import { Ic } from './icones'
import { BotoesLigar, CamadaChamada } from './chamada/Chamada'
import { ligarChamadas } from './chamada/app'
import './chamada/chamada.css'

type Chamado = {
  de: string; de_nome: string; app: string; orgao: string; assunto: string
  status: 'aberto' | 'fechado'; criado_em: number; atualizado_em: number; ultimo_autor: 'usuario' | 'adm'; lido_adm: boolean
}
type Msg = { id: string; autor: 'usuario' | 'adm'; texto: string; em: number; print?: string }
type Linha = Chamado & { uid: string }

const precisa = (c: Chamado) => c.status === 'aberto' && c.ultimo_autor === 'usuario' && !c.lido_adm
const tempo = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return 'agora'
  if (m < 60) return `${m} min`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h` : new Date(t).toLocaleDateString('pt-BR')
}

/** Botão no cabeçalho: só mostra o número de conversas que esperam resposta. */
export function BotaoSuporte() {
  const [linhas, setLinhas] = useState<Linha[] | null>(null)
  const [aberto, setAberto] = useState(false)
  useEffect(() => onValue(ref(db, 'suporte'), (s) => {
    const v = (s.val() ?? {}) as Record<string, Chamado>
    setLinhas(Object.entries(v).map(([uid, c]) => ({ ...c, uid })))
  }), [])
  const esperam = useMemo(() => (linhas ?? []).filter(precisa).length, [linhas])
  // dono 13/12: as chamadas do suporte tocam para a equipe do Time ADM em qualquer tela; quem atende primeiro fica com ela
  useEffect(() => ligarChamadas(auth.currentUser?.displayName?.trim() || 'Time ADM'), [])
  return (
    <>
      <CamadaChamada equipeAdm />
      <button className="quieto btn-suporte" title="Suporte" aria-label={`Suporte${esperam ? `, ${esperam} esperando resposta` : ''}`} onClick={() => setAberto(true)}>
        <Ic n="chat" /><span className="rotulo-suporte"> Suporte</span>{esperam > 0 && <b className="suporte-contador">{esperam}</b>}
      </button>
      {aberto && <PainelSuporte linhas={linhas} fechar={() => setAberto(false)} />}
    </>
  )
}

function PainelSuporte({ linhas, fechar }: { linhas: Linha[] | null; fechar: () => void }) {
  const [uid, setUid] = useState<string | null>(null)
  const lista = linhas ?? []
  const abertas = lista.filter((c) => c.status === 'aberto').sort((a, b) => Number(precisa(b)) - Number(precisa(a)) || b.atualizado_em - a.atualizado_em)
  const encerradas = lista.filter((c) => c.status === 'fechado').sort((a, b) => b.atualizado_em - a.atualizado_em)
  // agrupa por órgão para não virar uma lista só
  const grupos = useMemo(() => {
    const m = new Map<string, Linha[]>()
    for (const c of abertas) m.set(`${c.app} · ${c.orgao}`, [...(m.get(`${c.app} · ${c.orgao}`) ?? []), c])
    return [...m.entries()]
  }, [abertas])
  const atual = uid ? lista.find((c) => c.uid === uid) : undefined
  return (
    <div className="suporte-fundo" onClick={fechar}>
      <aside className="suporte-painel adm" role="dialog" aria-label="Suporte" onClick={(e) => e.stopPropagation()}>
        <div className="suporte-topo">
          {uid ? <button className="quieto" onClick={() => setUid(null)}>‹ Lista</button> : <b>💬 Suporte</b>}
          {/* dono 13/12: ligar para o cliente por voz ou vídeo e pedir para ver a tela dele */}
          {uid && atual && <BotoesLigar className="ch-no-topo" destino={{ origem: 'suporte', para: uid, nome: atual.de_nome || 'Cliente' }} />}
          <button className="quieto" aria-label="Fechar" onClick={fechar}>✕</button>
        </div>
        {!uid && linhas === null && <p className="dica">Carregando…</p>}
        {!uid && linhas && lista.length === 0 && <p className="dica">Nenhuma conversa ainda.</p>}
        {!uid && grupos.map(([nome, itens]) => (
          <section key={nome} className="suporte-grupo">
            <h3>{nome}</h3>
            {itens.map((c) => <Cartao key={c.uid} c={c} abrir={() => setUid(c.uid)} />)}
          </section>
        ))}
        {!uid && encerradas.length > 0 && (
          <details className="suporte-grupo">
            <summary>Encerradas ({encerradas.length})</summary>
            {encerradas.map((c) => <Cartao key={c.uid} c={c} abrir={() => setUid(c.uid)} />)}
          </details>
        )}
        {uid && atual && <Conversa uid={uid} c={atual} />}
      </aside>
    </div>
  )
}

function Cartao({ c, abrir }: { c: Chamado; abrir: () => void }) {
  return (
    <button className={'suporte-cartao' + (precisa(c) ? ' novo' : '')} onClick={abrir}>
      <span><b>{c.de_nome || 'Sem nome'}</b><small>{c.assunto}</small></span>
      <em>{tempo(c.atualizado_em)}</em>
    </button>
  )
}

function Conversa({ uid, c }: { uid: string; c: Chamado }) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => onValue(ref(db, `suporte_msgs/${uid}`), (s) => {
    const v = (s.val() ?? {}) as Record<string, Omit<Msg, 'id'>>
    setMsgs(Object.entries(v).map(([id, m]) => ({ id, ...m })).sort((a, b) => a.em - b.em))
  }), [uid])
  // abrir a conversa conta como lida
  useEffect(() => { if (precisa(c)) void update(ref(db, `suporte/${uid}`), { lido_adm: true }) }, [uid, c])
  async function responder() {
    const t = texto.trim()
    if (!t) return
    setOcupado(true); setErro('')
    try {
      const agora = Date.now()
      const id = push(ref(db, `suporte_msgs/${uid}`)).key!
      await set(ref(db, `suporte_msgs/${uid}/${id}`), { autor: 'adm', texto: t, em: agora })
      await update(ref(db, `suporte/${uid}`), { ultimo_autor: 'adm', lido_adm: true, atualizado_em: agora, status: 'aberto' })
      setTexto('')
    } catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }
  return (
    <div className="suporte-conversa">
      <p className="dica">{c.de_nome} · {c.app} · {c.orgao}</p>
      <div className="suporte-msgs">
        {msgs.map((m) => (
          <div key={m.id} className={'suporte-bolha ' + (m.autor === 'adm' ? 'eu' : 'adm')}>
            {m.autor === 'usuario' && <small>{c.de_nome}</small>}
            <p>{m.texto}</p>
            {m.print && <PrintDaTela caminho={m.print} />}
          </div>
        ))}
      </div>
      {erro && <p className="erro">{erro}</p>}
      <div className="suporte-enviar">
        <textarea rows={2} maxLength={2000} placeholder="Responder…" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button className="primario" disabled={ocupado || !texto.trim()} onClick={() => void responder()}>Responder</button>
      </div>
      {c.status === 'aberto' && <button className="quieto largo" onClick={() => void update(ref(db, `suporte/${uid}`), { status: 'fechado', atualizado_em: Date.now() })}>Marcar como resolvido</button>}
    </div>
  )
}

/**
 * Dono 15/12: print que a pessoa mandou do Nosso Time pela pergunta "É para mostrar ao suporte?".
 * Fica em suporte_prints/{uid}/ no Storage; só o dono abre (a pessoa vê só um quadro branco no app dela).
 */
function PrintDaTela({ caminho }: { caminho: string }) {
  const [url, setUrl] = useState('')
  const [falhou, setFalhou] = useState(false)
  useEffect(() => { let vivo = true; getDownloadURL(sref(storage, caminho)).then((u) => { if (vivo) setUrl(u) }).catch(() => { if (vivo) setFalhou(true) }); return () => { vivo = false } }, [caminho])
  if (falhou) return <p className="dica">Não deu para abrir o print.</p>
  if (!url) return <p className="dica">Abrindo o print…</p>
  return <a href={url} target="_blank" rel="noopener"><img src={url} alt="Print da tela enviado ao suporte" style={{ maxWidth: '100%', borderRadius: 10, border: '1px solid #dfe5ee', marginTop: 6 }} /></a>
}
