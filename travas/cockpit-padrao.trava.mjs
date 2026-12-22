/*
 * Pacotão item 12 (dono 21/12: "o modelo Cockpit é o modelo principal padrão do nosso time"):
 * quem nunca escolheu aparência abre no Cockpit; quem já escolheu continua com a sua (fica no aparelho).
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Cockpit é o modelo padrão e quem já escolheu continua com o seu': ({ ler }) => {
    const a = ler('src/Aparencia.tsx'), i = ler('src/Inicio4.tsx')
    certo(/export const PADRAO: Aparencia = 'cockpit'/.test(a), 'o modelo padrão deixou de ser o Cockpit')
    certo(/const t = localStorage\.getItem\(CHAVE\) as Aparencia \| null; if \(t && APARENCIAS\.some\(\(x\) => x\.id === t\)\) return t/.test(a), 'a escolha guardada no aparelho deixou de valer antes da padrão')
    certo(/ap = 'cockpit' \}/.test(i) && !/Marca \(padrão\)/.test(a), 'algum lugar ainda trata a Marca como padrão')
  },
}
