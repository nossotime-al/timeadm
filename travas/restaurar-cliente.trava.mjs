// Dono 22/12: "isso é pra tá numa lixeira, quando apagar poder restaurar".
// Apagar vai para a lixeira (aba Registro, em todos os modelos) e Restaurar devolve como estava, sem senha.
import { readFileSync } from 'node:fs'
export const travas = (certo) => {
  const lib = readFileSync('src/lib.ts', 'utf8'), app = readFileSync('src/App.tsx', 'utf8')
  const ap = app.slice(app.indexOf('function Apagados('), app.indexOf('export default function App'))
  certo(/\[`timeadm\/apagados\/\$\{c\.id\}`\]: \{ \.\.\.c, apagado_em: agora \}/.test(lib), 'Apagar cliente guarda tudo na lixeira')
  certo(/status: cli\.status \?\? 'ativo'/.test(lib), 'Restaurar devolve o cliente com o status que tinha (não suspenso)')
  certo(/\[`orgaos\/\$\{c\.id\}\/config\/apagado`\]: null/.test(lib), 'Restaurar tira a marca de apagado')
  certo(ap.includes('Restaurar') && !/confirmarPin|CaixasPin/.test(ap), 'Restaurar aparece e não pede senha')
  certo(/aba === 'registro' && [\s\S]{0,600}<Apagados /.test(app), 'Lixeira fica na aba Registro, comum aos três modelos')
}
