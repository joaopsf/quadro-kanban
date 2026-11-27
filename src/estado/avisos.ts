// Avisos rápidos (toasts) no canto da tela. Um aviso pode ter um botão de ação, como "Tentar de novo".
import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Aviso {
  id: number
  tipo: 'erro' | 'info'
  texto: string
  acao?: { rotulo: string; icone: 'reiniciar' | 'desfazer'; fazer: () => void }
}

const DURACAO = { erro: 9000, info: 5000 }
const MAXIMO = 3

export const useAvisos = defineStore('avisos', () => {
  const lista = ref<Aviso[]>([])
  let proximo = 1
  const relogios = new Map<number, ReturnType<typeof setTimeout>>()

  function fechar(id: number) {
    lista.value = lista.value.filter((a) => a.id !== id)
    clearTimeout(relogios.get(id))
    relogios.delete(id)
  }

  function mostrar(aviso: Omit<Aviso, 'id'>): number {
    const id = proximo++
    lista.value = [...lista.value, { ...aviso, id }]
    // Muitos erros seguidos não podem cobrir a tela: fica só com os mais novos.
    while (lista.value.length > MAXIMO) fechar(lista.value[0]!.id)
    relogios.set(
      id,
      setTimeout(() => fechar(id), DURACAO[aviso.tipo]),
    )
    return id
  }

  /** Roda a ação do aviso e some com ele. */
  function agir(id: number) {
    const aviso = lista.value.find((a) => a.id === id)
    fechar(id)
    aviso?.acao?.fazer()
  }

  return { lista, mostrar, fechar, agir }
})
