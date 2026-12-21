/*
 * Pacotão (dono 21/12): os Avisos dos robôs saíram das Configurações do Nosso Time e ficam no Time ADM, aba Robôs (grupo
 * Gestão): em cima os avisos, só para o dono; embaixo o Robô de arquivos como já era.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Avisos dos robôs na aba Robôs do Time ADM, só para o dono': ({ ler }) => {
    const app = ler('src/App.tsx'), casca = ler('src/Casca.tsx'), ar = ler('src/AvisosRobos.tsx'), lib = ler('src/avisoDono.ts')
    certo(/\{aba === 'robo' && <>\{ehDono\(usuario\) && <AvisosRobos \/>\}<RoboArquivos \/><\/>\}/.test(app), 'os Avisos dos robôs saíram da aba Robôs ou deixaram de ser só do dono')
    certo(/\{ a: 'robo', t: 'Robôs', curto: 'Robôs', ic: 'doc', g: 'Gestão' \}/.test(casca), 'a aba voltou a se chamar só "Robô de arquivos" ou saiu do grupo Gestão')
    certo(/<AvisoDono fone=\{a\.fone\} ultimo=\{a\.ultimo\} salvar=\{salvarCelularDono\} testar=\{testarAvisoDono\} \/>/.test(ar), 'o cartão dos avisos sumiu')
    certo(/ref\(db, 'dono_avisos\/whatsapp'\)/.test(lib) && /avisoTesteDono/.test(lib), 'o celular dos avisos mudou de lugar no banco ou o teste sumiu')
  },
}
