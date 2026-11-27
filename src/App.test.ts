import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App.vue'
import { definirDependencias } from './estado/dependencias.ts'
import { memoria, redeDeAbas, servidorNaMao, servidorQueAceita } from './testes/apoio.ts'
import type { Api } from './sync/servidor.ts'

let app: VueWrapper | null = null

async function montar(api: Api = servidorQueAceita()) {
  definirDependencias({ api, canal: redeDeAbas().novoCanal, armazenamento: memoria(), aba: 'T' })
  app = mount(App, { global: { plugins: [createPinia()] }, attachTo: document.body })
  await flushPromises()
  return app
}

const cartao = (w: VueWrapper, id: string) => w.get(`[data-cartao-id="${id}"]`)
const colunaDe = (w: VueWrapper, id: string) => cartao(w, id).element.closest<HTMLElement>('[data-coluna-id]')!.dataset.colunaId
const anuncio = (w: VueWrapper) => w.get('[aria-live="assertive"]').text()
const titulosDe = (w: VueWrapper, coluna: string) =>
  w.findAll(`[data-coluna-id="${coluna}"] [data-cartao-id]`).map((c) => c.attributes('data-cartao-id'))

async function tecla(w: VueWrapper, id: string, key: string) {
  await cartao(w, id).trigger('keydown', { key })
  await flushPromises()
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  app?.unmount()
  app = null
})

describe('guia "Teste em 1 minuto"', () => {
  it('aparece na primeira visita, fecha pelo × e lembra; "Como testar" abre de novo', async () => {
    const w = await montar()
    expect(w.text()).toContain('Teste em 1 minuto')
    expect(w.findAll('.guia ol li')).toHaveLength(4)
    expect(w.text()).toContain('Repare:')
    await w.get('[aria-label="Fechar o guia"]').trigger('click')
    expect(w.text()).not.toContain('Teste em 1 minuto')
    expect(localStorage.getItem('quadro-kanban:guia-fechado')).toBe('1')
    w.unmount()

    const deNovo = await montar()
    expect(deNovo.text()).not.toContain('Teste em 1 minuto')
    const botao = deNovo.findAll('button').find((b) => b.text().includes('Como testar'))!
    await botao.trigger('click')
    expect(deNovo.text()).toContain('Teste em 1 minuto')
  })
})

describe('arrastar pelo teclado', () => {
  it('espaço pega, setas levam pra outra coluna, espaço solta, e cada passo é anunciado', async () => {
    const w = await montar()
    ;(cartao(w, 'c1').element as HTMLElement).focus()
    await tecla(w, 'c1', ' ')
    expect(anuncio(w)).toContain('pego. Posição 1 de 5 em A fazer')
    expect(cartao(w, 'c1').attributes('aria-pressed')).toBe('true')

    await tecla(w, 'c1', 'ArrowRight')
    expect(anuncio(w)).toBe('Coluna Fazendo, posição 1 de 4. Passa do limite de 3 da coluna.')
    // O marcador aparece em cima do primeiro cartão de Fazendo.
    expect(w.find('[data-coluna-id="fazendo"] .item.marcar').exists()).toBe(true)

    await tecla(w, 'c1', 'ArrowDown')
    expect(anuncio(w)).toBe('Posição 2 de 4 em Fazendo.')
    await tecla(w, 'c1', ' ')
    expect(anuncio(w)).toContain('solto em Fazendo, posição 2 de 4')
    expect(titulosDe(w, 'fazendo')).toEqual(['c6', 'c1', 'c7', 'c8'])
    expect(document.activeElement?.getAttribute('data-cartao-id')).toBe('c1')
    // Passou do limite de 3: a coluna avisa.
    expect(w.get('[data-coluna-id="fazendo"]').text()).toContain('Acima do limite')
  })

  it('Esc cancela e o cartão fica onde estava', async () => {
    const w = await montar()
    await tecla(w, 'c2', ' ')
    await tecla(w, 'c2', 'ArrowRight')
    await tecla(w, 'c2', 'Escape')
    expect(anuncio(w)).toContain('Movimento cancelado')
    expect(colunaDe(w, 'c2')).toBe('fazer')
    expect(w.find('.marcar').exists()).toBe(false)
  })

  it('Ctrl+Z desfaz e Ctrl+Shift+Z refaz', async () => {
    const w = await montar()
    await tecla(w, 'c1', ' ')
    await tecla(w, 'c1', 'ArrowRight')
    await tecla(w, 'c1', ' ')
    expect(colunaDe(w, 'c1')).toBe('fazendo')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
    await flushPromises()
    expect(colunaDe(w, 'c1')).toBe('fazer')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Z', ctrlKey: true, shiftKey: true }))
    await flushPromises()
    expect(colunaDe(w, 'c1')).toBe('fazendo')
  })

  it('se o servidor recusa, o cartão volta e o aviso oferece tentar de novo', async () => {
    const srv = servidorNaMao()
    const w = await montar(srv.api)
    await tecla(w, 'c1', ' ')
    await tecla(w, 'c1', 'ArrowRight')
    await tecla(w, 'c1', ' ')
    expect(colunaDe(w, 'c1')).toBe('fazendo')
    expect(cartao(w, 'c1').text()).toContain('salvando')

    await srv.chamadas[0]!.recusar()
    await flushPromises()
    expect(colunaDe(w, 'c1')).toBe('fazer')
    const aviso = w.get('.aviso')
    expect(aviso.text()).toContain('voltou como estava')
    await aviso
      .findAll('button')
      .find((b) => b.text().includes('Tentar de novo'))!
      .trigger('click')
    expect(colunaDe(w, 'c1')).toBe('fazendo')
  })
})

describe('filtros', () => {
  it('busca e etiqueta escondem o que não passa e mostram a contagem', async () => {
    const w = await montar()
    await w.get('input[type="search"]').setValue('pedidos')
    expect(w.findAll('[data-cartao-id]').map((c) => c.attributes('data-cartao-id'))).toEqual(['c1', 'c2'])
    expect(w.text()).toContain('2 de 12 cartões')
    await w.get('input[type="search"]').setValue('')
    await w
      .findAll('.filtros .chip')
      .find((b) => b.text() === 'Bug')!
      .trigger('click')
    expect(w.findAll('[data-cartao-id]').map((c) => c.attributes('data-cartao-id'))).toEqual(['c4', 'c7', 'c11'])
  })
})
