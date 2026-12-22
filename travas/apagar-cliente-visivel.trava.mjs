/*
 * Dono 22/12: "nao vi opcao de apagar cliente no time adm" / "tem nao". Causa: nos modelos Aurora e Marca as abas dos Ajustes
 * ficavam numa linha só, sem barra de rolagem, e a última (Apagar) ficava fora da tela. Agora as abas quebram linha.
 * O apagar continua com o nome do cliente e a senha de 6 dígitos (dono: "deixa senha"), e vai para a lixeira de 30 dias.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Apagar cliente à vista nos três modelos, com nome e senha': ({ ler }) => {
    const a = ler('src/App.tsx'), css = ler('src/aparencias.css')
    certo(/\['apagar', 'Apagar'\]\]/.test(a) && /\['Zona de risco', \['apagar'\]\]/.test(a), 'a opção Apagar saiu dos Ajustes do cliente')
    certo(/\.aj-abas\{flex-wrap:wrap!important;overflow-x:visible/.test(css), 'as abas dos Ajustes voltaram a ficar numa linha só (o Apagar some da tela)')
    const f = a.slice(a.indexOf("{modo === 'apagar' && ("), a.indexOf("{modo === 'convite' &&"))
    certo(/nomeApagar\.trim\(\) !== c\.nome/.test(f) && /await confirmarPin\(senhaApagar\); await apagarCliente\(c\)/.test(f) && /<CaixasPin valor=\{senhaApagar\}/.test(f), 'apagar cliente deixou de pedir o nome e a senha de 6 dígitos')
  },
  // dono 22/12: "Aqui amarelo tem que ser o nome clientes ativos" (botão amarelo da tela grande)
  'Botão amarelo da tela grande se chama "Clientes ativos"': ({ ler }) => {
    const t = ler('src/TelaGrande.tsx')
    certo(/<IcPredio \/>Clientes ativos<\/button>/.test(t) && !/Prefeituras e secretarias<\/button>/.test(t), 'o botão amarelo voltou a se chamar "Prefeituras e secretarias"')
  },
}
