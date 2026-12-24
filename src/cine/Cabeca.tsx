/* Abertura das outras telas nos layouts cinematográficos: uma frase e os números daquela tela, desenhados no estilo escolhido. */
import type { AbaNav } from '../Casca'
import type { Cine } from '../layout'
import type { Cliente } from '../lib'
import { useResumos } from '../TelaGrande'
import { COR, FUNDO, plural, type Tom } from './pecas'

type N = [number | null, string, Tom]
export function CabecaDaAba({ layout, aba, clientes: todos, cliente }: { layout: Cine; aba: AbaNav; clientes: Cliente[]; cliente?: Cliente }) {
  const clientes = cliente ? [cliente] : todos.filter((c) => !c.demo)
  const { r } = useResumos(clientes)
  const lendo = clientes.some((c) => !(c.id in r))
  const soma = (k: 'pessoas' | 'online' | 'chamados' | 'urgentes' | 'inspMes' | 'atrasados') => (lendo ? null : Object.entries(r).reduce((t, [id, x]) => t + (clientes.some((c) => c.id === id) ? x?.[k] ?? 0 : 0), 0))
  const quantos = (s: Cliente['status']) => clientes.filter((c) => c.status === s).length
  const pessoas = soma('pessoas'), online = soma('online'), chamados = soma('chamados'), urgentes = soma('urgentes'), atrasados = soma('atrasados')
  const tomRuim = (n: number | null): Tom => (n ? 'r' : 'g')
  const vazios = lendo ? null : clientes.filter((c) => c.status !== 'suspenso' && r[c.id]?.pessoas === 0).length
  const nomes = clientes.filter((c) => c.status !== 'suspenso' && r[c.id]?.pessoas === 0).map((c) => c.nome)
  const urg = clientes.filter((c) => (r[c.id]?.urgentes ?? 0) > 0).map((c) => c.nome)
  const cena = ((): { t: string; s: string; n: N[] } | null => {
    if (cliente) return { t: cliente.nome, s: cliente.prefeitura ?? '', n: [[pessoas, 'pessoas', 'a'], [online, 'online agora', 'g'], [chamados, 'chamados', urgentes ? 'r' : 'c'], [atrasados, 'atrasados', tomRuim(atrasados)]] }
    if (aba === 'clientes') return { t: `${plural(quantos('ativo'), 'cliente em uso', 'clientes em uso')}`, s: `De ${plural(clientes.length, 'cliente', 'clientes')} no ecossistema.`, n: [[quantos('ativo'), 'ativos', 'g'], [quantos('implantando'), 'implantando', 'a'], [quantos('suspenso'), 'suspensos', quantos('suspenso') ? 'r' : 'c']] }
    if (aba === 'aovivo') return { t: online === null ? 'Conferindo quem está online…' : online ? `${plural(online, 'pessoa', 'pessoas')} online agora` : 'Ninguém online agora', s: urg.length ? `Chamado urgente em ${urg.slice(0, 2).join(' e ')}${urg.length > 2 ? ` e mais ${urg.length - 2}` : ''}.` : '', n: [[online, 'online', 'g'], [chamados, 'chamados', 'a'], [urgentes, 'urgentes', tomRuim(urgentes)]] }
    if (aba === 'convites' || aba === 'acessos') return { t: pessoas === null ? 'Contando as pessoas…' : `${plural(pessoas, 'pessoa', 'pessoas')} em ${plural(clientes.length, 'cliente', 'clientes')}`, s: nomes.length ? `Sem ninguém: ${nomes.slice(0, 3).join(', ')}${nomes.length > 3 ? ` e mais ${nomes.length - 3}` : ''}.` : '', n: [[pessoas, 'pessoas', 'a'], [online, 'online agora', 'g'], [vazios, 'sem ninguém', vazios ? 'y' : 'g']] }
    if (aba === 'relatorios') return { t: 'O mês em números', s: 'Escolha o cliente para gerar os relatórios.', n: [[soma('inspMes'), 'inspeções no mês', 'a'], [chamados, 'chamados abertos', 'c'], [atrasados, 'comandos atrasados', tomRuim(atrasados)]] }
    if (aba === 'conexoes') return { t: 'Quem troca dados com o Nosso Time', s: '', n: [] }
    if (aba === 'ia') return { t: 'Quanto a IA gasta em cada cliente', s: '', n: [] }
    if (aba === 'robo') return { t: 'Os robôs que trabalham por você', s: '', n: [] }
    if (aba === 'registro') return { t: 'O que foi apagado pode voltar', s: 'Cliente apagado fica guardado por 30 dias.', n: [] }
    return null
  })()
  if (!cena) return null
  return (
    <section className={'cc cc-' + layout + (cena.n.length ? '' : ' cc-so')} aria-label="Resumo desta tela">
      <div className="cc-t"><h2 data-t>{cena.t}</h2>{cena.s && <p data-t>{cena.s}</p>}</div>
      {cena.n.length > 0 && <div className="cc-ns">{cena.n.map(([v, t, tom]) => <div key={t} className="cc-n" style={{ '--c': COR[tom], '--f': FUNDO[tom] } as React.CSSProperties}><b data-t>{v === null ? '…' : v.toLocaleString('pt-BR')}</b><span data-t>{t}</span></div>)}</div>}
    </section>
  )
}
