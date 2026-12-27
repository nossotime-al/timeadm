import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './estilo.css'
import { auth, db } from './lib'
import { ligarSentinela } from './sentinela'
import { ligarAnexoSeguro } from './anexoSeguro'
import { Protecao } from './Protecao'
import { sairPorInatividade } from './inatividade'
import { aplicarTema } from './Aparencia'
import { corrigirTecladoIos } from './tecladoIos'
import { ligarTermo } from './termo/ligar'

// dono 27/12: anexo só abre para quem pode ver (o servidor confere o crachá antes de entregar)
ligarAnexoSeguro(async () => { await auth.authStateReady(); return auth.currentUser ? auth.currentUser.getIdToken() : null })
ligarSentinela({ app: 'ADM', db, auth })
// dono 27/12: antes de o aparelho pedir microfone, câmera ou a tela, o app explica para que serve
ligarTermo()
aplicarTema()
corrigirTecladoIos()

// dono 27/12 ("Instalar app no Android não está funcionando"): o Time ADM instala no Android, no computador e no iPhone.
// Chrome, Firefox e Edge do iPhone (aba) ficam sem microfone em página com service worker: lá ele não entra.
// Trava: travas/instalar-android.trava.mjs
if ('serviceWorker' in navigator && !/(iPhone|iPad|iPod).*(CriOS|FxiOS|EdgiOS)/.test(navigator.userAgent)) navigator.serviceWorker.register('./sw.js').catch(() => {})

// Time ADM é o painel mestre: sai sozinho depois de 2 horas parado, em qualquer aparelho
sairPorInatividade(auth, 2, true)

createRoot(document.getElementById('root')!).render(<StrictMode><Protecao><App /></Protecao></StrictMode>)
