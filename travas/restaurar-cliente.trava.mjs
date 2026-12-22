// Dono 22/12: "isso é pra tá numa lixeira, quando apagar poder restaurar".
// Apagar vai para a lixeira (aba Registro, igual nos três modelos) e Restaurar devolve como estava, sem senha.
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Lixeira de clientes: Restaurar sem senha devolve como estava': ({ ler }) => {
    const lib = ler('src/lib.ts'), app = ler('src/App.tsx')
    const ap = app.slice(app.indexOf('function Apagados('), app.indexOf('export default function App'))
    certo(/\[`timeadm\/apagados\/\$\{c\.id\}`\]: \{ \.\.\.c, apagado_em: agora \}/.test(lib), 'apagar cliente deixou de guardar tudo na lixeira')
    certo(/status: cli\.status \?\? 'ativo'/.test(lib), 'restaurar voltou a devolver o cliente suspenso')
    certo(/\[`orgaos\/\$\{c\.id\}\/config\/apagado`\]: null/.test(lib), 'restaurar deixou de tirar a marca de apagado')
    certo(ap.includes("'Restaurar'") && !/confirmarPin|CaixasPin/.test(ap), 'restaurar sumiu ou voltou a pedir senha')
    certo(/aba === 'registro' && <><Apagados /.test(app), 'a lixeira deixou de ser a primeira coisa da sua aba')
  },
  'Lixeira tem aba própria nos três modelos e o histórico fica guardado por dentro': ({ ler }) => {
    const casca = ler('src/Casca.tsx'), app = ler('src/App.tsx')
    certo(/\{ a: 'registro', t: 'Lixeira', curto: 'Lixeira', ic: 'trash'/.test(casca), 'a aba Lixeira sumiu do menu')
    certo(/<details className="painel lx-historico">[\s\S]{0,200}<Registro abrir=/.test(app), 'o histórico do Time ADM saiu de dentro da Lixeira (não pode sumir)')
    certo(/A lixeira está vazia/.test(app), 'a Lixeira voltou a sumir quando está vazia')
  },
}
