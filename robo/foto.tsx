// Só para a foto (não vai para o main): dados fictícios.
import { createRoot } from 'react-dom/client'
import '../src/estilo.css'
import { aplicarTema, type Aparencia } from '../src/Aparencia'
import { NovoCliente } from '../src/NovoCliente'
import { ITENS, NavLateral } from '../src/Casca'
import { Ic } from '../src/icones'
import type { Cliente } from '../src/lib'
const q = new URLSearchParams(location.search)
const ap = (q.get('ap') || 'marca') as Aparencia
aplicarTema(ap)
const f = (id: string, nome: string, prefeitura: string, modelo: Cliente['modelo']): Cliente => ({ id, nome, prefeitura, modelo, status: 'ativo', criado_em: 1, modulos: { nosso_time: true } } as Cliente)
const clientes = [
  f('gab-gov', 'Gabinete do Governador', 'Governo do Estado Exemplo', 'governo'), f('sec-a', 'Secretaria de Estado da Saúde', 'Governo do Estado Exemplo', 'governo'), f('sec-b', 'Secretaria de Estado da Educação', 'Governo do Estado Exemplo', 'governo'),
  f('gab-pref', 'Gabinete do Prefeito', 'Prefeitura de Cidade Exemplo', 'prefeitura'), f('sec-c', 'Secretaria Municipal de Saúde', 'Prefeitura de Cidade Exemplo', 'prefeitura'),
]
const lixeira = q.get('t') === 'lixeira'
const conteudo = lixeira ? <>
  <section className="painel">
    <p className="secao"><Ic n="trash" t={18} /> Lixeira de clientes (30 dias)</p>
    {[['Secretaria de Estado da Educação', 'Governo do Estado Exemplo', 'hoje às 9:58'], ['Gabinete do Prefeito', 'Prefeitura de Cidade Exemplo', 'hoje às 9:56']].map(([n, p, q2]) => (
      <article key={n} className="cartao-cli"><div className="cli-info"><b>{n}</b><span className="dica">{p} · Apagado {q2} · volta como estava, com tudo</span></div><button className="primario">Restaurar</button></article>
    ))}
  </section>
  <details className="painel lx-historico"><summary>Histórico do Time ADM e ferramentas</summary></details>
</> : <NovoCliente modeloInicial="prefeitura" clientes={clientes} fechar={() => undefined} dentroDe={() => undefined} />
createRoot(document.getElementById('root')!).render(<div className={'app ap-' + ap}>
  <NavLateral ap={ap} itens={ITENS} aba={lixeira ? 'registro' : 'clientes'} ir={() => undefined} acoes={<button type="button" className="primario"><Ic n="plus" t={18} l={2.4} /><span>Novo cliente</span></button>} />
  <main className="conteudo">{conteudo}</main></div>)
