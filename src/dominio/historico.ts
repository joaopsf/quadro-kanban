// Desfazer e refazer, sem Vue.
//
// O histórico guarda a mudança "pra frente". Desfazer manda o inverso dela pro servidor, como uma
// operação nova; refazer manda ela de novo. Como o envio pode falhar, cada passo diz de onde veio,
// e `falhou` devolve a entrada pra pilha em que estava: o histórico nunca mostra algo que o
// servidor não aceitou.
import { inverter } from './quadro.ts'
import type { Mudanca } from './tipos.ts'

export interface Entrada {
  id: string
  mudanca: Mudanca
}

export interface Historico {
  desfazer: Entrada[]
  refazer: Entrada[]
}

export type Origem = 'usuario' | 'desfazer' | 'refazer'

export const LIMITE_HISTORICO = 100

export const historicoVazio = (): Historico => ({ desfazer: [], refazer: [] })

/** Ação nova da pessoa: entra no topo e apaga o que dava pra refazer. */
export function registrar(h: Historico, entrada: Entrada): Historico {
  return { desfazer: [...h.desfazer, entrada].slice(-LIMITE_HISTORICO), refazer: [] }
}

export interface Passo {
  historico: Historico
  entrada: Entrada
  /** O que tem que ser enviado e aplicado. */
  mudanca: Mudanca
}

export function desfazer(h: Historico): Passo | null {
  const entrada = h.desfazer.at(-1)
  if (!entrada) return null
  return {
    historico: { desfazer: h.desfazer.slice(0, -1), refazer: [...h.refazer, entrada] },
    entrada,
    mudanca: inverter(entrada.mudanca),
  }
}

export function refazer(h: Historico): Passo | null {
  const entrada = h.refazer.at(-1)
  if (!entrada) return null
  return {
    historico: { desfazer: [...h.desfazer, entrada], refazer: h.refazer.slice(0, -1) },
    entrada,
    mudanca: entrada.mudanca,
  }
}

/** O servidor recusou: desfaz o efeito do passo no histórico. */
export function falhou(h: Historico, origem: Origem, entradaId: string): Historico {
  const sem = (lista: Entrada[]) => lista.filter((e) => e.id !== entradaId)
  if (origem === 'usuario') return { desfazer: sem(h.desfazer), refazer: h.refazer }
  if (origem === 'desfazer') {
    const entrada = h.refazer.find((e) => e.id === entradaId)
    return entrada ? { desfazer: [...h.desfazer, entrada], refazer: sem(h.refazer) } : h
  }
  const entrada = h.desfazer.find((e) => e.id === entradaId)
  return entrada ? { desfazer: sem(h.desfazer), refazer: [...h.refazer, entrada] } : h
}
