// O que a store usa do mundo de fora. Os testes trocam tudo aqui antes de criar a store:
// API com falha controlada, canal falso, armazenamento em memória e relógio fixo.
import { criarCanal, type Canal } from '../sync/canal.ts'
import { criarApiSimulada, type Api } from '../sync/servidor.ts'
import { simulacao } from './simulacao.ts'

export interface Armazenamento {
  getItem(chave: string): string | null
  setItem(chave: string, valor: string): void
}

export interface Dependencias {
  api: Api
  canal: () => Canal
  armazenamento: Armazenamento | null
  /** Identifica esta aba nas mensagens e nos carimbos. */
  aba: string
  agora: () => number
  novoId: () => string
}

const idCurto = () => Math.random().toString(36).slice(2, 10)

function armazenamentoDoNavegador(): Armazenamento | null {
  try {
    return localStorage
  } catch {
    return null
  }
}

let atuais: Dependencias = {
  api: criarApiSimulada(() => simulacao),
  canal: () => criarCanal('quadro-kanban'),
  armazenamento: armazenamentoDoNavegador(),
  aba: idCurto(),
  agora: () => Date.now(),
  novoId: idCurto,
}

export const dependencias = () => atuais

export function definirDependencias(parcial: Partial<Dependencias>) {
  atuais = { ...atuais, ...parcial }
}
