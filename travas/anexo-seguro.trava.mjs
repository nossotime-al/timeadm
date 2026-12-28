/*
 * Dono 27/12 ("Publicar e corrigir"): anexo de um cliente não abre para outro. O Time ADM abre os anexos pelo servidor
 * (anexoSeguro), e a importação da Saúde não grava mais link com chave. Só a logo do cliente (pública) usa getDownloadURL.
 */
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { conferirAnexo } from './anexo-comum.mjs'
const raiz = join(fileURLToPath(new URL('.', import.meta.url)), '..')
export const travas = {
  'Anexo só abre para quem pode ver (pelo servidor, sem link com chave)': () => {
    const p = conferirAnexo(raiz, { modulo: 'src/anexoSeguro.ts', mains: ['src/main.tsx'], permitidos: ['src/lib.ts', 'src/fotoPerfil.tsx', 'src/Suporte.tsx'] })
    if (p.length) throw new Error(p.join('; '))
  },
}
