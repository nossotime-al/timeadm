// 15/12 (dono: "quando alguém tentar tirar um print... ela compartilha o print somente com o suporte"):
// o Nosso Time manda o print em suporte_msgs/{uid} com "print" (caminho no Storage); aqui o suporte vê a imagem.
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  'Suporte mostra o print que a pessoa mandou do Nosso Time': (c) => {
    const s = c.ler('src/Suporte.tsx')
    certo(/print\?: string/.test(s) && /\{m\.print && <PrintDaTela caminho=\{m\.print\} \/>\}/.test(s), 'o suporte deixou de mostrar o print enviado')
    certo(/getDownloadURL\(sref\(storage, caminho\)\)/.test(s), 'o print deixou de ser aberto pelo Storage')
  },
}
