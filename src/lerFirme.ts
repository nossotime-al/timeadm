/*
 * Dono 22/12: "No Time ADM esse erro aí fica aparecendo toda hora. Eu atualizo, ele sai" (faixa "O banco recusou a gravação").
 * Causa: a lista de clientes é lida logo depois de entrar (e de novo a cada saída por inatividade + nova entrada). Nesse
 * instante o banco às vezes ainda não recebeu o login novo e recusa a LEITURA uma vez; a faixa ficava presa na tela,
 * com o texto de gravação, até atualizar a página.
 * Agora: recusa passageira renova o login e lê de novo sozinha; a faixa só aparece se o banco recusar de verdade
 * (todas as tentativas), com o texto certo de leitura, e some sozinha quando a leitura dá certo.
 */
export const recusado = (e: unknown) =>
  /permission.denied|unauthorized/i.test(String((e as { code?: string })?.code ?? '') + ' ' + String((e as Error)?.message ?? e ?? ''))

export async function lerFirme<T>(
  ler: () => Promise<T>,
  renovar: () => Promise<unknown>,
  esperar: (ms: number) => Promise<unknown> = (ms) => new Promise((r) => setTimeout(r, ms)),
  tentativas = 4,
): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await ler() } catch (e) {
      if (!recusado(e) || i >= tentativas - 1) throw e
      await renovar().catch(() => undefined)
      await esperar(700 * (i + 1))
    }
  }
}
