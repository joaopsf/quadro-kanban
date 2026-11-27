<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { situacaoWip } from '../dominio/quadro.ts'
import type { Cartao, Coluna, Etiqueta, Pessoa } from '../dominio/tipos.ts'
import CartaoKanban from './CartaoKanban.vue'
import Icone from './Icone.vue'
import LimiteWip from './LimiteWip.vue'

const props = defineProps<{
  coluna: Coluna
  /** Cartões que passam no filtro, em ordem. */
  visiveis: Cartao[]
  /** Todos os cartões da coluna, sem filtro (é o que conta pro limite). */
  total: number
  arrastandoId: string | null
  /** Se o arrasto está mirando esta coluna: posição na lista sem o cartão arrastado. */
  marcador: number | null
  /** O cartão arrastado veio de outra coluna (entrar aqui soma 1 no limite). */
  vemDeFora: boolean
  pegoId: string | null
  salvando: Set<string>
  pessoas: Record<string, Pessoa>
  etiquetas: Record<string, Etiqueta>
  filtrando: boolean
}>()

const emit = defineEmits<{
  comecar: [e: PointerEvent, id: string]
  tecla: [e: KeyboardEvent, id: string]
  abrir: [id: string]
  criar: [titulo: string]
  limite: [valor: number | null]
}>()

const semArrastado = computed(() => props.visiveis.filter((c) => c.id !== props.arrastandoId))
/** Id do cartão que ganha o marcador acima dele, ou 'fim'. */
const marcadoAntes = computed(() => (props.marcador === null ? null : (semArrastado.value[props.marcador]?.id ?? 'fim')))

const situacao = computed(() => situacaoWip(props.total, props.coluna.limiteWip))
/** Soltar aqui faria a coluna passar do limite. */
const vaiPassar = computed(
  () => props.marcador !== null && props.vemDeFora && props.coluna.limiteWip !== null && props.total + 1 > props.coluna.limiteWip,
)

const tituloId = computed(() => `coluna-${props.coluna.id}-titulo`)

// Adicionar cartão -------------------------------------------------------------------------
const criando = ref(false)
const novoTitulo = ref('')
const campo = ref<HTMLTextAreaElement | null>(null)
const botaoAdicionar = ref<HTMLButtonElement | null>(null)

async function abrirCriacao() {
  criando.value = true
  await nextTick()
  campo.value?.focus()
}
function confirmarCriacao() {
  const t = novoTitulo.value.trim()
  if (!t) return
  emit('criar', t)
  novoTitulo.value = ''
  campo.value?.focus()
}
async function fecharCriacao() {
  criando.value = false
  novoTitulo.value = ''
  await nextTick()
  botaoAdicionar.value?.focus()
}
function teclaNoCampo(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    confirmarCriacao()
  } else if (e.key === 'Escape') {
    e.preventDefault()
    void fecharCriacao()
  }
}
</script>

<template>
  <section
    class="coluna"
    :class="[`wip-${situacao}`, { alvo: marcador !== null, 'vai-passar': vaiPassar }]"
    :data-coluna-id="coluna.id"
    :aria-labelledby="tituloId"
  >
    <header class="cabeca">
      <h2 :id="tituloId">{{ coluna.titulo }}</h2>
      <span class="contagem" :class="`wip-${situacao}`">
        <span class="so-leitor">{{ total }} cartões{{ coluna.limiteWip !== null ? `, limite ${coluna.limiteWip}` : '' }}</span>
        <span aria-hidden="true"
          >{{ total }}<template v-if="coluna.limiteWip !== null"> / {{ coluna.limiteWip }}</template></span
        >
      </span>
      <LimiteWip :coluna="coluna" @mudar="emit('limite', $event)" />
    </header>

    <p v-if="situacao === 'acima'" class="aviso-wip" role="note">
      <Icone nome="alerta" :tamanho="16" />Acima do limite. Termine algo antes de puxar mais.
    </p>
    <p v-else-if="situacao === 'no-limite'" class="aviso-wip leve" role="note">No limite da coluna.</p>
    <p v-if="vaiPassar" class="aviso-wip" aria-hidden="true"><Icone nome="alerta" :tamanho="16" />Soltar aqui passa do limite.</p>

    <ul class="lista" :class="{ 'marcar-fim': marcadoAntes === 'fim', vazia: visiveis.length === 0, alerta: vaiPassar }" data-lista>
      <CartaoKanban
        v-for="c in visiveis"
        :key="c.id"
        :cartao="c"
        :pessoas="pessoas"
        :etiquetas="etiquetas"
        :salvando="salvando.has(c.id)"
        :arrastado="c.id === arrastandoId"
        :pego="c.id === pegoId"
        :marcar-antes="marcadoAntes === c.id"
        :alerta="vaiPassar"
        @comecar="emit('comecar', $event, c.id)"
        @tecla="emit('tecla', $event, c.id)"
        @abrir="emit('abrir', c.id)"
      />
      <li v-if="visiveis.length === 0" class="vazio">{{ filtrando ? 'Nada passa no filtro aqui.' : 'Solte um cartão aqui.' }}</li>
    </ul>

    <form v-if="criando" class="criar" @submit.prevent="confirmarCriacao">
      <label class="so-leitor" :for="`novo-${coluna.id}`">Título do novo cartão em {{ coluna.titulo }}</label>
      <textarea
        :id="`novo-${coluna.id}`"
        ref="campo"
        v-model="novoTitulo"
        rows="2"
        maxlength="140"
        placeholder="O que precisa ser feito?"
        @keydown="teclaNoCampo"
      ></textarea>
      <div class="acoes-criar">
        <button type="submit" class="botao primario" :disabled="!novoTitulo.trim()"><Icone nome="mais" />Adicionar</button>
        <button type="button" class="botao fantasma-btn" @click="fecharCriacao"><Icone nome="fechar" />Cancelar</button>
      </div>
    </form>
    <button v-else ref="botaoAdicionar" type="button" class="adicionar" @click="abrirCriacao">
      <Icone nome="mais" :tamanho="16" />Adicionar cartão
    </button>
  </section>
</template>

<style scoped>
.coluna {
  --vao: 0.55rem;
  /* Sem isto, o texto escondido pro leitor de tela (position: absolute) escapa da rolagem do trilho e cria rolagem lateral na página. */
  position: relative;
  flex: 0 0 var(--largura-coluna);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  background: var(--coluna);
  border: 1px solid var(--linha);
  border-top: 4px solid var(--tinta);
  border-radius: var(--raio);
  padding: 0.6rem 0.6rem 0.55rem;
  scroll-snap-align: start;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.coluna.wip-no-limite {
  border-top-color: var(--aviso);
}
.coluna.wip-acima {
  border-top-color: var(--perigo);
  background: color-mix(in srgb, var(--perigo-suave) 55%, var(--coluna));
}
.coluna.alvo {
  border-color: var(--brasa);
  border-top-color: var(--brasa);
}
.coluna.alvo.vai-passar {
  border-color: var(--perigo);
}
.cabeca {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.1rem 0.15rem;
}
h2 {
  font-size: 0.95rem;
  font-weight: 750;
  letter-spacing: 0.01em;
}
.contagem {
  font-size: 0.75rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 0.05rem 0.5rem;
  border-radius: 999px;
  background: var(--papel);
  border: 1px solid var(--linha);
  color: var(--texto-2);
  margin-right: auto;
}
.contagem.wip-no-limite {
  color: var(--aviso-texto);
  background: var(--aviso-suave);
  border-color: color-mix(in srgb, var(--aviso) 40%, white);
}
.contagem.wip-acima {
  color: #fff;
  background: var(--perigo);
  border-color: var(--perigo);
}
.aviso-wip {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--perigo);
  padding: 0 0.2rem;
}
.aviso-wip.leve {
  color: var(--aviso-texto);
  font-weight: 500;
}
.lista {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--vao);
  min-height: 3.5rem;
  padding: 0.15rem 0 0.35rem;
}
.lista.marcar-fim::after {
  content: '';
  position: absolute;
  left: 0.15rem;
  right: 0.15rem;
  bottom: 0;
  height: 4px;
  border-radius: 4px;
  background: var(--brasa);
  box-shadow: 0 0 0 3px var(--brasa-suave);
  pointer-events: none;
}
.lista.marcar-fim.alerta::after {
  background: var(--perigo);
  box-shadow: 0 0 0 3px var(--perigo-suave);
}
.lista.vazia.marcar-fim::after {
  top: 0.15rem;
  bottom: 0.35rem;
  height: auto;
  background: var(--brasa-suave);
  box-shadow: inset 0 0 0 2px var(--brasa);
  border-radius: 10px;
}
.vazio {
  list-style: none;
  display: grid;
  place-items: center;
  min-height: 3.2rem;
  border: 1.5px dashed var(--linha-forte);
  border-radius: 10px;
  color: var(--texto-3);
  font-size: 0.82rem;
  text-align: center;
  padding: 0 0.5rem;
}
.adicionar {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  width: 100%;
  min-height: 2.5rem;
  padding: 0 0.55rem;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--texto-2);
  font-weight: 600;
  font-size: 0.88rem;
  cursor: pointer;
}
.adicionar:hover {
  background: var(--papel);
  color: var(--texto);
}
.criar {
  display: grid;
  gap: 0.45rem;
}
.criar textarea {
  width: 100%;
  resize: vertical;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--linha-forte);
  border-radius: 10px;
  background: var(--papel);
  font-size: 0.92rem;
}
.acoes-criar {
  display: flex;
  gap: 0.4rem;
}
</style>
