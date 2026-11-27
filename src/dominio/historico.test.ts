import { describe, expect, it } from 'vitest'
import { desfazer, falhou, historicoVazio, LIMITE_HISTORICO, refazer, registrar, type Entrada } from './historico.ts'
import type { Mudanca } from './tipos.ts'

const limite = (id: string, de: number, para: number): Entrada => ({
  id,
  mudanca: { tipo: 'limite', colunaId: 'c', antes: de, depois: para } satisfies Mudanca,
})

describe('histórico', () => {
  it('desfaz devolvendo o inverso e refaz devolvendo a original', () => {
    let h = registrar(historicoVazio(), limite('1', 1, 2))
    const d = desfazer(h)!
    expect(d.mudanca).toEqual({ tipo: 'limite', colunaId: 'c', antes: 2, depois: 1 })
    h = d.historico
    expect(h.desfazer).toHaveLength(0)
    const r = refazer(h)!
    expect(r.mudanca).toEqual(limite('1', 1, 2).mudanca)
    expect(r.historico.desfazer.map((e) => e.id)).toEqual(['1'])
  })

  it('ação nova apaga o que dava pra refazer', () => {
    let h = registrar(historicoVazio(), limite('1', 1, 2))
    h = desfazer(h)!.historico
    expect(h.refazer).toHaveLength(1)
    h = registrar(h, limite('2', 1, 3))
    expect(h.refazer).toHaveLength(0)
  })

  it('pilha vazia não faz nada', () => {
    expect(desfazer(historicoVazio())).toBeNull()
    expect(refazer(historicoVazio())).toBeNull()
  })

  it('guarda no máximo o limite, descartando as mais velhas', () => {
    let h = historicoVazio()
    for (let i = 0; i < LIMITE_HISTORICO + 5; i++) h = registrar(h, limite(String(i), i, i + 1))
    expect(h.desfazer).toHaveLength(LIMITE_HISTORICO)
    expect(h.desfazer[0]!.id).toBe('5')
  })

  it('se o servidor recusar, cada passo volta pra pilha de onde saiu', () => {
    // Ação da pessoa recusada: some do histórico (nunca aconteceu).
    let h = registrar(registrar(historicoVazio(), limite('1', 1, 2)), limite('2', 2, 3))
    expect(falhou(h, 'usuario', '2').desfazer.map((e) => e.id)).toEqual(['1'])

    // Desfazer recusado: a entrada volta pro desfazer.
    h = desfazer(h)!.historico
    expect(h.refazer.map((e) => e.id)).toEqual(['2'])
    const aposFalhaDesfazer = falhou(h, 'desfazer', '2')
    expect(aposFalhaDesfazer.desfazer.map((e) => e.id)).toEqual(['1', '2'])
    expect(aposFalhaDesfazer.refazer).toHaveLength(0)

    // Refazer recusado: volta pro refazer.
    h = refazer(h)!.historico
    const aposFalhaRefazer = falhou(h, 'refazer', '2')
    expect(aposFalhaRefazer.desfazer.map((e) => e.id)).toEqual(['1'])
    expect(aposFalhaRefazer.refazer.map((e) => e.id)).toEqual(['2'])
  })
})
