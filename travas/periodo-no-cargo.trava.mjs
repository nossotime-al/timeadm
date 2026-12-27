/*
 * Período de cada chefe na pasta (dono 27/12): o Histórico do Nosso Time abre no ciclo dele. Muda só com a senha de 6 dígitos, e a
 * promoção fecha o período de quem saiu e abre o de quem entrou.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Período no cargo: em Editar pessoa, com senha, e a promoção vira o ciclo': ({ ler }) => {
    const t = ler('src/Torre.tsx'), l = ler('src/lib.ts'), p = (l.split('export async function promoverPessoa')[1] ?? '').split('\n}')[0]
    certo(/<PeriodoNoCargo cli=\{cli\} p=\{p\} ocupado=\{ocupado\} fazer=\{fazer\} \/>/.test(t) && /fazer\(guardar, `Período de/.test(t), 'o período saiu de Editar pessoa ou deixou de pedir a senha')
    certo(/await update\(ref\(db\), m\)[\s\S]*await virarCiclo\(de, para,[\s\S]*substituido\?\.uid\)\.catch/.test(p), 'a promoção deixou de virar o período, ou o período voltou a poder derrubar a promoção')
    certo(/O fim precisa ser depois do começo/.test(l), 'o período aceita fim antes do começo')
  },
}
