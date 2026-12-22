/*
 * Pacotão item 7 (dono 21/12): Pessoas busca qualquer usuário dos apps de todos os clientes por nome ou e-mail,
 * com editar, excluir e entrar no painel da pessoa (o menu de sempre, sem função repetida). Convidar é um botão à parte.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Pessoas busca em todos os clientes e Convidar é um botão à parte': ({ ler }) => {
    const a = ler('src/App.tsx')
    certo(/function BuscaPessoas\(/.test(a) && /for \(const c of clientes\) void carregarUm\(c\)/.test(a), 'a busca deixou de ler as pessoas de todos os clientes')
    certo(/normal\(`\$\{p\.nome\} \$\{p\.email \?\? ''\}`\)\.includes\(b\)/.test(a), 'a busca deixou de achar por nome ou e-mail')
    certo(/<Pessoas cli=\{c\} pessoas=\{l\} clientes=\{clientes\} recarregar=\{\(\) => carregarUm\(c\)\} semTitulo \/>/.test(a), 'o resultado deixou de usar a lista de Pessoas de sempre (editar, excluir e entrar no painel)')
    certo(/\{aba === 'convites' && <AbaPessoas /.test(a) && /\{convidar \? <>\{equipe\}<Convites clientes=\{clientes\} \/><\/> : <BuscaPessoas clientes=\{clientes\} \/>\}/.test(a), 'Convidar deixou de ser um botão à parte da busca de pessoas')
  },
}
