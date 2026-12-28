import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib'

/* PDF de perguntas e respostas (dono 28/12: "Crie também essas memórias das respostas em PDF para ambos"): o que o Timi sabe e o que aprendeu com o Gemini. */
export type FolhaMemoria = { titulo: string; sub: string; numeros: { v: string; t: string }[]; grupos: { nome: string; itens: { p: string; r?: string; nota?: string }[] }[]; vazio: string }
const W = 595.28, H = 841.89, M = 44, LARG = W - 2 * M
const TINTA = rgb(0.08, 0.14, 0.23), SUAVE = rgb(0.4, 0.46, 0.54), LINHA = rgb(0.87, 0.9, 0.93), AZUL = rgb(0.06, 0.21, 0.34)

/** A fonte do PDF não tem emoji nem alguns sinais: tira só o que ela não desenha. */
function limpo(f: PDFFont, t: string) {
  let s = ''; for (const c of t.replace(/\s+/g, ' ')) { try { f.encodeText(c); s += c } catch { /* sem esse sinal */ } }
  return s.trim()
}
export function quebrar(f: PDFFont, texto: string, tam: number, larg: number): string[] {
  const linhas: string[] = []
  for (const par of texto.split('\n')) {
    let l = ''
    for (let w of limpo(f, par).split(' ')) {
      // palavra maior que a linha (um endereço): corta no meio
      while (f.widthOfTextAtSize(w, tam) > larg) { let n = w.length; while (f.widthOfTextAtSize(w.slice(0, n), tam) > larg) n--; if (l) { linhas.push(l); l = '' } linhas.push(w.slice(0, n)); w = w.slice(n) }
      const t = l ? `${l} ${w}` : w
      if (f.widthOfTextAtSize(t, tam) > larg) { linhas.push(l); l = w } else l = t
    }
    if (l) linhas.push(l)
  }
  return linhas
}
export async function pdfMemoria(x: FolhaMemoria): Promise<Uint8Array> {
  const doc = await PDFDocument.create(); doc.setTitle(x.titulo); doc.setLanguage('pt-BR')
  const n = await doc.embedFont(StandardFonts.Helvetica), b = await doc.embedFont(StandardFonts.HelveticaBold)
  let pg = doc.addPage([W, H]), y = H - M
  const cabe = (alt: number) => { if (y - alt < M + 20) { pg = doc.addPage([W, H]); y = H - M } }
  const escreve = (t: string, f: PDFFont, tam: number, cor = TINTA, entre = 1.35) => { for (const l of quebrar(f, t, tam, LARG)) { cabe(tam * entre); y -= tam * entre; pg.drawText(l, { x: M, y, size: tam, font: f, color: cor }) } }
  escreve(x.titulo, b, 22, AZUL); y -= 2; escreve(x.sub, n, 10, SUAVE); y -= 16
  const c = LARG / x.numeros.length; cabe(60)
  x.numeros.forEach((k, i) => {
    pg.drawText(limpo(b, k.v), { x: M + i * c, y: y - 24, size: 24, font: b, color: TINTA })
    quebrar(n, k.t, 9, c - 12).slice(0, 3).forEach((l, j) => pg.drawText(l, { x: M + i * c, y: y - 40 - j * 11, size: 9, font: n, color: SUAVE }))
  })
  y -= 84
  let num = 0
  if (!x.grupos.some((g) => g.itens.length)) escreve(x.vazio, n, 11, SUAVE)
  for (const g of x.grupos) {
    if (!g.itens.length) continue
    cabe(70); y -= 12; escreve(g.nome, b, 13, AZUL); y -= 6; pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: LINHA }); y -= 4
    for (const i of g.itens) {
      // a pergunta nunca fica sozinha no pé da folha
      cabe(quebrar(b, `${num + 1}. ${i.p}`, 10.5, LARG).length * 14.2 + 34); y -= 5
      escreve(`${++num}. ${i.p}`, b, 10.5); if (i.r) escreve(i.r, n, 10); if (i.nota) escreve(i.nota, n, 8.5, SUAVE)
    }
  }
  const ps = doc.getPages()
  ps.forEach((p, i) => { p.drawText('Nosso Time · Time ADM', { x: M, y: 24, size: 8, font: n, color: SUAVE }); const t = `${i + 1} de ${ps.length}`; p.drawText(t, { x: W - M - n.widthOfTextAtSize(t, 8), y: 24, size: 8, font: n, color: SUAVE }) })
  return doc.save()
}
