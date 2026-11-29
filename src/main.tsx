import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './estilo.css'
import { auth } from './lib'
import { sairPorInatividade } from './inatividade'
import { aplicarTema } from './Aparencia'

aplicarTema()

// Time ADM é o painel mestre: sai sozinho depois de 2 horas parado, em qualquer aparelho
sairPorInatividade(auth, 2, true)

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
