// Contas do arrastar com ponteiro, separadas do DOM pra dar pra testar.

/** Distância mínima (px) pra um clique virar arrasto no mouse. */
export const LIMIAR_MOUSE = 5
/** No toque, segurar parado esse tempo (ms) começa o arrasto. Antes disso, o dedo rola a tela normalmente. */
export const ESPERA_TOQUE = 220
/** No toque, mexer mais que isso antes da espera é rolagem, não arrasto. */
export const TOLERANCIA_TOQUE = 8

export type Tipo = 'mouse' | 'touch' | 'pen'

export type Decisao = 'esperar' | 'iniciar' | 'desistir'

/** Decide se o gesto já virou arrasto. A alça (⠿) do cartão arrasta na hora, até no toque. */
export function decidirInicio(tipo: Tipo, peloPuxador: boolean, distancia: number, tempo: number): Decisao {
  if (tipo === 'mouse' || peloPuxador) return distancia >= LIMIAR_MOUSE ? 'iniciar' : 'esperar'
  if (distancia > TOLERANCIA_TOQUE && tempo < ESPERA_TOQUE) return 'desistir'
  return tempo >= ESPERA_TOQUE ? 'iniciar' : 'esperar'
}

/** Onde o cartão cai numa coluna: antes do primeiro cartão cujo meio está abaixo do ponteiro. */
export function indicePorAltura(meios: readonly number[], y: number): number {
  const i = meios.findIndex((m) => y < m)
  return i < 0 ? meios.length : i
}

export interface Faixa {
  esquerda: number
  direita: number
}

/** Coluna sob o ponteiro. Fora de todas (no vão entre elas), fica com a mais próxima. */
export function colunaPorX(faixas: readonly Faixa[], x: number): number {
  let melhor = -1
  let menor = Infinity
  faixas.forEach((f, i) => {
    const d = x < f.esquerda ? f.esquerda - x : x > f.direita ? x - f.direita : 0
    if (d < menor) {
      menor = d
      melhor = i
    }
  })
  return melhor
}

export const BORDA_ROLAGEM = 56
export const VELOCIDADE_MAXIMA = 18

/**
 * Velocidade da rolagem automática (px por quadro) quando o ponteiro chega perto da borda.
 * Cresce conforme entra na borda; fora dela é zero. Negativo rola pra trás.
 */
export function velocidadeNaBorda(pos: number, inicio: number, fim: number, borda = BORDA_ROLAGEM, max = VELOCIDADE_MAXIMA): number {
  const b = Math.min(borda, (fim - inicio) / 3)
  if (b <= 0) return 0
  if (pos < inicio + b) return -Math.round(max * Math.min(1, (inicio + b - pos) / b))
  if (pos > fim - b) return Math.round(max * Math.min(1, (pos - (fim - b)) / b))
  return 0
}
