// Arrastar pelo teclado, como máquina de estados pura: recebe as colunas como a pessoa vê
// (já filtradas) e a tecla, devolve o estado novo e a frase que o leitor de tela vai ler.
//
// O índice é sempre contado na lista SEM o cartão arrastado, igual ao arrastar com o mouse.
// Assim "posição 2 de 4" significa o mesmo nos dois jeitos de arrastar.

export interface ColunaVisivel {
  id: string
  titulo: string
  limiteWip: number | null
  /** Total de cartões na coluna, sem filtro. É o que conta pro limite. */
  quantidade: number
  /** Ids dos cartões visíveis, em ordem. */
  cartoes: string[]
}

export interface EstadoTeclado {
  cartaoId: string
  titulo: string
  origem: { coluna: number; indice: number }
  atual: { coluna: number; indice: number }
}

export interface Resultado {
  estado: EstadoTeclado
  anuncio: string
}

export const INSTRUCOES = 'Espaço pega o cartão. Depois, as setas movem, espaço solta e Esc cancela. Enter abre os detalhes.'

const semCartao = (c: ColunaVisivel, id: string) => c.cartoes.filter((x) => x !== id)

function onde(colunas: ColunaVisivel[], e: EstadoTeclado) {
  const coluna = colunas[e.atual.coluna]!
  const total = semCartao(coluna, e.cartaoId).length + 1
  return { coluna, posicao: e.atual.indice + 1, total }
}

function avisoWip(colunas: ColunaVisivel[], e: EstadoTeclado): string {
  if (e.atual.coluna === e.origem.coluna) return ''
  const c = colunas[e.atual.coluna]!
  return c.limiteWip !== null && c.quantidade + 1 > c.limiteWip ? ` Passa do limite de ${c.limiteWip} da coluna.` : ''
}

export function pegar(colunas: ColunaVisivel[], cartaoId: string, titulo: string): Resultado | null {
  const coluna = colunas.findIndex((c) => c.cartoes.includes(cartaoId))
  if (coluna < 0) return null
  const indice = colunas[coluna]!.cartoes.indexOf(cartaoId)
  const estado: EstadoTeclado = { cartaoId, titulo, origem: { coluna, indice }, atual: { coluna, indice } }
  const { coluna: c, posicao, total } = onde(colunas, estado)
  return {
    estado,
    anuncio: `"${titulo}" pego. Posição ${posicao} de ${total} em ${c.titulo}. Setas movem, espaço solta, Esc cancela.`,
  }
}

export type Seta = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

export function mover(colunas: ColunaVisivel[], e: EstadoTeclado, seta: Seta): Resultado {
  const atual = e.atual
  if (seta === 'ArrowUp' || seta === 'ArrowDown') {
    const max = semCartao(colunas[atual.coluna]!, e.cartaoId).length
    const indice = atual.indice + (seta === 'ArrowUp' ? -1 : 1)
    const titulo = colunas[atual.coluna]!.titulo
    if (indice < 0) return { estado: e, anuncio: `Já está no topo de ${titulo}.` }
    if (indice > max) return { estado: e, anuncio: `Já está no fim de ${titulo}.` }
    const estado = { ...e, atual: { coluna: atual.coluna, indice } }
    const o = onde(colunas, estado)
    return { estado, anuncio: `Posição ${o.posicao} de ${o.total} em ${o.coluna.titulo}.` }
  }
  const coluna = atual.coluna + (seta === 'ArrowLeft' ? -1 : 1)
  if (coluna < 0) return { estado: e, anuncio: 'Não há coluna à esquerda.' }
  if (coluna >= colunas.length) return { estado: e, anuncio: 'Não há coluna à direita.' }
  // Na outra coluna, tenta ficar na mesma altura; se ela for menor, vai pro fim.
  const indice = Math.min(atual.indice, semCartao(colunas[coluna]!, e.cartaoId).length)
  const estado = { ...e, atual: { coluna, indice } }
  const o = onde(colunas, estado)
  return { estado, anuncio: `Coluna ${o.coluna.titulo}, posição ${o.posicao} de ${o.total}.${avisoWip(colunas, estado)}` }
}

export interface Soltura {
  colunaId: string
  indice: number
  mudou: boolean
  anuncio: string
}

export function soltar(colunas: ColunaVisivel[], e: EstadoTeclado): Soltura {
  const o = onde(colunas, e)
  const mudou = e.atual.coluna !== e.origem.coluna || e.atual.indice !== e.origem.indice
  return {
    colunaId: o.coluna.id,
    indice: e.atual.indice,
    mudou,
    anuncio: mudou
      ? `"${e.titulo}" solto em ${o.coluna.titulo}, posição ${o.posicao} de ${o.total}.${avisoWip(colunas, e)}`
      : `"${e.titulo}" solto no mesmo lugar.`,
  }
}

export function cancelar(colunas: ColunaVisivel[], e: EstadoTeclado): string {
  const coluna = colunas[e.origem.coluna]!
  return `Movimento cancelado. "${e.titulo}" voltou pra ${coluna.titulo}, posição ${e.origem.indice + 1}.`
}
