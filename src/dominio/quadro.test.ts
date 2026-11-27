import { describe, expect, it } from 'vitest'
import { quadroDeExemplo } from '../dados/exemplo.ts'
import {
  aplicar,
  cartoesDaColuna,
  FILTRO_VAZIO,
  inverter,
  passaNoFiltro,
  planejarMovimento,
  situacaoWip,
  vizinhosNoIndice,
} from './quadro.ts'
import type { Cartao, Mudanca, Operacao, Quadro } from './tipos.ts'

function cartao(id: string, colunaId: string, ordem: string, extra: Partial<Cartao> = {}): Cartao {
  return { id, colunaId, ordem, titulo: `Cartão ${id}`, etiquetas: [], responsavel: null, ...extra }
}

function quadro(...cartoes: Cartao[]): Quadro {
  return {
    colunas: [
      { id: 'a', titulo: 'A', limiteWip: null },
      { id: 'b', titulo: 'B', limiteWip: 2 },
    ],
    cartoes: Object.fromEntries(cartoes.map((c) => [c.id, c])),
  }
}

let n = 0
const op = (m: Mudanca, t = ++n, aba = 'x'): Operacao => ({ ...m, id: `op${t}`, carimbo: { t, aba } })
const ids = (q: Quadro, coluna: string) => cartoesDaColuna(q, coluna).map((c) => c.id)

/** Move pela posição, como a tela faz: índice na lista sem o cartão. */
function moverPara(q: Quadro, id: string, coluna: string, indice: number) {
  const lista = cartoesDaColuna(q, coluna).filter((c) => c.id !== id)
  return planejarMovimento(q, id, coluna, vizinhosNoIndice(lista, indice))
}

describe('mover cartão', () => {
  const base = quadro(cartao('1', 'a', 'G'), cartao('2', 'a', 'P'), cartao('3', 'a', 'V'), cartao('4', 'b', 'V'))

  it('muda só a chave do cartão movido, sem reescrever a coluna', () => {
    const m = moverPara(base, '3', 'a', 0)!
    expect(m.tipo).toBe('mover')
    if (m.tipo !== 'mover') return
    expect(m.movimentos).toHaveLength(1)
    expect(m.movimentos[0]).toMatchObject({ cartaoId: '3', de: { colunaId: 'a', ordem: 'V' } })
    const depois = aplicar(base, op(m))
    expect(ids(depois, 'a')).toEqual(['3', '1', '2'])
    expect(depois.cartoes['1']!.ordem).toBe('G')
    expect(depois.cartoes['2']!.ordem).toBe('P')
  })

  it('leva pra outra coluna na posição pedida, inclusive no fim e em coluna vazia', () => {
    const meio = aplicar(base, op(moverPara(base, '1', 'b', 0)!))
    expect(ids(meio, 'b')).toEqual(['1', '4'])
    const fim = aplicar(meio, op(moverPara(meio, '2', 'b', 2)!))
    expect(ids(fim, 'b')).toEqual(['1', '4', '2'])
    const vazio = quadro(cartao('1', 'a', 'V'))
    expect(ids(aplicar(vazio, op(moverPara(vazio, '1', 'b', 0)!)), 'b')).toEqual(['1'])
  })

  it('soltar no mesmo lugar não gera operação', () => {
    expect(moverPara(base, '2', 'a', 1)).toBeNull()
    expect(planejarMovimento(base, 'nao-existe', 'a', { anterior: null, proximo: null })).toBeNull()
  })

  it('com filtro, encaixa entre os vizinhos visíveis mesmo com cartões escondidos no meio', () => {
    // Visíveis: 1 e 3 (o 2 está escondido entre eles). Soltar o 4 entre 1 e 3.
    const m = planejarMovimento(base, '4', 'a', { anterior: '1', proximo: '3' })!
    const depois = aplicar(base, op(m))
    const lista = ids(depois, 'a')
    expect(lista.indexOf('4')).toBeGreaterThan(lista.indexOf('1'))
    expect(lista.indexOf('4')).toBeLessThan(lista.indexOf('3'))
  })

  it('vizinhos com chave empatada (duas abas no mesmo vão): renumera a coluna e acerta a posição', () => {
    const empate = quadro(cartao('x', 'a', 'M'), cartao('y', 'a', 'M'), cartao('z', 'b', 'V'))
    expect(ids(empate, 'a')).toEqual(['x', 'y']) // desempate pelo id
    const m = planejarMovimento(empate, 'z', 'a', { anterior: 'x', proximo: 'y' })!
    if (m.tipo !== 'mover') throw new Error('esperava mover')
    expect(m.movimentos.length).toBeGreaterThan(1)
    expect(ids(aplicar(empate, op(m)), 'a')).toEqual(['x', 'z', 'y'])
  })

  it('o inverso devolve o quadro exatamente como estava', () => {
    const m = moverPara(base, '1', 'b', 1)!
    const ida = aplicar(base, op(m))
    const volta = aplicar(ida, op(inverter(m)))
    for (const id of ['1', '2', '3', '4']) {
      expect({ c: volta.cartoes[id]!.colunaId, o: volta.cartoes[id]!.ordem }).toEqual({
        c: base.cartoes[id]!.colunaId,
        o: base.cartoes[id]!.ordem,
      })
    }
  })

  it('aplicar não altera o quadro original', () => {
    const copia = structuredClone(base)
    aplicar(base, op(moverPara(base, '1', 'b', 0)!))
    expect(base).toEqual(copia)
  })
})

describe('operações e conflito entre abas', () => {
  it('quem escreveu por último ganha, não importa a ordem de chegada', () => {
    const base = quadro(cartao('1', 'a', 'V'))
    const deA = op(
      { tipo: 'mover', movimentos: [{ cartaoId: '1', de: { colunaId: 'a', ordem: 'V' }, para: { colunaId: 'b', ordem: 'V' } }] },
      10,
      'A',
    )
    const deB = op(
      {
        tipo: 'editar',
        cartaoId: '1',
        antes: { titulo: 'Cartão 1', etiquetas: [], responsavel: null },
        depois: { titulo: 'Novo', etiquetas: [], responsavel: 'ana' },
      },
      20,
      'B',
    )
    const velho = op(
      { tipo: 'mover', movimentos: [{ cartaoId: '1', de: { colunaId: 'b', ordem: 'V' }, para: { colunaId: 'a', ordem: 'k' } }] },
      15,
      'C',
    )
    const umaOrdem = [deA, deB, velho].reduce(aplicar, base)
    const outraOrdem = [deB, velho, deA].reduce(aplicar, base)
    expect(umaOrdem.cartoes['1']).toEqual(outraOrdem.cartoes['1'])
  })

  it('excluir ganha de edição mais nova (senão uma aba apagaria e a outra não)', () => {
    const base = quadro(cartao('1', 'a', 'V'))
    const remover = op({ tipo: 'remover', cartao: base.cartoes['1']! }, 5)
    const editar = op(
      { tipo: 'editar', cartaoId: '1', antes: base.cartoes['1']!, depois: { titulo: 'x', etiquetas: [], responsavel: null } },
      9,
    )
    expect(aplicar(aplicar(base, editar), remover).cartoes['1']).toBeUndefined()
    expect(aplicar(aplicar(base, remover), editar).cartoes['1']).toBeUndefined()
  })

  it('criar e remover são inversos, e limite de WIP também desfaz', () => {
    const base = quadro()
    const criar: Mudanca = { tipo: 'criar', cartao: cartao('n', 'a', 'V') }
    const criado = aplicar(base, op(criar))
    expect(criado.cartoes['n']).toBeDefined()
    expect(aplicar(criado, op(inverter(criar))).cartoes['n']).toBeUndefined()
    const limite: Mudanca = { tipo: 'limite', colunaId: 'b', antes: 2, depois: 5 }
    const mudou = aplicar(base, op(limite))
    expect(mudou.colunas[1]!.limiteWip).toBe(5)
    expect(aplicar(mudou, op(inverter(limite))).colunas[1]!.limiteWip).toBe(2)
  })
})

describe('limite de WIP', () => {
  it('avisa no limite e acima dele; sem limite nunca avisa', () => {
    expect(situacaoWip(1, 2)).toBe('livre')
    expect(situacaoWip(2, 2)).toBe('no-limite')
    expect(situacaoWip(3, 2)).toBe('acima')
    expect(situacaoWip(99, null)).toBe('livre')
  })
})

describe('filtro', () => {
  const c = cartao('1', 'a', 'V', { titulo: 'Paginação do relatório', etiquetas: ['api'], responsavel: 'ana' })

  it('busca no título sem ligar pra acento nem maiúscula', () => {
    expect(passaNoFiltro(c, { ...FILTRO_VAZIO, busca: 'PAGINACAO' })).toBe(true)
    expect(passaNoFiltro(c, { ...FILTRO_VAZIO, busca: 'login' })).toBe(false)
  })

  it('etiquetas e responsáveis valem "qualquer um"; os dois grupos juntos valem "e"', () => {
    expect(passaNoFiltro(c, { ...FILTRO_VAZIO, etiquetas: ['bug', 'api'] })).toBe(true)
    expect(passaNoFiltro(c, { ...FILTRO_VAZIO, etiquetas: ['bug'] })).toBe(false)
    expect(passaNoFiltro(c, { ...FILTRO_VAZIO, etiquetas: ['api'], responsaveis: ['bruno'] })).toBe(false)
    expect(passaNoFiltro({ ...c, responsavel: null }, { ...FILTRO_VAZIO, responsaveis: ['ana'] })).toBe(false)
  })
})

describe('quadro de exemplo', () => {
  it('nasce com chaves válidas e em ordem', () => {
    const q = quadroDeExemplo()
    for (const col of q.colunas) {
      const lista = cartoesDaColuna(q, col.id)
      expect(lista.map((x) => x.ordem)).toEqual(lista.map((x) => x.ordem).toSorted())
    }
    expect(Object.keys(q.cartoes)).toHaveLength(12)
  })
})
