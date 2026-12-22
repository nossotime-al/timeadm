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
    certo(/aba === 'registro' && [\s\S]{0,700}<Apagados /.test(app), 'a lixeira saiu da aba Registro')
  },
}
