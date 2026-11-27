<script setup lang="ts">
import { computed } from 'vue'
import type { Cartao, Etiqueta, Pessoa } from '../dominio/tipos.ts'
import Avatar from './Avatar.vue'
import Icone from './Icone.vue'

const props = defineProps<{
  cartao: Cartao
  pessoas: Record<string, Pessoa>
  etiquetas: Record<string, Etiqueta>
  salvando: boolean
  /** Este é o cartão sendo arrastado (fica apagado no lugar). */
  arrastado: boolean
  /** Pego pelo teclado: ganha contorno de destaque. */
  pego: boolean
  /** O marcador de onde vai cair aparece logo acima deste cartão. */
  marcarAntes: boolean
  alerta: boolean
}>()

defineEmits<{
  comecar: [e: PointerEvent]
  tecla: [e: KeyboardEvent]
  abrir: []
}>()

const pessoa = computed(() => (props.cartao.responsavel ? props.pessoas[props.cartao.responsavel] : undefined))
const etiquetasDoCartao = computed(() => props.cartao.etiquetas.map((id) => props.etiquetas[id]).filter((e) => !!e))
</script>

<template>
  <li class="item" :class="{ marcar: marcarAntes, alerta }">
    <div
      class="cartao"
      :class="{ arrastado, pego, salvando }"
      role="button"
      tabindex="0"
      :data-cartao-id="cartao.id"
      aria-roledescription="cartão arrastável"
      aria-describedby="instrucoes-arrastar"
      :aria-pressed="pego ? 'true' : undefined"
      @pointerdown="$emit('comecar', $event)"
      @keydown="$emit('tecla', $event)"
      @click="$emit('abrir')"
    >
      <span class="puxador" data-puxador aria-hidden="true">
        <svg width="12" height="18" viewBox="0 0 12 18" fill="currentColor">
          <circle cx="3" cy="3" r="1.6" />
          <circle cx="9" cy="3" r="1.6" />
          <circle cx="3" cy="9" r="1.6" />
          <circle cx="9" cy="9" r="1.6" />
          <circle cx="3" cy="15" r="1.6" />
          <circle cx="9" cy="15" r="1.6" />
        </svg>
      </span>
      <span v-if="etiquetasDoCartao.length" class="etiquetas">
        <span v-for="e in etiquetasDoCartao" :key="e.id" class="etiqueta" :style="{ '--cor': e.cor }">{{ e.nome }}</span>
      </span>
      <span class="titulo">{{ cartao.titulo }}</span>
      <span class="rodape">
        <span v-if="salvando" class="estado">
          <Icone nome="enviando" :tamanho="15" />
          <span>salvando</span>
        </span>
        <Avatar v-if="pessoa" :pessoa="pessoa" class="avatar" />
        <span v-else class="sem-dono">sem responsável</span>
      </span>
    </div>
  </li>
</template>

<style scoped>
.item {
  position: relative;
  list-style: none;
}
/* O marcador não ocupa espaço: é desenhado no vão entre os cartões, então a lista não pula enquanto o ponteiro anda. */
.item.marcar::before {
  content: '';
  position: absolute;
  left: 0.15rem;
  right: 0.15rem;
  top: calc(var(--vao) / -2 - 2px);
  height: 4px;
  border-radius: 4px;
  background: var(--brasa);
  box-shadow: 0 0 0 3px var(--brasa-suave);
  pointer-events: none;
}
.item.marcar.alerta::before {
  background: var(--perigo);
  box-shadow: 0 0 0 3px var(--perigo-suave);
}
.cartao {
  position: relative;
  display: grid;
  gap: 0.45rem;
  padding: 0.7rem 2rem 0.65rem 0.8rem;
  background: var(--papel);
  border: 1px solid var(--linha);
  border-radius: 10px;
  box-shadow: 0 1px 0 rgb(20 33 61 / 0.06);
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: manipulation;
  transition:
    box-shadow 0.15s,
    border-color 0.15s,
    opacity 0.15s;
}
.cartao:hover {
  border-color: var(--linha-forte);
  box-shadow: var(--sombra-leve);
}
.cartao:focus-visible {
  outline: 3px solid var(--foco);
  outline-offset: 2px;
}
.cartao.arrastado {
  opacity: 0.35;
  border-style: dashed;
  box-shadow: none;
}
.cartao.pego {
  opacity: 1;
  border: 2px solid var(--brasa);
  box-shadow: 0 0 0 4px var(--brasa-suave);
}
.puxador {
  position: absolute;
  top: 0.35rem;
  right: 0.3rem;
  width: 1.6rem;
  height: 2rem;
  display: grid;
  place-items: center;
  color: var(--texto-3);
  border-radius: 6px;
  /* A alça arrasta na hora no toque: o navegador não pode usar esse gesto pra rolar. */
  touch-action: none;
}
.cartao:hover .puxador {
  color: var(--texto-2);
  background: var(--coluna);
}
.etiquetas {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}
.etiqueta {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  color: var(--cor);
  background: color-mix(in srgb, var(--cor) 12%, white);
  border: 1px solid color-mix(in srgb, var(--cor) 30%, white);
}
.titulo {
  font-size: 0.93rem;
  line-height: 1.35;
  font-weight: 550;
  overflow-wrap: anywhere;
}
.rodape {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  min-height: 1.6rem;
}
.estado {
  margin-right: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  color: var(--texto-2);
}
.estado .icone {
  animation: pulsar 1s ease-in-out infinite;
}
.sem-dono {
  font-size: 0.75rem;
  color: var(--texto-3);
}
@keyframes pulsar {
  50% {
    opacity: 0.35;
  }
}
@media (prefers-reduced-motion: reduce) {
  .estado .icone {
    animation: none;
  }
}
</style>
