/*
 * Pacotão (dono 21/12): "cliquei, já entro". A conta do dono não tem mais visão de ADM logada direto nos apps dos clientes;
 * o botão do cliente no Time ADM pede ao servidor a entrada marcada (acao "cliente") e abre o app já dentro, sem senha.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Clicar no cliente entra direto pela entrada do Time ADM': ({ ler }) => {
    const t = ler('src/Torre.tsx'), e = ler('src/entrarComo.ts')
    certo(/acao: 'cliente'/.test(e) && /export async function entrarNoCliente/.test(e), 'entrarNoCliente sumiu ou não pede a entrada "cliente" ao servidor')
    certo((t.match(/void entrarNoCliente\('(nt|op)', cli\)/g) ?? []).length >= 4, 'algum botão de entrar no cliente (Nosso Time / Time em Campo) voltou a abrir o link sem a entrada do Time ADM')
    certo(!/onClick=\{\(\) => void registrarAcesso\(cli, 'entrou no (Nosso Time|Time em Campo)'\)\}/.test(t), 'um botão de entrar no cliente voltou a só abrir o link')
  },
}
