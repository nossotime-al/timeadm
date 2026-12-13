// Correções de 13/12 na entrada: caixas do código; segunda etapa pelo WhatsApp e app autenticador para todas as contas.
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  'Código de 6 números: as caixas ficam lado a lado (não viram tracinhos)': (c) => {
    const css = c.css().replace(/\s+/g, '')
    certo(/\.e2n\.e2-caixas\{[^}]*flex-direction:row/.test(css), 'as caixas do código perderam o "lado a lado" e voltam a virar tracinhos cinza')
  },
  // Dono 13/12: "Mude as segundas etapas por sms e coloque todas por WhatsApp nos 3" e "Coloque por código autenticador tbm".
  'Segunda etapa: WhatsApp e app autenticador para todas as contas, sem SMS': async (c) => {
    const { TelaCodigo } = await c.carregar('/src/DuasEtapas.tsx')
    const nada = async () => {}
    const duas = c.desenhar(TelaCodigo, { destino: '+55 •• ••••-0000', voltar() {}, metodos: { app: { confirmar: nada }, whats: { enviar: async () => '', confirmar: nada } } })
    certo(/app autenticador/.test(duas) && /Usar o app autenticador|Receber pelo WhatsApp/.test(duas), 'com as duas formas ligadas, a tela do código não deixa trocar entre WhatsApp e app autenticador')
    const so = c.desenhar(TelaCodigo, { destino: '+55 •• ••••-0000', voltar() {}, metodos: { whats: { enviar: async () => '', confirmar: nada } } })
    certo(/pelo WhatsApp/.test(so) && !/app autenticador/.test(so), 'só com o WhatsApp, a tela do código não fala do WhatsApp (ou oferece um app que a pessoa não ligou)')
    certo(!/\bSMS\b/i.test(duas + so), 'a tela do código voltou a falar de SMS')
    const lib = c.ler('src/segundaEtapa.ts')
    certo(!/RecaptchaVerifier|PhoneAuthProvider|verifyPhoneNumber/.test(lib), 'o envio de código por SMS do Firebase voltou')
    certo(/cloudfunctions\.net\/codigoWhats'/.test(lib), 'a entrada não usa mais o servidor do código pelo WhatsApp de todas as contas')
    certo(/TotpMultiFactorGenerator\.assertionForSignIn/.test(lib), 'a entrada não aceita mais o código do app autenticador')
    const app = c.ler('src/App.tsx')
    certo(/metodos=\{metodosDe\(resolvedor, email, senha\)\}/.test(app), 'a tela do código da entrada perdeu as formas da conta')
    certo(!/=== DONO \?/.test(app), 'o código pelo WhatsApp voltou a valer só para o dono')
  },
}
