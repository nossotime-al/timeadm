import { useState } from 'react'

/*
 * B3-01 (dono 06/12, Modelo B: lista + prévia do app). Ao criar uma secretaria, o Time ADM escolhe a área
 * e ela já nasce pronta: palavras do app (escola / unidade de saúde / prédio público), ambientes da vistoria
 * (dá para editar), cor da área e os mesmos perfis, telas, inspeção, chamados, PDF e cartões do painel.
 * Grava orgaos/{id}/config/area e, se editados, config/ambientes (o Time em Campo lê em src/lib/termos.ts).
 */
export type AreaId = 'educacao' | 'saude' | 'infraestrutura' | 'assistencia' | 'outra'
export const AREAS: { id: AreaId; nome: string; sub: string; unidades: string; unidade: string; codigo: string; cor: string; corClara: string; ambientes: string[]; d: string }[] = [
  { id: 'educacao', nome: 'Educação', sub: 'escolas · código INEP', unidades: 'Escolas', unidade: 'escola', codigo: 'INEP', cor: '#1d5f96', corClara: '#5aa9ff',
    ambientes: ['Fachada / Acesso', 'Sala de Aula 01', 'Banheiro Alunos', 'Banheiro Servidores', 'Cozinha / Refeitório', 'Pátio / Quadra', 'Biblioteca / Sala de Leitura', 'Elétrica / Hidráulica / Climatização', 'Acessibilidade'],
    d: 'M3 9.5 12 5l9 4.5-9 4.5zM7 11.5V16c2.5 2 7.5 2 10 0v-4.5' },
  { id: 'saude', nome: 'Saúde', sub: 'unidades de saúde · código CNES', unidades: 'Unidades de saúde', unidade: 'unidade de saúde', codigo: 'CNES', cor: '#0f766e', corClara: '#3fd3a6',
    ambientes: ['Área externa', 'Recepção', 'Consultório 01', 'Vacinação', 'Farmácia', 'Sanitário acessível', 'Odontologia', 'Esterilização', 'Abrigo de resíduos'],
    d: 'M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z' },
  { id: 'infraestrutura', nome: 'Infraestrutura', sub: 'prédios e equipamentos públicos', unidades: 'Prédios públicos', unidade: 'prédio público', codigo: 'código próprio', cor: '#c2620a', corClara: '#f0a03a',
    ambientes: ['Área externa', 'Cobertura e telhado', 'Parte elétrica', 'Hidráulica', 'Calçada e acessibilidade', 'Iluminação', 'Pavimento', 'Drenagem'],
    d: 'M3 20.5h18M5 20.5V9l7-5 7 5v11.5M9.5 20.5v-6h5v6M3.5 9.5h17' },
  // dono 07/12: Assistência Social também vistoria os prédios (CRAS, CREAS, Centro POP, abrigos, Conselho Tutelar)
  { id: 'assistencia', nome: 'Assistência Social', sub: 'CRAS, CREAS, abrigos · código próprio', unidades: 'Unidades', unidade: 'unidade', codigo: 'código próprio', cor: '#0e7490', corClara: '#38bdf8',
    ambientes: ['Área externa', 'Recepção', 'Sala de atendimento', 'Sala de grupos', 'Brinquedoteca', 'Cozinha', 'Dormitório', 'Sanitário acessível', 'Administração'],
    d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
  // dono 08/12: a área NÃO é obrigatória. "Outra área" serve para qualquer secretaria (Turismo, Cultura, Fazenda...):
  // palavras neutras ("unidade"), ambientes gerais (editáveis) e só os formulários que valem para todas as áreas.
  { id: 'outra', nome: 'Outra área', sub: 'qualquer secretaria · sem área fixa', unidades: 'Unidades', unidade: 'unidade', codigo: 'código próprio', cor: '#475569', corClara: '#94a3b8',
    ambientes: ['Área externa', 'Recepção', 'Sala 01', 'Banheiro', 'Copa / Cozinha', 'Administração', 'Elétrica / Hidráulica / Climatização', 'Acessibilidade'],
    d: 'M4 6h16M4 12h16M4 18h10' },
]
export const areaPeloNome = (nome: string): AreaId => (/sa[uú]de|sms/i.test(nome) ? 'saude' : /infra|obras/i.test(nome) ? 'infraestrutura' : /assist|semas|cras/i.test(nome) ? 'assistencia' : 'educacao')

const Ic = ({ d, t = 20 }: { d: string; t?: number }) => <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>

/** Coluna da esquerda do Modelo B: a lista de áreas. */
export function ListaAreas({ area, escolher }: { area: AreaId; escolher: (a: AreaId) => void }) {
  return (
    <div className="ar-lista" role="radiogroup" aria-label="Área da secretaria">
      {AREAS.map((a) => (
        <button key={a.id} type="button" role="radio" aria-checked={area === a.id} className={'ar-op' + (area === a.id ? ' on' : '')} style={{ ['--ar' as string]: a.corClara }} onClick={() => escolher(a.id)}>
          <span className="ar-ic"><Ic d={a.d} /></span><span><b>{a.nome}</b><small>{a.sub}</small></span>
        </button>
      ))}
    </div>
  )
}

/** Meio e direita do Modelo B: o que vem pronto, ambientes (editáveis) e a prévia do Time em Campo no celular. */
export function ProntoEPrevia({ area, ambientes, mudar, marca, temNT }: { area: AreaId; ambientes: string[]; mudar: (l: string[]) => void; marca: string; temNT: boolean }) {
  const a = AREAS.find((x) => x.id === area)!
  const [novo, setNovo] = useState('')
  const somar = () => { const t = novo.trim(); if (t && !ambientes.includes(t)) mudar([...ambientes, t]); setNovo('') }
  return (
    <div className="ar-grade">
      <div className="ar-pronto">
        <p className="rot">O que vem pronto</p>
        <p><b>Perfis</b>: {temNT ? 'Secretário(a), Gabinete do Secretário, Servidor' : 'ADM, Inspeção, Abrir e Resolver chamados'}</p>
        {temNT && <p><b>Telas padrão</b> do painel por perfil</p>}
        <p><b>Inspeção</b> com os ambientes abaixo</p>
        <p><b>Chamados</b> e <b>relatório em PDF</b> com a logo do cliente</p>
        {temNT && <p><b>Cartões</b> no painel do Prefeito(a) e do Secretário(a)</p>}
        <p className="rot">Ambientes da vistoria (dá para editar)</p>
        <div className="ar-chips">{ambientes.map((x) => <span key={x} className="ar-chip">{x}<button type="button" aria-label={'Tirar ' + x} onClick={() => mudar(ambientes.filter((y) => y !== x))}>×</button></span>)}</div>
        <div className="ar-somar"><input value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); somar() } }} placeholder="Novo ambiente" /><button type="button" onClick={somar}>Adicionar</button></div>
        {ambientes.join('|') !== a.ambientes.join('|') && <button type="button" className="link" onClick={() => mudar(a.ambientes)}>Voltar aos ambientes padrão</button>}
        <p className="rot">Palavras no app</p>
        <p>{area === 'educacao' ? <>"escola" e código INEP</> : <>"escola" vira <b style={{ color: a.cor }}>"{a.unidade}"</b>{area === 'saude' ? ' e INEP vira CNES' : ''}</>} · cor da área: <b style={{ color: a.cor }}>{area === 'educacao' ? 'azul' : area === 'saude' ? 'verde' : area === 'assistencia' ? 'azul-claro' : area === 'outra' ? 'cinza' : 'laranja'}</b></p>
      </div>
      <div className="ar-previa" aria-hidden="true">
        <p className="rot">Prévia · Time em Campo</p>
        <div className="ar-tel">
          <div className="ar-topo" style={{ background: a.cor }}>nossotime. · {marca || a.nome}</div>
          <div className="ar-q"><b>{a.unidades}</b><small>cadastrados pelo ADM</small></div>
          <div className="ar-q"><b>Nova vistoria</b><small>Escolha {area === 'educacao' ? 'o local' : area === 'infraestrutura' ? 'o prédio' : 'a unidade'} e o ambiente</small></div>
          <div className="ar-q"><b>Chamados abertos</b><small>{a.ambientes[1]} · com foto</small></div>
          <div className="ar-q"><b>Relatórios</b><small>PDF com a logo do cliente</small></div>
        </div>
      </div>
    </div>
  )
}
