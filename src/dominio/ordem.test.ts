import { describe, expect, it } from 'vitest'
import { chaveValida, comparar, entre, varias } from './ordem.ts'

describe('índice fracionário', () => {
  it('gera uma chave entre duas, entre o começo e uma, e entre uma e o fim', () => {
    const m = entre(null, null)
    expect(chaveValida(m)).toBe(true)
    const antes = entre(null, m)
    const depois = entre(m, null)
    expect(antes < m && m < depois).toBe(true)
    const meio = entre(antes, m)
    expect(antes < meio && meio < m).toBe(true)
  })

  it('cabe chave entre dígitos vizinhos (cresce um caractere)', () => {
    const k = entre('A', 'B')
    expect(k > 'A' && k < 'B').toBe(true)
    expect(k.startsWith('A')).toBe(true)
    expect(entre('A', 'A1') > 'A').toBe(true)
  })

  it('aguenta 500 inserções seguidas no mesmo vão sem quebrar a ordem nem terminar em zero', () => {
    let a = entre(null, null)
    const b = entre(a, null)
    for (let i = 0; i < 500; i++) {
      const k = entre(a, b)
      expect(a < k && k < b).toBe(true)
      expect(k.endsWith('0')).toBe(false)
      a = k
    }
  })

  it('inserir sempre no topo e sempre no fim continua ordenado', () => {
    const chaves = [entre(null, null)]
    for (let i = 0; i < 200; i++) {
      chaves.unshift(entre(null, chaves[0]!))
      chaves.push(entre(chaves.at(-1)!, null))
    }
    expect(chaves.toSorted(comparar)).toEqual(chaves)
    expect(new Set(chaves).size).toBe(chaves.length)
  })

  it('recusa vizinhos fora de ordem ou chave inválida', () => {
    expect(() => entre('b', 'a')).toThrow('precisa vir antes')
    expect(() => entre('a', 'a')).toThrow('precisa vir antes')
    expect(() => entre('a0', null)).toThrow('Chave inválida')
    expect(() => entre('á', null)).toThrow('Chave inválida')
  })

  it('gera várias chaves curtas e em ordem (usado pra renumerar uma coluna)', () => {
    const ks = varias(null, null, 100)
    expect(ks).toHaveLength(100)
    expect(ks.toSorted(comparar)).toEqual(ks)
    expect(Math.max(...ks.map((k) => k.length))).toBeLessThanOrEqual(3)
  })

  it('compara por código do caractere, não pelo idioma', () => {
    // Com localeCompare, "a" viria antes de "B". No índice, maiúscula vem antes de minúscula.
    expect(comparar('B', 'a')).toBe(-1)
    expect(['a', 'B', '9'].toSorted(comparar)).toEqual(['9', 'B', 'a'])
  })
})
