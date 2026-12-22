// Dono 22/12: "quando clicar novo cliente no time adm, tem que saber se o cliente vai ser incluso em algum cliente já ativo
// e escolhe caso seja isso, ou será cliente novo". Vale nos três modelos (o Novo cliente é o mesmo em todos).
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Novo cliente pergunta primeiro: cliente novo ou dentro de um ativo': ({ ler }) => {
    const nc = ler('src/NovoCliente.tsx'), app = ler('src/App.tsx')
    certo(/if \(!instituicao && dentroDe && jeito !== 'novo'\)/.test(nc), 'o primeiro passo do Novo cliente sumiu')
    certo(nc.includes('<b>Cliente novo</b>') && nc.includes('<b>Dentro de um cliente ativo</b>'), 'uma das duas escolhas sumiu')
    certo(/onClick=\{\(\) => dentroDe\(c\)\}/.test(nc), 'escolher um cliente ativo deixou de abrir a secretaria nova dentro dele')
    certo(/<NovoCliente [^>]*dentroDe=\{novaSecretaria\}/.test(app), 'o App deixou de ligar a escolha à Nova secretaria')
  },
  'Ao criar um cliente dá para escolher Ativo ou Implantando': ({ ler }) => {
    const nc = ler('src/NovoCliente.tsx')
    certo(/\[\['ativo', 'Ativo'\], \['implantando', 'Implantando'\]\]/.test(nc) && /onClick=\{\(\) => setSituacao\(v\)\}/.test(nc), 'o botão Ativo / Implantando sumiu da criação')
    certo(/status: situacao, criado_em/.test(nc), 'o cliente criado deixou de entrar com a situação escolhida')
  },
}
