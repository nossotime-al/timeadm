import { useEffect, useState } from 'react'
import { limitToLast, onValue, orderByKey, query, ref } from 'firebase/database'
import { db } from './lib'
import { Ic } from './icones'

/*
 * Robô de arquivos (dono 19/12: "crie um ambiente, baixe, leia e coloque no site", "depois apaga o que não é mais útil",
 * "o ambiente pode ser dentro do Time ADM", "todo dado que tiver dificuldades").
 * O robô roda na coleta dos dados públicos no Brasil (nossotime functions/robo-arquivos.js): baixa o PDF ou a planilha
 * que não tem API, lê os números, grava no painel do cliente e apaga o arquivo. Esta tela só mostra o que ele fez,
 * lido de timeadm/robo_arquivos (fontes = último arquivo de cada fonte; registro = os 200 mais recentes). Só lê.
 */
type Item = { fonte: string; arquivo: string; url: string; baixado_em?: number | null; bytes?: number; lido?: boolean; resumo?: string; erro?: string; apagado_em?: number | null; apagado?: boolean }
const NOMES: Record<string, string> = {
  boletins_sesau_arboviroses: 'Boletim da Saúde de AL: dengue e arboviroses',
  boletins_sesau_respiratorios: 'Boletim da Saúde de AL: vírus respiratórios',
}
const quando = (ms?: number | null) => (ms ? new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-')
const tam = (b?: number) => (!b ? '-' : b > 1e6 ? `${(b / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.round(b / 1e3)} KB`)

export function RoboArquivos() {
  const [fontes, setFontes] = useState<Record<string, Item> | null | undefined>(undefined)
  const [lista, setLista] = useState<Item[] | null>(null)
  useEffect(() => onValue(ref(db, 'timeadm/robo_arquivos/fontes'), (s) => setFontes((s.val() as Record<string, Item> | null) ?? null), () => setFontes(null)), [])
  useEffect(() => onValue(query(ref(db, 'timeadm/robo_arquivos/registro'), orderByKey(), limitToLast(40)), (s) => setLista(Object.values((s.val() as Record<string, Item> | null) ?? {}).reverse()), () => setLista([])), [])
  const f = Object.values(fontes ?? {})
  return (
    <section className="ia-apps">
      <div className="ar-cab"><span className="ar-cab-ic" aria-hidden="true"><Ic n="doc" t={20} /></span><div className="ar-cab-txt"><p className="ar-cap">Dados que não têm API</p><h2>Robô de arquivos</h2></div></div>
      <p className="dica">Quando o governo só publica o dado em PDF ou planilha, o robô baixa o arquivo na coleta das 6h (no Brasil), lê os números, coloca no painel do cliente e apaga o arquivo. Aqui fica o que ele fez.</p>
      <div className="ia-resumo">
        <span><b>{f.length}</b><small>fontes lidas por arquivo</small></span>
        <span><b>{f.filter((x) => x.lido).length}</b><small>lidas certo na última vez</small></span>
        <span><b>{(lista ?? []).filter((x) => x.apagado).length} de {(lista ?? []).length}</b><small>arquivos já apagados (últimos {(lista ?? []).length})</small></span>
      </div>
      {fontes === undefined && <p className="dica">Carregando...</p>}
      {fontes === null && <p className="dica">O robô ainda não baixou nenhum arquivo. Ele roda na próxima coleta das 6h.</p>}
      {f.map((x) => (
        <div key={x.fonte} className="ia-linha" style={{ padding: '.7rem .9rem', border: '1px solid var(--linha)', borderRadius: 'var(--raio)', background: 'var(--cartao)' }}>
          <b>{NOMES[x.fonte] ?? x.fonte}</b>
          <p className="dica" style={{ margin: '.2rem 0' }}>{x.lido ? `Lido: ${x.resumo ?? 'ok'}` : `Não leu: ${x.erro ?? 'erro'}`}</p>
          <small>Arquivo {x.arquivo} ({tam(x.bytes)}) · baixado {quando(x.baixado_em)} · {x.apagado ? `apagado ${quando(x.apagado_em)}` : 'ainda não apagado'} · <a href={x.url} target="_blank" rel="noopener noreferrer">ver no site</a></small>
        </div>
      ))}
      {(lista ?? []).length > 0 && <>
        <p className="ar-cap" style={{ marginTop: '.6rem' }}>Últimos arquivos</p>
        {(lista ?? []).map((x, i) => (
          <small key={i} style={{ display: 'block' }}>{quando(x.baixado_em ?? x.apagado_em)} · {NOMES[x.fonte] ?? x.fonte} · {x.lido ? 'lido' : 'não leu'} · {x.apagado ? 'apagado' : 'não apagado'}</small>
        ))}
      </>}
    </section>
  )
}
