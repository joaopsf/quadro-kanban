// Conversa entre abas do mesmo navegador. Por trás é um BroadcastChannel; a store só conhece
// esta interface, e os testes trocam por um canal falso em memória.
import type { Operacao, Quadro } from '../dominio/tipos.ts'

export type Mensagem =
  /** Uma operação que o servidor já aceitou. */
  | { tipo: 'operacao'; aba: string; op: Operacao }
  /** Alguém voltou o quadro pro exemplo. */
  | { tipo: 'reiniciar'; aba: string; quadro: Quadro }

export interface Canal {
  enviar(m: Mensagem): void
  aoReceber(fn: (m: Mensagem) => void): () => void
  fechar(): void
}

export function criarCanal(nome: string): Canal {
  if (typeof BroadcastChannel === 'undefined') return canalMudo()
  const bc = new BroadcastChannel(nome)
  const ouvintes = new Set<(m: Mensagem) => void>()
  bc.addEventListener('message', (e: MessageEvent<Mensagem>) => ouvintes.forEach((fn) => fn(e.data)))
  return {
    // BroadcastChannel não tem targetOrigin: só fala com abas da mesma origem por definição.
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    enviar: (m) => bc.postMessage(m),
    aoReceber(fn) {
      ouvintes.add(fn)
      return () => ouvintes.delete(fn)
    },
    fechar: () => bc.close(),
  }
}

export function canalMudo(): Canal {
  return { enviar() {}, aoReceber: () => () => {}, fechar() {} }
}
