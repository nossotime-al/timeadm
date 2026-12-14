// 14/12 (dono: "Sim para o banco com senha", "Proteger a senha e o botão"): a senha de 6 dígitos é criada, trocada
// e conferida só pelo servidor (função senhaSeis do nossotime). O app não grava nem lê o resumo da senha em pins/{uid}.
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  'Senha de 6 dígitos só pelo servidor (o app não grava pins/{uid})': (c) => {
    const pin = c.ler('src/pin.ts'), telas = c.telas()
    certo(/cloudfunctions\.net\/senhaSeis'/.test(pin) && /acao: 'conferir'/.test(pin) && /acao: 'criar'/.test(pin) && /acao: 'trocar'/.test(pin), 'pin.ts deixou de pedir ao servidor')
    certo(!/(set|update|remove)\(\s*ref\([^)]*`pins\//.test(pin + telas) && !/pins\/\$\{[^}]+\}\/(hash|salt|erros)/.test(pin + telas), 'o app voltou a gravar ou ler o resumo da senha em pins/{uid}')
    certo(/await trocarPin\(atualPin, pin\)/.test(telas) && /await confirmarSenha\(senhaLogin\); await trocarPin\(null, pin\)/.test(telas), 'trocar a senha deixou de pedir a atual (ou a senha de entrar)')
  },
}
