// Botões do painel "Simular". Fica guardado por aba (sessionStorage): cada aba pode ter uma rede diferente,
// o que ajuda a ver uma aba falhando enquanto a outra salva.
import { reactive, watch } from 'vue'
import type { ConfigServidor } from '../sync/servidor.ts'

const CHAVE = 'quadro-kanban:simular'
export const PADRAO: ConfigServidor = { latencia: 700, falha: 0 }

function ler(): ConfigServidor {
  try {
    const salvo = JSON.parse(sessionStorage.getItem(CHAVE) ?? 'null') as Partial<ConfigServidor> | null
    return { ...PADRAO, ...salvo }
  } catch {
    return { ...PADRAO }
  }
}

export const simulacao = reactive<ConfigServidor>(ler())

watch(simulacao, (s) => {
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(s))
  } catch {
    // Sem armazenamento (aba anônima bloqueada): segue só na memória.
  }
})
