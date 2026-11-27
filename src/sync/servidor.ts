// "API" do quadro. O app roda no GitHub Pages, sem back-end, então o servidor é simulado,
// mas com o contrato de um de verdade: demora pra responder e às vezes recusa.
// A latência e a chance de falha vêm do painel "Simular".
import type { Operacao } from '../dominio/tipos.ts'

export interface Api {
  enviar(op: Operacao): Promise<void>
}

export class ErroServidor extends Error {
  readonly status: number
  constructor(status: number) {
    super(`O servidor respondeu ${status}`)
    this.status = status
    this.name = 'ErroServidor'
  }
}

export interface ConfigServidor {
  /** Milissegundos até responder. */
  latencia: number
  /** Chance de falhar, de 0 a 100. */
  falha: number
}

export function criarApiSimulada(
  config: () => ConfigServidor,
  sorteio: () => number = Math.random,
  esperar: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Api {
  return {
    async enviar() {
      const { latencia, falha } = config()
      // Lê a chance de falha na hora do envio, mas sorteia depois da espera, como um servidor que cai no meio.
      await esperar(latencia)
      if (sorteio() * 100 < falha) throw new ErroServidor(503)
    },
  }
}
