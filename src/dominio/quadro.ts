// Regras do quadro, sem Vue: ordenar, planejar um movimento, aplicar e desfazer operações, filtrar.
// A tela e a store só chamam estas funções. Tudo devolve objeto novo; nada é alterado no lugar.
import { comparar, entre, varias } from './ordem.ts'
import type { Carimbo, Cartao, Mudanca, Movimento, Operacao, Quadro } from './tipos.ts'

export function compararCarimbo(a: Carimbo, b: Carimbo): number {
  return a.t - b.t || comparar(a.aba, b.aba)
}

/** Ordem da coluna: pela chave e, se duas chaves empatarem (duas abas no mesmo vão), pelo id. Assim todo mundo vê a mesma ordem. */
export function compararCartoes(a: Cartao, b: Cartao): number {
  return comparar(a.ordem, b.ordem) || comparar(a.id, b.id)
}

export function cartoesDaColuna(quadro: Quadro, colunaId: string): Cartao[] {
  return Object.values(quadro.cartoes)
    .filter((c) => c.colunaId === colunaId)
    .toSorted(compararCartoes)
}

export interface Vizinhos {
  anterior: string | null
  proximo: string | null
}

/** Quem fica antes e depois de quem cai na posição `indice` de uma lista (que já não tem o cartão arrastado). */
export function vizinhosNoIndice(lista: readonly Cartao[], indice: number): Vizinhos {
  const i = Math.max(0, Math.min(indice, lista.length))
  return { anterior: lista[i - 1]?.id ?? null, proximo: lista[i]?.id ?? null }
}

/**
 * Monta o movimento pra pôr o cartão entre `anterior` e `proximo` na coluna.
 * No caso normal só o cartão movido ganha chave nova. Se os dois vizinhos tiverem a mesma chave
 * (raro: duas abas soltaram no mesmo vão), a coluna é renumerada nesse movimento.
 * Devolve `null` se o cartão já está ali.
 */
export function planejarMovimento(quadro: Quadro, cartaoId: string, colunaId: string, vizinhos: Vizinhos): Mudanca | null {
  const cartao = quadro.cartoes[cartaoId]
  if (!cartao || !quadro.colunas.some((c) => c.id === colunaId)) return null
  const anterior = vizinhos.anterior ? quadro.cartoes[vizinhos.anterior] : undefined
  const proximo = vizinhos.proximo ? quadro.cartoes[vizinhos.proximo] : undefined
  if (anterior?.id === cartaoId || proximo?.id === cartaoId) return null

  const a = anterior?.ordem ?? null
  const b = proximo?.ordem ?? null
  const de = { colunaId: cartao.colunaId, ordem: cartao.ordem }

  if (cartao.colunaId === colunaId && (a === null || a < cartao.ordem) && (b === null || cartao.ordem < b)) return null

  if (a === null || b === null || a < b) {
    return { tipo: 'mover', movimentos: [{ cartaoId, de, para: { colunaId, ordem: entre(a, b) } }] }
  }

  // Vizinhos empatados: não existe chave entre eles. Renumera a coluna de destino.
  const lista = cartoesDaColuna(quadro, colunaId).filter((c) => c.id !== cartaoId)
  const pos = anterior ? lista.findIndex((c) => c.id === anterior.id) + 1 : 0
  lista.splice(pos, 0, cartao)
  const chaves = varias(null, null, lista.length)
  const movimentos: Movimento[] = []
  lista.forEach((c, i) => {
    const ordem = chaves[i]!
    if (c.id === cartaoId || c.ordem !== ordem) {
      movimentos.push({ cartaoId: c.id, de: { colunaId: c.colunaId, ordem: c.ordem }, para: { colunaId, ordem } })
    }
  })
  return { tipo: 'mover', movimentos }
}

/** A operação que desfaz esta. */
export function inverter(m: Mudanca): Mudanca {
  switch (m.tipo) {
    case 'mover':
      return { tipo: 'mover', movimentos: m.movimentos.map((x) => ({ cartaoId: x.cartaoId, de: x.para, para: x.de })).toReversed() }
    case 'editar':
      return { tipo: 'editar', cartaoId: m.cartaoId, antes: m.depois, depois: m.antes }
    case 'criar':
      return { tipo: 'remover', cartao: m.cartao }
    case 'remover':
      return { tipo: 'criar', cartao: m.cartao }
    case 'limite':
      return { tipo: 'limite', colunaId: m.colunaId, antes: m.depois, depois: m.antes }
  }
}

// Quem escreveu por último ganha. Uma operação mais velha que o carimbo do cartão é ignorada,
// então a ordem em que as abas recebem as operações não muda o resultado final.
function maisNova(op: Operacao, alvo?: Carimbo): boolean {
  return !alvo || compararCarimbo(op.carimbo, alvo) > 0
}

export function aplicar(quadro: Quadro, op: Operacao): Quadro {
  switch (op.tipo) {
    case 'mover': {
      const cartoes = { ...quadro.cartoes }
      for (const m of op.movimentos) {
        const c = cartoes[m.cartaoId]
        if (!c || !maisNova(op, c.carimbos?.posicao)) continue
        cartoes[m.cartaoId] = { ...c, colunaId: m.para.colunaId, ordem: m.para.ordem, carimbos: { ...c.carimbos, posicao: op.carimbo } }
      }
      return { ...quadro, cartoes }
    }
    case 'editar': {
      const c = quadro.cartoes[op.cartaoId]
      if (!c || !maisNova(op, c.carimbos?.dados)) return quadro
      const { titulo, etiquetas, responsavel } = op.depois
      const novo: Cartao = { ...c, titulo, etiquetas: [...etiquetas], responsavel, carimbos: { ...c.carimbos, dados: op.carimbo } }
      return { ...quadro, cartoes: { ...quadro.cartoes, [c.id]: novo } }
    }
    case 'criar': {
      if (quadro.cartoes[op.cartao.id]) return quadro
      const novo: Cartao = { ...op.cartao, carimbos: { posicao: op.carimbo, dados: op.carimbo } }
      return { ...quadro, cartoes: { ...quadro.cartoes, [op.cartao.id]: novo } }
    }
    case 'remover': {
      // Remover sempre ganha, mesmo de edição mais nova: senão uma aba apagaria e a outra não.
      if (!quadro.cartoes[op.cartao.id]) return quadro
      const cartoes = { ...quadro.cartoes }
      delete cartoes[op.cartao.id]
      return { ...quadro, cartoes }
    }
    case 'limite': {
      const colunas = quadro.colunas.map((c) =>
        c.id === op.colunaId && maisNova(op, c.carimbo) ? { ...c, limiteWip: op.depois, carimbo: op.carimbo } : c,
      )
      return { ...quadro, colunas }
    }
  }
}

/** Cartões que a operação toca. A tela usa pra mostrar "salvando" no cartão certo. */
export function cartoesTocados(m: Mudanca): string[] {
  switch (m.tipo) {
    case 'mover':
      return m.movimentos.map((x) => x.cartaoId)
    case 'editar':
      return [m.cartaoId]
    case 'criar':
    case 'remover':
      return [m.cartao.id]
    case 'limite':
      return []
  }
}

export type SituacaoWip = 'livre' | 'no-limite' | 'acima'

export function situacaoWip(quantidade: number, limite: number | null): SituacaoWip {
  if (limite === null) return 'livre'
  if (quantidade > limite) return 'acima'
  return quantidade === limite ? 'no-limite' : 'livre'
}

export interface Filtro {
  busca: string
  etiquetas: string[]
  responsaveis: string[]
}

export const FILTRO_VAZIO: Filtro = { busca: '', etiquetas: [], responsaveis: [] }

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

export function filtroAtivo(f: Filtro): boolean {
  return f.busca.trim() !== '' || f.etiquetas.length > 0 || f.responsaveis.length > 0
}

/** Busca no título sem ligar pra acento; etiquetas valem "qualquer uma"; responsáveis também. */
export function passaNoFiltro(cartao: Cartao, f: Filtro): boolean {
  const busca = semAcento(f.busca)
  if (busca && !semAcento(cartao.titulo).includes(busca)) return false
  if (f.etiquetas.length && !cartao.etiquetas.some((e) => f.etiquetas.includes(e))) return false
  if (f.responsaveis.length && !(cartao.responsavel && f.responsaveis.includes(cartao.responsavel))) return false
  return true
}
