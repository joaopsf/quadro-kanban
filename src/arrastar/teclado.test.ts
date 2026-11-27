import { describe, expect, it } from 'vitest'
import { cancelar, mover, pegar, soltar, type ColunaVisivel } from './teclado.ts'

const colunas: ColunaVisivel[] = [
  { id: 'fazer', titulo: 'A fazer', limiteWip: null, quantidade: 3, cartoes: ['1', '2', '3'] },
  { id: 'fazendo', titulo: 'Fazendo', limiteWip: 2, quantidade: 2, cartoes: ['4', '5'] },
  { id: 'feito', titulo: 'Feito', limiteWip: null, quantidade: 0, cartoes: [] },
]

describe('arrastar pelo teclado', () => {
  it('espaço pega e anuncia onde o cartão está e como usar', () => {
    const r = pegar(colunas, '2', 'Login')!
    expect(r.estado.atual).toEqual({ coluna: 0, indice: 1 })
    expect(r.anuncio).toBe('"Login" pego. Posição 2 de 3 em A fazer. Setas movem, espaço solta, Esc cancela.')
  })

  it('setas pra cima e pra baixo andam na coluna e avisam no topo e no fim', () => {
    let e = pegar(colunas, '2', 'Login')!.estado
    let r = mover(colunas, e, 'ArrowUp')
    expect(r.anuncio).toBe('Posição 1 de 3 em A fazer.')
    e = r.estado
    r = mover(colunas, e, 'ArrowUp')
    expect(r.anuncio).toBe('Já está no topo de A fazer.')
    expect(r.estado).toBe(e)
    e = mover(colunas, mover(colunas, e, 'ArrowDown').estado, 'ArrowDown').estado
    expect(e.atual.indice).toBe(2)
    expect(mover(colunas, e, 'ArrowDown').anuncio).toBe('Já está no fim de A fazer.')
  })

  it('setas pros lados trocam de coluna, mantendo a altura quando dá', () => {
    const e = pegar(colunas, '3', 'Relatório')!.estado
    const r = mover(colunas, e, 'ArrowRight')
    // Na coluna Fazendo cabe na posição 3 (fim), e ela tem limite 2.
    expect(r.estado.atual).toEqual({ coluna: 1, indice: 2 })
    expect(r.anuncio).toBe('Coluna Fazendo, posição 3 de 3. Passa do limite de 2 da coluna.')
    const vazia = mover(colunas, r.estado, 'ArrowRight')
    expect(vazia.estado.atual).toEqual({ coluna: 2, indice: 0 })
    expect(vazia.anuncio).toBe('Coluna Feito, posição 1 de 1.')
    expect(mover(colunas, vazia.estado, 'ArrowRight').anuncio).toBe('Não há coluna à direita.')
    expect(mover(colunas, e, 'ArrowLeft').anuncio).toBe('Não há coluna à esquerda.')
  })

  it('espaço solta e diz onde ficou; soltar sem mexer não muda nada', () => {
    const e = pegar(colunas, '1', 'Login')!.estado
    const parado = soltar(colunas, e)
    expect(parado.mudou).toBe(false)
    expect(parado.anuncio).toBe('"Login" solto no mesmo lugar.')
    const longe = mover(colunas, mover(colunas, e, 'ArrowRight').estado, 'ArrowRight').estado
    const s = soltar(colunas, longe)
    expect(s).toMatchObject({ colunaId: 'feito', indice: 0, mudou: true })
    expect(s.anuncio).toBe('"Login" solto em Feito, posição 1 de 1.')
  })

  it('Esc cancela e diz pra onde o cartão voltou', () => {
    const e = mover(colunas, pegar(colunas, '2', 'Login')!.estado, 'ArrowRight').estado
    expect(cancelar(colunas, e)).toBe('Movimento cancelado. "Login" voltou pra A fazer, posição 2.')
  })

  it('cartão que não está visível (filtrado) não é pego', () => {
    expect(pegar(colunas, '99', 'x')).toBeNull()
  })
})
