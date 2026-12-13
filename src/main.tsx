import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './estilo.css'
import { auth, db } from './lib'
import { ligarSentinela } from './sentinela'
import { Protecao } from './Protecao'
import { sairPorInatividade } from './inatividade'
import { aplicarTema } from './Aparencia'
import { corrigirTecladoIos } from './tecladoIos'

ligarSentinela({ app: 'ADM', db, auth })
aplicarTema()
corrigirTecladoIos()

// Time ADM é o painel mestre: sai sozinho depois de 2 horas parado, em qualquer aparelho
sairPorInatividade(auth, 2, true)

createRoot(document.getElementById('root')!).render(<StrictMode><Protecao><App /></Protecao></StrictMode>)
