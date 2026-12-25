/**
 * Sala de demonstração (sugestão 46, dono 20/12, desenho C): monta a "Prefeitura Demonstração" completa para mostrar a
 * quem está vendendo, e apaga tudo depois. Você escolhe quem quer ser, e cada pessoa abre o app certo pelo "Entrar como"
 * (com a sua senha de 6 dígitos). Dono 25/12: dois modelos prontos, Prefeitura e Governo do Estado (Governador e Secretaria
 * de Estado da Saúde); criar e apagar pedem a senha de 6 dígitos. Enquanto monta, cada passo aparece de verdade (o servidor faz uma parte por vez).
 */
import { useEffect, useRef, useState } from 'react'
import { EntrarComo } from './EntrarComo'
import { Ic } from './icones'
import { clienteDemo, kitDemo, KITS_DEMO, pedirDemo, traduzirErro, type EstadoDemo, type KitDemo, type PessoaDemo } from './lib'
import { cancelou, pedirSenha } from './PedirSenha'
import './salaDemo.css'

const CORES = ['#1B3A8C', '#8a5a0f', '#1f8a5b', '#c2334d', '#5b3f9e', '#0e7490', '#b45309', '#334155', '#9d174d']
const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
const corDe = (uid: string) => CORES[[...uid].reduce((a, c) => a + c.charCodeAt(0), 0) % CORES.length]
const apps = (p: PessoaDemo) => [p.nt && 'Nosso Time', p.op && 'Time em Campo'].filter(Boolean).join(' e ')
const quando = (ms: number) => new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às')

export function SalaDemo({ aoMudar }: { aoMudar: () => void }) {
  const [kit, setKit] = useState<KitDemo>('estado')
  const [est, setEst] = useState<EstadoDemo | null>(null)
  const [erro, setErro] = useState('')
  const [feitas, setFeitas] = useState(-1) // -1 = parado; 0 em diante = partes prontas durante a criação
  const [apagando, setApagando] = useState<'' | 'confirmar' | 'indo'>('')
  const [quem, setQuem] = useState<PessoaDemo | null>(null)
  const k = kitDemo(kit), partes = k.partes
  // resposta que chega depois de trocar de modelo não pode aparecer no modelo errado
  const atual = useRef(kit)
  atual.current = kit
  const ler = () => pedirDemo({ kit, acao: 'estado' }).then((e) => { if (atual.current === kit) setEst(e) }).catch((e) => { if (atual.current === kit) setErro(traduzirErro(e)) })
  useEffect(() => { setEst(null); setErro(''); setQuem(null); setApagando(''); void ler() }, [kit])

  async function criar() {
    setErro('')
    try {
      await pedirSenha(`Criar a demonstração: ${k.nome}`)
      setFeitas(0)
      for (let i = 0; i < partes.length; i++) { await pedirDemo({ kit, acao: 'criar', parte: partes[i].id }); setFeitas(i + 1) }
      await ler(); aoMudar()
    } catch (e) { if (!cancelou(e)) { setErro(traduzirErro(e)); void ler() } } finally { setFeitas(-1) }
  }
  async function apagar() {
    if (apagando !== 'confirmar') { setApagando('confirmar'); return }
    setErro('')
    try { await pedirSenha(`Apagar a demonstração: ${k.nome}`); setApagando('indo'); setEst(await pedirDemo({ kit, acao: 'apagar' })); setQuem(null); aoMudar() }
    catch (e) { if (!cancelou(e)) setErro(traduzirErro(e)) } finally { setApagando('') }
  }

  const criando = feitas >= 0
  return (
    <div className="sd">
      <header className="sd-cab"><small>Demonstração para vendas</small><h1>{est?.existe ? 'Quem você quer ser?' : 'Sala de demonstração'}</h1></header>
      <div className="sd-kits" role="group" aria-label="Modelo pronto">
        {KITS_DEMO.map((x) => <button key={x.id} type="button" aria-pressed={x.id === kit} disabled={criando || apagando === 'indo'} onClick={() => setKit(x.id)}>{x.curto}</button>)}
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {!est && !erro && <div className="sd-heroi sd-esqueleto" aria-busy="true" aria-label="Carregando" />}

      {est && !est.existe && !criando && (
        <section className="sd-heroi">
          <small>{k.nome}</small>
          <h2>{k.titulo}</h2>
          <p>{k.texto}</p>
          {k.cria.length > 0 && <ul className="sd-cria" aria-label="O que vai ser criado">{k.cria.map((t) => <li key={t}><Ic n="check" t={15} l={2.6} />{t}</li>)}</ul>}
          <button type="button" className="sd-ouro" onClick={() => void criar()}><Ic n="plus" t={18} l={2.4} />Criar demonstração</button>
        </section>
      )}

      {criando && (
        <section className="sd-cartao" aria-live="polite">
          <p className="sd-cap">Montando a demonstração</p>
          <div className="sd-prog" role="progressbar" aria-valuemin={0} aria-valuemax={partes.length} aria-valuenow={feitas}><i style={{ width: `${Math.max(6, (feitas / partes.length) * 100)}%` }} /></div>
          <ol className="sd-passos">
            {partes.map((p, i) => <li key={p.id} className={i < feitas ? 'f' : i === feitas ? 'a' : 'n'}><i aria-hidden="true">{i < feitas && <Ic n="check" t={12} l={3} />}</i>{p.t}{i === feitas && <span className="sr">, montando agora</span>}</li>)}
          </ol>
        </section>
      )}

      {est?.existe && !criando && <>
        <section className="sd-heroi">
          <small>{k.nome} · criada em {quando(est.criado_em)}</small>
          <h2>Pronta para mostrar</h2>
          <div className="sd-nums">
            <div><b>{est.numeros.unidades}</b><small>unidades</small></div>
            <div><b>{est.numeros.comandos}</b><small>comandos</small></div>
            <div><b>{est.numeros.vistorias}</b><small>vistorias</small></div>
          </div>
        </section>
        <div className="sd-pessoas">
          {est.pessoas.map((p) => (
            <button key={p.uid} type="button" className={'sd-pe' + (quem?.uid === p.uid ? ' on' : '')} aria-expanded={quem?.uid === p.uid} onClick={() => setQuem(quem?.uid === p.uid ? null : p)}>
              <i className="sd-av" style={{ background: corDe(p.uid) }} aria-hidden="true">{iniciais(p.nome)}</i>
              <b>{p.nome}</b>
              <small>{p.nt?.cargo ?? p.op?.cargo} · {p.org_nome.replace(/^Secretaria de (Estado da )?/, '')}</small>
              <em>{apps(p)}</em>
            </button>
          ))}
        </div>
        {quem && (
          <EntrarComo key={quem.uid} cli={clienteDemo(quem, est.inst, kit)} fechar={() => setQuem(null)}
            p={{ uid: quem.uid, nome: quem.nome, nt: quem.nt ? { uid: quem.uid, nome: quem.nome, tipo: quem.nt.tipo, ativo: true, adm: quem.nt.adm } : undefined,
              op: quem.op ? { uid: quem.uid, nome: quem.nome, email: '', role: quem.op.role, ativo: true } : undefined }}
            cargoNt={() => quem.nt?.cargo ?? ''} cargoOp={() => quem.op?.cargo ?? ''} />
        )}
        <button type="button" className={'sd-apagar' + (apagando === 'confirmar' ? ' confirmar' : '')} disabled={apagando === 'indo'} onClick={() => void apagar()}>
          <Ic n="trash" t={18} />{apagando === 'indo' ? 'Apagando…' : apagando === 'confirmar' ? 'Toque de novo para apagar tudo' : 'Apagar tudo da demonstração'}
        </button>
        {apagando === 'confirmar' && <button type="button" className="sd-link" onClick={() => setApagando('')}>Cancelar</button>}
      </>}
    </div>
  )
}
