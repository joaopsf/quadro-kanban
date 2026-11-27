<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import * as Teclado from '../arrastar/teclado.ts'
import { usarArrastoPonteiro } from '../arrastar/usarArrastoPonteiro.ts'
import { ETIQUETAS, PESSOAS } from '../dados/exemplo.ts'
import { cartoesDaColuna, filtroAtivo, passaNoFiltro, vizinhosNoIndice, type Filtro } from '../dominio/quadro.ts'
import { useQuadro } from '../estado/quadro.ts'
import ColunaKanban from './ColunaKanban.vue'

// Junta os dois jeitos de arrastar (ponteiro e teclado) num estado só: qual cartão, pra qual coluna,
// em que posição. As colunas só desenham o marcador; quem decide e grava é aqui.
const props = defineProps<{ filtro: Filtro }>()
const emit = defineEmits<{ abrir: [id: string] }>()

const loja = useQuadro()
const pessoas = Object.fromEntries(PESSOAS.map((p) => [p.id, p]))
const etiquetas = Object.fromEntries(ETIQUETAS.map((e) => [e.id, e]))

const colunas = computed(() =>
  loja.quadro.colunas.map((coluna) => {
    const todos = cartoesDaColuna(loja.quadro, coluna.id)
    return { coluna, total: todos.length, visiveis: todos.filter((c) => passaNoFiltro(c, props.filtro)) }
  }),
)
const filtrando = computed(() => filtroAtivo(props.filtro))

interface Alvo {
  cartaoId: string
  origemColunaId: string
  colunaId: string
  indice: number
}
const alvo = ref<Alvo | null>(null)
const teclado = ref<Teclado.EstadoTeclado | null>(null)

const raiz = ref<HTMLElement | null>(null)
const trilho = ref<HTMLElement | null>(null)

/** Lista visível da coluna, sem o cartão arrastado. É nela que o índice do alvo é contado. */
function visiveisSem(colunaId: string, cartaoId: string) {
  return (colunas.value.find((c) => c.coluna.id === colunaId)?.visiveis ?? []).filter((c) => c.id !== cartaoId)
}

function nomeDaColuna(id: string) {
  return loja.quadro.colunas.find((c) => c.id === id)?.titulo ?? ''
}

async function gravar(a: Alvo) {
  const vizinhos = vizinhosNoIndice(visiveisSem(a.colunaId, a.cartaoId), a.indice)
  await loja.mover(a.cartaoId, a.colunaId, vizinhos)
}

async function focarCartao(id: string) {
  await nextTick()
  raiz.value?.querySelector<HTMLElement>(`[data-cartao-id="${id}"]`)?.focus({ preventScroll: true })
}

// Ponteiro -----------------------------------------------------------------------------------
const ponteiro = usarArrastoPonteiro({
  raiz,
  trilho,
  aoIniciar(cartaoId) {
    const c = loja.quadro.cartoes[cartaoId]
    if (!c) return
    alvo.value = { cartaoId, origemColunaId: c.colunaId, colunaId: c.colunaId, indice: 0 }
  },
  aoMover(colunaId, indice) {
    if (alvo.value) alvo.value = { ...alvo.value, colunaId, indice }
  },
  aoSoltar() {
    const a = alvo.value
    alvo.value = null
    if (!a) return
    const titulo = loja.quadro.cartoes[a.cartaoId]?.titulo ?? ''
    loja.anunciar(`"${titulo}" solto em ${nomeDaColuna(a.colunaId)}, posição ${a.indice + 1}.`)
    void gravar(a)
  },
  aoCancelar() {
    alvo.value = null
    loja.anunciar('Arrasto cancelado.')
  },
})

function comecar(e: PointerEvent, id: string) {
  if (teclado.value) return
  ponteiro.comecar(e, id)
}

// Teclado ------------------------------------------------------------------------------------
const colunasParaTeclado = computed<Teclado.ColunaVisivel[]>(() =>
  colunas.value.map(({ coluna, total, visiveis }) => ({
    id: coluna.id,
    titulo: coluna.titulo,
    limiteWip: coluna.limiteWip,
    quantidade: total,
    cartoes: visiveis.map((c) => c.id),
  })),
)

function sincronizarAlvoDoTeclado(e: Teclado.EstadoTeclado) {
  const cols = colunasParaTeclado.value
  alvo.value = {
    cartaoId: e.cartaoId,
    origemColunaId: cols[e.origem.coluna]!.id,
    colunaId: cols[e.atual.coluna]!.id,
    indice: e.atual.indice,
  }
}

function tecla(ev: KeyboardEvent, id: string) {
  const estado = teclado.value
  if (!estado) {
    if (ev.key === ' ') {
      ev.preventDefault()
      const r = Teclado.pegar(colunasParaTeclado.value, id, loja.quadro.cartoes[id]?.titulo ?? '')
      if (!r) return
      teclado.value = r.estado
      sincronizarAlvoDoTeclado(r.estado)
      loja.anunciar(r.anuncio)
    } else if (ev.key === 'Enter') {
      ev.preventDefault()
      emit('abrir', id)
    }
    return
  }
  if (estado.cartaoId !== id) return
  if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown' || ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
    ev.preventDefault()
    const r = Teclado.mover(colunasParaTeclado.value, estado, ev.key)
    teclado.value = r.estado
    sincronizarAlvoDoTeclado(r.estado)
    loja.anunciar(r.anuncio)
    // Leva o marcador pra área visível (no celular a coluna de destino pode estar fora da tela).
    void nextTick(() => raiz.value?.querySelector('.marcar, .marcar-fim')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }))
  } else if (ev.key === ' ' || ev.key === 'Enter') {
    ev.preventDefault()
    const s = Teclado.soltar(colunasParaTeclado.value, estado)
    const a = alvo.value
    teclado.value = null
    alvo.value = null
    loja.anunciar(s.anuncio)
    if (s.mudou && a) void gravar(a).then(() => focarCartao(id))
    void focarCartao(id)
  } else if (ev.key === 'Escape' || ev.key === 'Tab') {
    if (ev.key === 'Escape') ev.preventDefault()
    loja.anunciar(Teclado.cancelar(colunasParaTeclado.value, estado))
    teclado.value = null
    alvo.value = null
  }
}

function aoPerderFoco(ev: FocusEvent) {
  // Clicou fora no meio do arrasto pelo teclado: cancela, senão o cartão ficaria "pego" pra sempre.
  const estado = teclado.value
  if (!estado) return
  const indo = ev.relatedTarget as HTMLElement | null
  if (indo?.closest(`[data-cartao-id="${estado.cartaoId}"]`)) return
  loja.anunciar(Teclado.cancelar(colunasParaTeclado.value, estado))
  teclado.value = null
  alvo.value = null
}

defineExpose({ arrastandoPeloTeclado: () => !!teclado.value })
</script>

<template>
  <div ref="raiz" class="quadro" @focusout="aoPerderFoco">
    <p id="instrucoes-arrastar" class="so-leitor">{{ Teclado.INSTRUCOES }}</p>
    <div ref="trilho" class="trilho">
      <ColunaKanban
        v-for="c in colunas"
        :key="c.coluna.id"
        :coluna="c.coluna"
        :visiveis="c.visiveis"
        :total="c.total"
        :arrastando-id="alvo?.cartaoId ?? null"
        :marcador="alvo && alvo.colunaId === c.coluna.id ? alvo.indice : null"
        :vem-de-fora="!!alvo && alvo.origemColunaId !== c.coluna.id"
        :pego-id="teclado?.cartaoId ?? null"
        :salvando="loja.salvando"
        :pessoas="pessoas"
        :etiquetas="etiquetas"
        :filtrando="filtrando"
        @comecar="comecar"
        @tecla="tecla"
        @abrir="emit('abrir', $event)"
        @criar="loja.criar(c.coluna.id, $event)"
        @limite="loja.definirLimite(c.coluna.id, $event)"
      />
    </div>
  </div>
</template>

<style scoped>
.quadro {
  padding: 1rem 0 2rem;
}
.trilho {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  overflow-x: auto;
  padding: 0.2rem var(--margem) 1rem;
  scroll-snap-type: x proximity;
  scroll-padding-inline: var(--margem);
  overscroll-behavior-x: contain;
}
:global(body.arrastando) .trilho {
  scroll-snap-type: none;
}
</style>
