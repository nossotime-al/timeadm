// Correções de 14/12 (dono: "as correções de falhas... deixe uma trava para não voltar").
// Cada trava diz o erro que ela segura e quando ele foi corrigido.
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  // 14/12 (#101): a entrada do Nosso Time não tem mais cliente fixo ("Maceió" e a frase do gabinete à escola).
  // O nome e a frase vêm de cada cliente: o campo "Frase da tela de entrada" no editar cliente grava orgaos/{id}/config/marca_frase.
  'Editar cliente: campo Frase da tela de entrada do Nosso Time continua e grava no lugar que o Nosso Time lê': (c) => {
    const telas = c.telas(), lib = c.ler('src/lib.ts')
    certo(/Frase da tela de entrada do Nosso Time/.test(telas) && /frase: c\.marca_frase \?\? ''/.test(telas)
      && /marca_frase: ed\.frase\.trim\(\) \|\| undefined/.test(telas), 'o campo Frase da tela de entrada sumiu do editar cliente')
    certo(/\[`orgaos\/\$\{c\.id\}\/config\/marca_frase`\]: c\.marca_frase\?\.trim\(\) \|\| null/.test(lib)
      && /\[`orgaos\/\$\{c\.id\}\/config\/marca_nome`\]/.test(lib), 'a frase ou o nome do cliente deixaram de ser gravados em orgaos/{id}/config')
  },
}
