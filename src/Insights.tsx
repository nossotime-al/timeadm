import type { Cliente } from './lib'

/* Comando inteligente, etapa 3 (aprovado em 01/12): o sistema aponta o que precisa de atenção.
   Calculado só com os dados dos clientes; tocar abre o cliente. */
const DIA = 86400e3

export function Insights({ clientes, abrir }: { clientes: Cliente[]; abrir: (id: string) => void }) {
  const agora = Date.now()
  const itens: { id: string; texto: string; cor: string }[] = []
  for (const c of clientes) {
    const ligados = Object.values(c.modulos ?? {}).filter(Boolean).length
    if (c.status === 'implantando' && c.criado_em && agora - c.criado_em > 14 * DIA) itens.push({ id: c.id, cor: '#F2C25B', texto: `${c.nome} está em implantação há ${Math.round((agora - c.criado_em) / DIA)} dias.` })
    if (c.status !== 'suspenso' && ligados === 0) itens.push({ id: c.id, cor: '#ff7b7b', texto: `${c.nome} não tem nenhum módulo ligado.` })
    if (c.status === 'ativo' && !c.logo_url && !c.gabinete) itens.push({ id: c.id, cor: '#5be0ff', texto: `${c.nome} ainda está sem logo.` })
  }
  return (
    <section className="insights" aria-label="O sistema sugere">
      <h3><span aria-hidden="true">✦</span> O sistema sugere</h3>
      {itens.length === 0 ? <p className="insights-ok">Nada pede atenção agora.</p> : (
        <ul>{itens.slice(0, 6).map((i, k) => (
          <li key={k}><button type="button" onClick={() => abrir(i.id)}><i style={{ background: i.cor }} />{i.texto}<b>Abrir →</b></button></li>
        ))}</ul>
      )}
    </section>
  )
}
