/*
 * Dono 22/12: "Pq parece branco no nome nosso time já crie trava". O fundo geral dos botões (Marca #EEF2F8, Aurora branco)
 * cobria a marca do topo, e a logo branca do Nosso Time sumia. O botão da marca no topo tem que ficar sem fundo.
 */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Nome Nosso Time no topo nítido (botão da marca sem fundo) nos três modelos': ({ css }) => {
    const c = css()
    certo(/:is\(\[data-tema=aurora\],\[data-tema=cockpit\],\[data-tema=marca\]\) \.app \.topo button\.ir-inicio,\s*:is\(\[data-tema=aurora\],\[data-tema=cockpit\],\[data-tema=marca\]\) \.app \.topo button\.ir-inicio:not\(:disabled\):hover\{background:transparent;border-color:transparent;box-shadow:none\}/.test(c), 'o fundo claro voltou a cobrir o nome Nosso Time no topo')
    certo(/\.ap-marca \.topo \.marca-logo\{display:block;height:26px;filter:brightness\(0\) invert\(1\)\}/.test(c), 'a logo do topo no modelo Marca deixou de ser clara sobre o azul')
  },
}
