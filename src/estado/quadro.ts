// Store do quadro: atualização otimista, desfazer/refazer e sincronização entre abas.
//
// O estado tem duas camadas:
//   - `confirmado`: o que o servidor já aceitou. É o que vai pro localStorage e pras outras abas.
//   - `pendentes`: operações enviadas que ainda não voltaram.
// O que a tela mostra é `confirmado` com as pendentes aplicadas por cima. Quando uma falha, ela só
// sai da lista e a tela é recalculada: o cartão volta pro lugar sem "desmover" nada na mão, e as
// outras pendentes continuam valendo. É o mesmo modelo de Replicache e do Linear.
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { quadroDeExemplo } from '../dados/exemplo.ts'
import * as H from '../dominio/historico.ts'
import { aplicar, cartoesDaColuna, cartoesTocados, planejarMovimento, type Vizinhos } from '../dominio/quadro.ts'
import type { Cartao, DadosCartao, Mudanca, Operacao, Quadro } from '../dominio/tipos.ts'
import { entre } from '../dominio/ordem.ts'
import type { Mensagem } from '../sync/canal.ts'
import { useAvisos } from './avisos.ts'
import { dependencias } from './dependencias.ts'

export const CHAVE_QUADRO = 'quadro-kanban:quadro-v1'

interface Pendente {
  op: Operacao
  origem: H.Origem
  entradaId: string
}

function pareceQuadro(x: unknown): x is Quadro {
  const q = x as Quadro | null
  return !!q && Array.isArray(q.colunas) && typeof q.cartoes === 'object' && q.cartoes !== null
}

function carregar(): Quadro {
  try {
    const bruto = dependencias().armazenamento?.getItem(CHAVE_QUADRO)
    const salvo: unknown = bruto ? JSON.parse(bruto) : null
    if (pareceQuadro(salvo)) return salvo
  } catch {
    // JSON quebrado: começa do exemplo em vez de travar a tela.
  }
  return quadroDeExemplo()
}

function descrever(m: Mudanca, q: Quadro): string {
  const titulo = (id: string) => `"${q.cartoes[id]?.titulo ?? 'cartão'}"`
  switch (m.tipo) {
    case 'mover':
      return `mover ${titulo(m.movimentos.find((x) => x.de.colunaId !== x.para.colunaId)?.cartaoId ?? m.movimentos[0]!.cartaoId)}`
    case 'editar':
      return `editar ${titulo(m.cartaoId)}`
    case 'criar':
      return `criar "${m.cartao.titulo}"`
    case 'remover':
      return `excluir "${m.cartao.titulo}"`
    case 'limite':
      return 'mudar o limite da coluna'
  }
}

/** Linha do "Últimos envios" do painel Simular: mostra o que de fato foi pro servidor. */
export interface Envio {
  id: string
  resumo: string
  situacao: 'enviando' | 'ok' | 'falhou'
}

export function resumoTecnico(m: Mudanca): string {
  switch (m.tipo) {
    case 'mover':
      return m.movimentos.map((x) => `${x.cartaoId} → ${x.para.colunaId} "${x.para.ordem}"`).join(', ')
    case 'editar':
      return `editar ${m.cartaoId}`
    case 'criar':
      return `criar ${m.cartao.id} em ${m.cartao.colunaId} "${m.cartao.ordem}"`
    case 'remover':
      return `excluir ${m.cartao.id}`
    case 'limite':
      return `limite de ${m.colunaId}: ${m.depois ?? 'nenhum'}`
  }
}

const MAXIMO_ENVIOS = 6

export const useQuadro = defineStore('quadro', () => {
  const deps = dependencias()
  const avisos = useAvisos()

  const confirmado = shallowRef<Quadro>(carregar())
  const pendentes = shallowRef<Pendente[]>([])
  const historico = shallowRef<H.Historico>(H.historicoVazio())
  /** Último aviso pra leitor de tela (anúncios do arrastar e do desfazer). */
  const anuncio = ref('')
  const envios = ref<Envio[]>([])

  function registrarEnvio(id: string, situacao: Envio['situacao'], resumo = '') {
    const existente = envios.value.find((e) => e.id === id)
    if (existente) existente.situacao = situacao
    else envios.value = [{ id, resumo, situacao }, ...envios.value].slice(0, MAXIMO_ENVIOS)
  }

  const quadro = computed(() => pendentes.value.reduce((q, p) => aplicar(q, p.op), confirmado.value))
  const salvando = computed(() => new Set(pendentes.value.flatMap((p) => cartoesTocados(p.op))))
  const podeDesfazer = computed(() => historico.value.desfazer.length > 0)
  const podeRefazer = computed(() => historico.value.refazer.length > 0)

  // Relógio de Lamport: nunca repete nem volta, mesmo com duas ações no mesmo milissegundo
  // ou com uma mensagem de outra aba com o relógio um pouco à frente.
  let ultimoT = 0
  function carimbar() {
    ultimoT = Math.max(deps.agora(), ultimoT + 1)
    return { t: ultimoT, aba: deps.aba }
  }

  function salvar() {
    try {
      deps.armazenamento?.setItem(CHAVE_QUADRO, JSON.stringify(confirmado.value))
    } catch {
      // Cota cheia ou armazenamento bloqueado: o quadro segue na memória.
    }
  }

  const canal = deps.canal()
  canal.aoReceber((m: Mensagem) => {
    if (m.aba === deps.aba) return
    if (m.tipo === 'operacao') {
      ultimoT = Math.max(ultimoT, m.op.carimbo.t)
      confirmado.value = aplicar(confirmado.value, m.op)
    } else {
      confirmado.value = m.quadro
      historico.value = H.historicoVazio()
    }
  })

  async function executar(mudanca: Mudanca, origem: H.Origem = 'usuario', entradaId?: string): Promise<boolean> {
    const op: Operacao = { ...mudanca, id: deps.novoId(), carimbo: carimbar() }
    const entrada = entradaId ?? op.id
    if (origem === 'usuario') historico.value = H.registrar(historico.value, { id: entrada, mudanca })
    const pendente: Pendente = { op, origem, entradaId: entrada }
    // Descrição tirada antes de aplicar: um cartão criado ou excluído ainda está no quadro certo.
    const descricao = descrever(mudanca, mudanca.tipo === 'criar' ? aplicar(quadro.value, op) : quadro.value)
    pendentes.value = [...pendentes.value, pendente]
    registrarEnvio(op.id, 'enviando', resumoTecnico(mudanca))

    try {
      await deps.api.enviar(op)
    } catch {
      registrarEnvio(op.id, 'falhou')
      pendentes.value = pendentes.value.filter((p) => p !== pendente)
      historico.value = H.falhou(historico.value, origem, entrada)
      avisos.mostrar({
        tipo: 'erro',
        texto: `Não deu pra ${descricao}. O quadro voltou como estava.`,
        acao: { rotulo: 'Tentar de novo', icone: 'reiniciar', fazer: () => void executar(mudanca) },
      })
      anuncio.value = `Erro ao salvar. Não deu pra ${descricao}.`
      return false
    }

    registrarEnvio(op.id, 'ok')
    pendentes.value = pendentes.value.filter((p) => p !== pendente)
    confirmado.value = aplicar(confirmado.value, op)
    salvar()
    canal.enviar({ tipo: 'operacao', aba: deps.aba, op })
    return true
  }

  // Ações da tela -------------------------------------------------------------------------

  function mover(cartaoId: string, colunaId: string, vizinhos: Vizinhos) {
    const m = planejarMovimento(quadro.value, cartaoId, colunaId, vizinhos)
    return m ? executar(m) : Promise.resolve(false)
  }

  function editar(cartaoId: string, depois: DadosCartao) {
    const c = quadro.value.cartoes[cartaoId]
    if (!c) return Promise.resolve(false)
    const antes: DadosCartao = { titulo: c.titulo, etiquetas: [...c.etiquetas], responsavel: c.responsavel }
    const igual =
      antes.titulo === depois.titulo &&
      antes.responsavel === depois.responsavel &&
      antes.etiquetas.toSorted().join() === depois.etiquetas.toSorted().join()
    return igual ? Promise.resolve(false) : executar({ tipo: 'editar', cartaoId, antes, depois })
  }

  function criar(colunaId: string, titulo: string, dados?: Partial<DadosCartao>) {
    const ultimo = cartoesDaColuna(quadro.value, colunaId).at(-1)
    const cartao: Cartao = {
      id: `c-${deps.novoId()}`,
      colunaId,
      ordem: entre(ultimo?.ordem ?? null, null),
      titulo: titulo.trim(),
      etiquetas: dados?.etiquetas ?? [],
      responsavel: dados?.responsavel ?? null,
    }
    return executar({ tipo: 'criar', cartao })
  }

  async function remover(cartaoId: string) {
    const cartao = quadro.value.cartoes[cartaoId]
    if (!cartao) return false
    const semCarimbo: Cartao = { ...cartao, etiquetas: [...cartao.etiquetas] }
    delete semCarimbo.carimbos
    const ok = await executar({ tipo: 'remover', cartao: semCarimbo })
    if (ok) {
      avisos.mostrar({
        tipo: 'info',
        texto: `"${cartao.titulo}" foi excluído.`,
        acao: { rotulo: 'Desfazer', icone: 'desfazer', fazer: () => void executar({ tipo: 'criar', cartao: semCarimbo }) },
      })
    }
    return ok
  }

  function definirLimite(colunaId: string, limite: number | null) {
    const coluna = quadro.value.colunas.find((c) => c.id === colunaId)
    if (!coluna || coluna.limiteWip === limite) return Promise.resolve(false)
    return executar({ tipo: 'limite', colunaId, antes: coluna.limiteWip, depois: limite })
  }

  function desfazer() {
    const passo = H.desfazer(historico.value)
    if (!passo) return Promise.resolve(false)
    historico.value = passo.historico
    anuncio.value = `Desfeito: ${descrever(passo.entrada.mudanca, quadro.value)}.`
    return executar(passo.mudanca, 'desfazer', passo.entrada.id)
  }

  function refazer() {
    const passo = H.refazer(historico.value)
    if (!passo) return Promise.resolve(false)
    historico.value = passo.historico
    anuncio.value = `Refeito: ${descrever(passo.entrada.mudanca, quadro.value)}.`
    return executar(passo.mudanca, 'refazer', passo.entrada.id)
  }

  /** Volta pro quadro de exemplo em todas as abas. */
  function reiniciar() {
    confirmado.value = quadroDeExemplo()
    pendentes.value = []
    historico.value = H.historicoVazio()
    salvar()
    canal.enviar({ tipo: 'reiniciar', aba: deps.aba, quadro: confirmado.value })
  }

  function anunciar(texto: string) {
    // Troca por vazio antes pra repetir a mesma frase ser lida de novo.
    anuncio.value = ''
    queueMicrotask(() => (anuncio.value = texto))
  }

  return {
    quadro,
    confirmado,
    pendentes,
    salvando,
    historico,
    podeDesfazer,
    podeRefazer,
    anuncio,
    envios,
    executar,
    mover,
    editar,
    criar,
    remover,
    definirLimite,
    desfazer,
    refazer,
    reiniciar,
    anunciar,
    fecharCanal: () => canal.fechar(),
  }
})
