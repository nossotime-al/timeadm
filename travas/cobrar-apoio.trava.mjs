/*
 * Dono 21/12: só quem tem autoridade dada no Time ADM consegue pedir (cobrar) apoio de outra secretaria no Time em Campo.
 * Em Acessos, cada secretaria tem a caixinha "Cobrar apoio", que grava orgaos/{org}/usuarios/{uid}/cobra_apoio.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Acessos tem a coluna Cobrar apoio e grava a autoridade': ({ ler }) => {
    const a = ler('src/Acessos.tsx'), l = ler('src/lib.ts')
    certo(a.includes('<span>Cobrar apoio</span>'), 'a coluna "Cobrar apoio" sumiu da grade de Acessos')
    certo(a.includes('<Caixa k="apoio"'), 'a caixinha de Cobrar apoio sumiu das linhas de Acessos')
    certo(a.includes('mudarCobraApoio('), 'Acessos não grava mais a autoridade de cobrar apoio ao salvar')
    certo(/a\.apoio === b\.apoio/.test(a), 'mudar só a autoridade de cobrar apoio não conta como mudança (o Salvar fica apagado)')
    certo(/usuarios\/\$\{uid\}\/cobra_apoio`\)/.test(l), 'mudarCobraApoio não grava mais em orgaos/{org}/usuarios/{uid}/cobra_apoio')
  },
}
