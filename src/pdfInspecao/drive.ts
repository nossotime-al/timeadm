/** Foto da nuvem (Firebase Storage). Se o navegador bloquear, o PDF sai sem ela e conta quantas faltaram. */
export async function baixarFoto(url: string): Promise<Blob | null> {
  try { const r = await fetch(url); return r.ok ? await r.blob() : null } catch { return null }
}
