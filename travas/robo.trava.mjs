// Travas do robô de telas: alarmes falsos já corrigidos não voltam. A lista fica em robo/travas.mjs,
// porque a varredura do Google também a roda antes de usar o robô (nossotime/gcp/robo-job.sh).
import { travasDoRobo } from '../robo/travas.mjs'

export const travas = Object.fromEntries(travasDoRobo().map(([nome, ok]) => [nome, () => { if (!ok) throw new Error('o erro já corrigido voltou no robô') }]))
