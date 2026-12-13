// Correções de 13/12 na entrada do dono: caixas do código e código pelo WhatsApp.
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  'Código de 6 números: as caixas ficam lado a lado (não viram tracinhos)': (c) => {
    const css = c.css().replace(/\s+/g, '')
    certo(/\.e2n\.e2-caixas\{[^}]*flex-direction:row/.test(css), 'as caixas do código perderam o "lado a lado" e voltam a virar tracinhos cinza')
  },
  'Entrada do dono: botão "Receber pelo WhatsApp" na tela do código': async (c) => {
    const { TelaCodigo } = await c.carregar('/src/DuasEtapas.tsx')
    const html = c.desenhar(TelaCodigo, { destino: '+55 •• ••••-0000', enviar: async () => '', confirmar: async () => {}, voltar() {}, whats: { enviar: async () => '', confirmar: async () => {} } })
    certo(/Receber pelo WhatsApp/.test(html), 'a tela do código não mostra mais o botão do WhatsApp')
    certo(/whats=\{email\.trim\(\)\.toLowerCase\(\) === DONO/.test(c.ler('src/App.tsx')), 'a entrada não liga mais o código pelo WhatsApp para o dono')
  },
}
