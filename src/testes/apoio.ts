// Peças falsas pros testes: servidor que responde quando o teste manda, canal entre abas em memória
// e armazenamento em memória. Nada de sleep: o teste decide a ordem dos acontecimentos.
import { createPinia, setActivePinia } from 'pinia'
import { definirDependencias, type Armazenamento } from '../estado/dependencias.ts'
import { useQuadro } from '../estado/quadro.ts'
import type { Operacao } from '../dominio/tipos.ts'
import type { Canal, Mensagem } from '../sync/canal.ts'
import { ErroServidor, type Api } from '../sync/servidor.ts'

export interface Chamada {
  op: Operacao
  aceitar(): Promise<void>
  recusar(): Promise<void>
}

/** Servidor que segura cada envio até o teste aceitar ou recusar. */
export function servidorNaMao() {
  const chamadas: Chamada[] = []
  const api: Api = {
    enviar: (op) =>
      new Promise<void>((resolver, rejeitar) => {
        chamadas.push({
          op,
          aceitar: async () => {
            resolver()
            await esperarMicrotarefas()
          },
          recusar: async () => {
            rejeitar(new ErroServidor(503))
            await esperarMicrotarefas()
          },
        })
      }),
  }
  return { api, chamadas }
}

/** Servidor que aceita tudo na hora. */
export const servidorQueAceita = (): Api => ({ enviar: () => Promise.resolve() })

export async function esperarMicrotarefas() {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

/** Imita o BroadcastChannel: cada mensagem chega em todas as outras abas, depois de serializada. */
export function redeDeAbas() {
  const canais: { ouvintes: Set<(m: Mensagem) => void> }[] = []
  const enviadas: Mensagem[] = []
  let segurando = false
  const fila: (() => void)[] = []

  function novoCanal(): Canal {
    const eu = { ouvintes: new Set<(m: Mensagem) => void>() }
    canais.push(eu)
    return {
      enviar(m) {
        enviadas.push(m)
        const copia = structuredClone(m)
        const entregar = () => canais.filter((c) => c !== eu).forEach((c) => c.ouvintes.forEach((fn) => fn(structuredClone(copia))))
        if (segurando) fila.push(entregar)
        else entregar()
      },
      aoReceber(fn) {
        eu.ouvintes.add(fn)
        return () => eu.ouvintes.delete(fn)
      },
      fechar() {
        canais.splice(canais.indexOf(eu), 1)
      },
    }
  }

  return {
    novoCanal,
    enviadas,
    /** Segura as entregas (pra simular mensagens que se cruzam) até `soltar`. */
    segurar: () => (segurando = true),
    soltar(ordem: 'na-ordem' | 'invertido' = 'na-ordem') {
      segurando = false
      const todas = fila.splice(0)
      ;(ordem === 'invertido' ? todas.toReversed() : todas).forEach((f) => f())
    },
  }
}

export function memoria(): Armazenamento & { dados: Map<string, string> } {
  const dados = new Map<string, string>()
  return { dados, getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => void dados.set(k, v) }
}

let relogio = 1_000
let ids = 0

/** Cria uma "aba": uma store nova com as dependências dadas. */
export function abrirAba(opcoes: { aba: string; api: Api; canal: () => Canal; armazenamento: Armazenamento }) {
  definirDependencias({ ...opcoes, agora: () => relogio, novoId: () => `${opcoes.aba}${++ids}` })
  setActivePinia(createPinia())
  return useQuadro()
}

/** Anda o relógio falso (os carimbos usam ele). */
export const avancarRelogio = (ms = 10) => (relogio += ms)
