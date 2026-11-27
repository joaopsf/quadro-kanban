import { beforeEach, describe, expect, it } from 'vitest'
import { cartoesDaColuna } from '../dominio/quadro.ts'
import type { Quadro } from '../dominio/tipos.ts'
import { abrirAba, avancarRelogio, memoria, redeDeAbas, servidorNaMao, servidorQueAceita } from '../testes/apoio.ts'
import { useAvisos } from './avisos.ts'
import { CHAVE_QUADRO } from './quadro.ts'

const ids = (q: Quadro, coluna: string) => cartoesDaColuna(q, coluna).map((c) => c.id)
const fimDe = (q: Quadro, coluna: string) => ({ anterior: ids(q, coluna).at(-1) ?? null, proximo: null })

let rede: ReturnType<typeof redeDeAbas>
let disco: ReturnType<typeof memoria>

beforeEach(() => {
  rede = redeDeAbas()
  disco = memoria()
})

describe('atualização otimista', () => {
  it('a tela muda na hora; o confirmado só muda quando o servidor aceita', async () => {
    const srv = servidorNaMao()
    const loja = abrirAba({ aba: 'A', api: srv.api, canal: rede.novoCanal, armazenamento: disco })
    const envio = loja.mover('c1', 'feito', fimDe(loja.quadro, 'feito'))

    expect(loja.quadro.cartoes['c1']!.colunaId).toBe('feito')
    expect(loja.confirmado.cartoes['c1']!.colunaId).toBe('fazer')
    expect(loja.salvando.has('c1')).toBe(true)
    expect(disco.dados.get(CHAVE_QUADRO)).toBeUndefined()

    await srv.chamadas[0]!.aceitar()
    expect(await envio).toBe(true)
    expect(loja.confirmado.cartoes['c1']!.colunaId).toBe('feito')
    expect(loja.salvando.size).toBe(0)
    expect(JSON.parse(disco.dados.get(CHAVE_QUADRO)!).cartoes.c1.colunaId).toBe('feito')
  })

  it('se o servidor recusa, o cartão volta pro lugar e aparece "Tentar de novo"', async () => {
    const srv = servidorNaMao()
    const loja = abrirAba({ aba: 'A', api: srv.api, canal: rede.novoCanal, armazenamento: disco })
    const antes = ids(loja.quadro, 'fazer')
    void loja.mover('c1', 'feito', fimDe(loja.quadro, 'feito'))
    await srv.chamadas[0]!.recusar()

    expect(ids(loja.quadro, 'fazer')).toEqual(antes)
    expect(loja.podeDesfazer).toBe(false)
    const aviso = useAvisos().lista.at(-1)!
    expect(aviso.texto).toContain('Não deu pra mover "Filtro de pedidos por data na listagem"')
    expect(aviso.acao?.rotulo).toBe('Tentar de novo')

    // Tentar de novo manda a mesma mudança e, desta vez, o servidor aceita.
    useAvisos().agir(aviso.id)
    expect(loja.quadro.cartoes['c1']!.colunaId).toBe('feito')
    await srv.chamadas[1]!.aceitar()
    expect(loja.confirmado.cartoes['c1']!.colunaId).toBe('feito')
  })

  it('uma falha no meio não derruba as outras mudanças pendentes', async () => {
    const srv = servidorNaMao()
    const loja = abrirAba({ aba: 'A', api: srv.api, canal: rede.novoCanal, armazenamento: disco })
    void loja.mover('c1', 'feito', fimDe(loja.quadro, 'feito'))
    void loja.mover('c2', 'feito', fimDe(loja.quadro, 'feito'))
    void loja.mover('c3', 'revisao', fimDe(loja.quadro, 'revisao'))

    await srv.chamadas[1]!.recusar() // só o c2 falha
    expect(loja.quadro.cartoes['c1']!.colunaId).toBe('feito')
    expect(loja.quadro.cartoes['c2']!.colunaId).toBe('fazer')
    expect(loja.quadro.cartoes['c3']!.colunaId).toBe('revisao')

    await srv.chamadas[0]!.aceitar()
    await srv.chamadas[2]!.aceitar()
    expect(loja.confirmado.cartoes['c1']!.colunaId).toBe('feito')
    expect(loja.confirmado.cartoes['c2']!.colunaId).toBe('fazer')
    expect(loja.confirmado.cartoes['c3']!.colunaId).toBe('revisao')
  })

  it('o envio leva só o cartão movido (o resto da coluna não é reescrito)', async () => {
    const srv = servidorNaMao()
    const loja = abrirAba({ aba: 'A', api: srv.api, canal: rede.novoCanal, armazenamento: disco })
    void loja.mover('c5', 'fazer', { anterior: null, proximo: 'c1' })
    const op = srv.chamadas[0]!.op
    expect(op).toMatchObject({ tipo: 'mover', movimentos: [{ cartaoId: 'c5' }] })
    expect(op.tipo === 'mover' && op.movimentos).toHaveLength(1)
  })

  it('excluir mostra "Desfazer" no aviso em vez de pedir confirmação', async () => {
    const loja = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    await loja.remover('c1')
    expect(loja.quadro.cartoes['c1']).toBeUndefined()
    const aviso = useAvisos().lista.at(-1)!
    expect(aviso.acao?.rotulo).toBe('Desfazer')
    useAvisos().agir(aviso.id)
    await Promise.resolve()
    expect(loja.quadro.cartoes['c1']?.titulo).toBe('Filtro de pedidos por data na listagem')
  })
})

describe('desfazer e refazer', () => {
  it('desfaz e refaz uma sequência, mandando cada passo pro servidor', async () => {
    const loja = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    const original = ids(loja.quadro, 'fazer')
    await loja.mover('c1', 'feito', fimDe(loja.quadro, 'feito'))
    await loja.editar('c2', { titulo: 'Título novo', etiquetas: ['bug'], responsavel: 'ana' })
    await loja.definirLimite('revisao', 5)

    await loja.desfazer()
    expect(loja.quadro.colunas.find((c) => c.id === 'revisao')!.limiteWip).toBe(2)
    await loja.desfazer()
    expect(loja.quadro.cartoes['c2']!.titulo).toBe('Paginação por cursor no endpoint de pedidos')
    await loja.desfazer()
    expect(ids(loja.quadro, 'fazer')).toEqual(original)
    expect(loja.podeDesfazer).toBe(false)
    expect(await loja.desfazer()).toBe(false)

    await loja.refazer()
    await loja.refazer()
    expect(loja.quadro.cartoes['c1']!.colunaId).toBe('feito')
    expect(loja.quadro.cartoes['c2']!.titulo).toBe('Título novo')
    expect(loja.podeRefazer).toBe(true)
    // Tudo isso foi confirmado, então está salvo.
    expect(JSON.parse(disco.dados.get(CHAVE_QUADRO)!).cartoes.c2.titulo).toBe('Título novo')
  })

  it('desfazer recusado pelo servidor deixa o histórico como estava antes', async () => {
    const srv = servidorNaMao()
    const loja = abrirAba({ aba: 'A', api: srv.api, canal: rede.novoCanal, armazenamento: disco })
    void loja.mover('c1', 'feito', fimDe(loja.quadro, 'feito'))
    await srv.chamadas[0]!.aceitar()

    void loja.desfazer()
    expect(loja.quadro.cartoes['c1']!.colunaId).toBe('fazer') // otimista
    await srv.chamadas[1]!.recusar()
    expect(loja.quadro.cartoes['c1']!.colunaId).toBe('feito')
    expect(loja.podeDesfazer).toBe(true)
    expect(loja.podeRefazer).toBe(false)
  })

  it('ação nova depois de desfazer apaga o refazer', async () => {
    const loja = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    await loja.mover('c1', 'feito', fimDe(loja.quadro, 'feito'))
    await loja.desfazer()
    expect(loja.podeRefazer).toBe(true)
    await loja.mover('c2', 'feito', fimDe(loja.quadro, 'feito'))
    expect(loja.podeRefazer).toBe(false)
  })

  it('duas ações no mesmo milissegundo não se atropelam (carimbo nunca repete)', async () => {
    const loja = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    await loja.mover('c1', 'feito', fimDe(loja.quadro, 'feito'))
    await loja.desfazer()
    expect(loja.confirmado.cartoes['c1']!.colunaId).toBe('fazer')
  })
})

describe('sincronização entre abas', () => {
  it('o que uma aba confirma aparece na outra, e uma aba nova abre do localStorage', async () => {
    const a = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    const b = abrirAba({ aba: 'B', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    await a.mover('c1', 'feito', fimDe(a.quadro, 'feito'))
    expect(b.quadro.cartoes['c1']!.colunaId).toBe('feito')
    expect(rede.enviadas).toHaveLength(1)

    const c = abrirAba({ aba: 'C', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    expect(c.quadro.cartoes['c1']!.colunaId).toBe('feito')
  })

  it('mudança que o servidor recusou nunca chega na outra aba', async () => {
    const srv = servidorNaMao()
    const a = abrirAba({ aba: 'A', api: srv.api, canal: rede.novoCanal, armazenamento: disco })
    const b = abrirAba({ aba: 'B', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    void a.mover('c1', 'feito', fimDe(a.quadro, 'feito'))
    await srv.chamadas[0]!.recusar()
    expect(rede.enviadas).toHaveLength(0)
    expect(b.quadro.cartoes['c1']!.colunaId).toBe('fazer')
  })

  it('desfazer numa aba não desfaz o que a outra fez', async () => {
    const a = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    const b = abrirAba({ aba: 'B', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    await a.mover('c1', 'feito', fimDe(a.quadro, 'feito'))
    expect(b.podeDesfazer).toBe(false)
    await b.mover('c2', 'feito', fimDe(b.quadro, 'feito'))
    await b.desfazer()
    expect(b.quadro.cartoes['c1']!.colunaId).toBe('feito')
    expect(b.quadro.cartoes['c2']!.colunaId).toBe('fazer')
    expect(a.quadro.cartoes['c2']!.colunaId).toBe('fazer')
  })

  it('as duas abas mexem no mesmo cartão ao mesmo tempo e terminam iguais, mesmo com as mensagens cruzadas', async () => {
    const a = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    const b = abrirAba({ aba: 'B', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    rede.segurar()
    await a.mover('c1', 'feito', fimDe(a.quadro, 'feito'))
    avancarRelogio()
    await b.mover('c1', 'revisao', fimDe(b.quadro, 'revisao'))
    rede.soltar('invertido')

    expect(a.quadro.cartoes['c1']).toEqual(b.quadro.cartoes['c1'])
    expect(a.quadro.cartoes['c1']!.colunaId).toBe('revisao') // a mais nova ganha
  })

  it('pendência local continua valendo por cima do que chega da outra aba', async () => {
    const srv = servidorNaMao()
    const a = abrirAba({ aba: 'A', api: srv.api, canal: rede.novoCanal, armazenamento: disco })
    const b = abrirAba({ aba: 'B', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    void a.mover('c1', 'feito', fimDe(a.quadro, 'feito'))
    avancarRelogio()
    await b.editar('c2', { titulo: 'Mudou em B', etiquetas: [], responsavel: null })
    expect(a.quadro.cartoes['c2']!.titulo).toBe('Mudou em B')
    expect(a.quadro.cartoes['c1']!.colunaId).toBe('feito')
    await srv.chamadas[0]!.aceitar()
    expect(b.quadro.cartoes['c1']!.colunaId).toBe('feito')
  })

  it('voltar ao exemplo vale pra todas as abas', async () => {
    const a = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    const b = abrirAba({ aba: 'B', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    await b.remover('c1')
    expect(a.quadro.cartoes['c1']).toBeUndefined()
    a.reiniciar()
    expect(b.quadro.cartoes['c1']).toBeDefined()
    expect(b.podeDesfazer).toBe(false)
  })

  it('localStorage com lixo não trava: abre o exemplo', () => {
    disco.setItem(CHAVE_QUADRO, '{quebrado')
    const a = abrirAba({ aba: 'A', api: servidorQueAceita(), canal: rede.novoCanal, armazenamento: disco })
    expect(Object.keys(a.quadro.cartoes)).toHaveLength(12)
  })
})
