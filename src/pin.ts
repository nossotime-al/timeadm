import { get, ref, set } from 'firebase/database'
import { db } from './lib'

/*
 * Senha de 6 dígitos do dono (pedido 29/11): pedida antes de apagar, suspender ou restaurar.
 * É diferente da senha de login. Guardada só como hash (PBKDF2-SHA256 + sal), em timeadm/perfil/pin.
 * Só o dono lê e grava (regra do banco de timeadm).
 */
const ITER = 200_000
const caminho = 'timeadm/perfil/pin'
type Guardado = { hash: string; salt: string; iter: number; criado_em: number }

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
const deHex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (h) => parseInt(h, 16))

async function derivar(pin: string, salt: Uint8Array, iter: number): Promise<string> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, base, 256)
  return hex(new Uint8Array(bits))
}

export const formatoPin = (pin: string) => /^\d{6}$/.test(pin)

export async function temPin(): Promise<boolean> {
  const s = await get(ref(db, caminho)).catch(() => null)
  return Boolean(s?.exists())
}

/** Cria (ou troca) a senha de 6 dígitos. */
export async function criarPin(pin: string) {
  if (!formatoPin(pin)) throw new Error('A senha tem que ter 6 números.')
  if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) throw new Error('Escolha uma senha menos óbvia (sem 111111 nem 123456).')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const g: Guardado = { hash: await derivar(pin, salt, ITER), salt: hex(salt), iter: ITER, criado_em: Date.now() }
  await set(ref(db, caminho), g)
}

/* Trava: 5 erros seguidos bloqueiam por 1 min; cada novo ciclo dobra, até 30 min. Fica no banco, então vale em qualquer aparelho. */
type Erros = { n: number; ate: number; ciclos: number }
const cEr = 'timeadm/perfil/pin_erros'
async function lerErros(): Promise<Erros> {
  const s = await get(ref(db, cEr)).catch(() => null)
  return (s?.val() as Erros | null) ?? { n: 0, ate: 0, ciclos: 0 }
}

/** Confere a senha de 6 dígitos. Lança erro se não bater ou se estiver bloqueada. */
export async function confirmarPin(pin: string) {
  const e = await lerErros()
  const falta = e.ate - Date.now()
  if (falta > 0) throw new Error(`Muitas tentativas erradas. Tente de novo em ${Math.ceil(falta / 60000)} min.`)
  const s = await get(ref(db, caminho))
  if (!s.exists()) throw new Error('Crie sua senha de 6 dígitos antes (no topo da tela).')
  const g = s.val() as Guardado
  const h = await derivar(pin, deHex(g.salt), g.iter)
  if (h === g.hash) { if (e.n || e.ciclos) await set(ref(db, cEr), null); return }
  const n = e.n + 1
  if (n >= 5) {
    const ciclos = e.ciclos + 1
    const min = Math.min(30, 2 ** (ciclos - 1))
    await set(ref(db, cEr), { n: 0, ate: Date.now() + min * 60000, ciclos })
    throw new Error(`Senha errada 5 vezes. Bloqueado por ${min} min.`)
  }
  await set(ref(db, cEr), { n, ate: 0, ciclos: e.ciclos })
  throw new Error(`Senha de 6 dígitos errada. Faltam ${5 - n} tentativas.`)
}
