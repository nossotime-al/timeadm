/*
 * Pacotão item 6 (dono 21/12): no Time ADM, entrar como a pessoa abre direto numa aba nova, sem pedir senha;
 * cada entrada fica no registro (o servidor grava em seguranca/espelho).
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Entrar como a pessoa abre direto, sem pedir senha': ({ ler }) => {
    const t = ler('src/EntrarComo.tsx'), e = ler('src/entrarComo.ts')
    certo(!/CaixasPin|pin/i.test(t.replace(/\/\*[\s\S]*?\*\//g, '')), 'o Entrar como voltou a pedir a senha de 6 dígitos')
    certo(/export async function entrarComo\(app: AppDestino, cli: Cliente, alvo: string\)/.test(e) && !/,\s*pin\s*\}\)/.test(e), 'o pedido ao servidor voltou a levar a senha')
    certo(/window\.open\('', '_blank'\)/.test(e), 'deixou de abrir numa aba nova')
  },
}
