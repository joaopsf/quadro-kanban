import { describe, expect, it } from 'vitest'
import { colunaPorX, decidirInicio, ESPERA_TOQUE, indicePorAltura, LIMIAR_MOUSE, velocidadeNaBorda } from './geometria.ts'

describe('quando o gesto vira arrasto', () => {
  it('mouse: só depois de andar alguns pixels (clique continua sendo clique)', () => {
    expect(decidirInicio('mouse', false, LIMIAR_MOUSE - 1, 1000)).toBe('esperar')
    expect(decidirInicio('mouse', false, LIMIAR_MOUSE, 0)).toBe('iniciar')
  })

  it('toque: segurar parado começa; arrastar o dedo rápido é rolagem', () => {
    expect(decidirInicio('touch', false, 2, ESPERA_TOQUE - 1)).toBe('esperar')
    expect(decidirInicio('touch', false, 2, ESPERA_TOQUE)).toBe('iniciar')
    expect(decidirInicio('touch', false, 30, 50)).toBe('desistir')
  })

  it('toque pela alça: arrasta na hora, como o mouse', () => {
    expect(decidirInicio('touch', true, LIMIAR_MOUSE, 10)).toBe('iniciar')
  })
})

describe('onde cai', () => {
  it('cai antes do primeiro cartão cujo meio está abaixo do ponteiro', () => {
    const meios = [100, 200, 300]
    expect(indicePorAltura(meios, 50)).toBe(0)
    expect(indicePorAltura(meios, 150)).toBe(1)
    expect(indicePorAltura(meios, 999)).toBe(3)
    expect(indicePorAltura([], 10)).toBe(0)
  })

  it('no vão entre colunas, fica com a mais próxima', () => {
    const faixas = [
      { esquerda: 0, direita: 100 },
      { esquerda: 120, direita: 220 },
    ]
    expect(colunaPorX(faixas, 50)).toBe(0)
    expect(colunaPorX(faixas, 108)).toBe(0)
    expect(colunaPorX(faixas, 115)).toBe(1)
    expect(colunaPorX(faixas, 900)).toBe(1)
  })
})

describe('rolagem automática', () => {
  it('rola mais rápido quanto mais perto da borda, e para no meio', () => {
    expect(velocidadeNaBorda(500, 0, 1000)).toBe(0)
    expect(velocidadeNaBorda(0, 0, 1000)).toBe(-18)
    expect(velocidadeNaBorda(1000, 0, 1000)).toBe(18)
    const longe = velocidadeNaBorda(40, 0, 1000)
    const perto = velocidadeNaBorda(10, 0, 1000)
    expect(perto).toBeLessThan(longe)
    expect(longe).toBeLessThan(0)
  })

  it('em área pequena, a borda encolhe pra não rolar o tempo todo', () => {
    expect(velocidadeNaBorda(50, 0, 100)).toBe(0)
    expect(velocidadeNaBorda(5, 0, 100)).toBeLessThan(0)
  })
})
