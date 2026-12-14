// 14/12 (dono: "o usuário colocar a foto dele no perfil" nos 4 apps): no Time ADM a foto fica no botão Minha foto
// do topo (computador) e em Mais > Minha foto (celular); é recortada e reduzida no aparelho (512 px, JPEG),
// vai para perfis/{uid} no Storage e o endereço para fotos/{uid}. Em Pessoas, a foto aparece no lugar das iniciais.
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  'Foto do perfil: recorte e redução no aparelho e caminho de cada pessoa': (c) => {
    const f = c.ler('src/fotoPerfil.tsx')
    certo(/LADO_FOTO = 512/.test(f) && /toBlob\(ok, 'image\/jpeg'/.test(f), 'a foto deixou de ser reduzida para 512 px no aparelho')
    certo(/`perfis\/\$\{uid\}\/\$\{Date\.now\(\)\}\.jpg`/.test(f) && /ref\(db, `fotos\/\$\{uid\}`\)/.test(f), 'a foto saiu do caminho perfis/{uid} ou de fotos/{uid}')
  },
  'Foto do perfil: botão Minha foto (topo e Mais) e foto em Pessoas': (c) => {
    const app = c.ler('src/App.tsx'), casca = c.ler('src/Casca.tsx'), torre = c.ler('src/Torre.tsx'), css = c.css()
    certo(/<TrocarFoto uid=\{auth\.currentUser\.uid\}/.test(app) && /className="quieto ic-topo btn-minha-foto"/.test(app), 'sumiu o botão Minha foto do topo')
    certo(/t="Minha foto"/.test(casca) && /minhaFoto=\{/.test(app), 'sumiu Minha foto da folha Mais (celular)')
    certo(/<FotoOu uid=\{p\.uid\}>\{ini\(p\.nome\)\}<\/FotoOu>/.test(torre), 'Pessoas deixou de mostrar a foto (ou as iniciais sem foto)')
    certo(/\.fp-img \{[^}]*object-fit:cover/.test(css), 'o estilo da foto sumiu')
  },
}
