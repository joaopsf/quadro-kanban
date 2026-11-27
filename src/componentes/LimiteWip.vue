<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Coluna } from '../dominio/tipos.ts'
import Icone from './Icone.vue'

// Limite de WIP (trabalho em andamento) da coluna. Passar do limite não é proibido, só fica avisado:
// é assim que times usam na prática, e travar o arrasto irrita mais do que ajuda.
const props = defineProps<{ coluna: Coluna }>()
const emit = defineEmits<{ mudar: [valor: number | null] }>()

const aberto = ref(false)
const raiz = ref<HTMLElement | null>(null)
const botao = ref<HTMLButtonElement | null>(null)
const painelId = `limite-${props.coluna.id}`

async function abrir() {
  aberto.value = !aberto.value
  if (aberto.value) {
    await nextTick()
    raiz.value?.querySelector<HTMLButtonElement>('.painel button')?.focus()
  }
}
function fechar(devolverFoco = true) {
  aberto.value = false
  if (devolverFoco) botao.value?.focus()
}
function mudar(delta: number) {
  const atual = props.coluna.limiteWip ?? 0
  emit('mudar', Math.max(1, atual + delta))
}

function fora(e: PointerEvent) {
  if (aberto.value && raiz.value && !raiz.value.contains(e.target as Node)) fechar(false)
}
function tecla(e: KeyboardEvent) {
  if (e.key === 'Escape' && aberto.value) {
    e.stopPropagation()
    fechar()
  }
}
onMounted(() => document.addEventListener('pointerdown', fora))
onBeforeUnmount(() => document.removeEventListener('pointerdown', fora))
</script>

<template>
  <div ref="raiz" class="limite" @keydown="tecla">
    <button
      ref="botao"
      type="button"
      class="gatilho"
      :aria-expanded="aberto"
      :aria-controls="painelId"
      :aria-label="`Limite de WIP de ${coluna.titulo}`"
      title="Limite de WIP"
      @click="abrir"
    >
      <Icone nome="limite" :tamanho="17" />
    </button>
    <div v-show="aberto" :id="painelId" class="painel" role="group" :aria-label="`Limite de ${coluna.titulo}`">
      <p class="rotulo">Limite de cartões</p>
      <div class="passo">
        <button
          type="button"
          class="redondo"
          aria-label="Diminuir limite"
          :disabled="coluna.limiteWip === null || coluna.limiteWip <= 1"
          @click="mudar(-1)"
        >
          <Icone nome="menos" :tamanho="16" />
        </button>
        <output aria-live="polite">{{ coluna.limiteWip ?? 'sem' }}</output>
        <button type="button" class="redondo" aria-label="Aumentar limite" @click="mudar(1)"><Icone nome="mais" :tamanho="16" /></button>
      </div>
      <button v-if="coluna.limiteWip !== null" type="button" class="tirar" @click="emit('mudar', null)">
        <Icone nome="fechar" :tamanho="15" />Tirar limite
      </button>
    </div>
  </div>
</template>

<style scoped>
.limite {
  position: relative;
}
.gatilho {
  width: 2.25rem;
  height: 2.25rem;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--texto-2);
  cursor: pointer;
}
.gatilho:hover,
.gatilho[aria-expanded='true'] {
  background: var(--papel);
  color: var(--texto);
}
.painel {
  position: absolute;
  right: 0;
  top: calc(100% + 0.35rem);
  z-index: 20;
  width: 12rem;
  padding: 0.7rem;
  background: var(--papel);
  border: 1px solid var(--linha-forte);
  border-radius: 12px;
  box-shadow: var(--sombra);
  display: grid;
  gap: 0.5rem;
}
.rotulo {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--texto-2);
}
.passo {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
output {
  font-size: 1.15rem;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}
.redondo {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  border: 1px solid var(--linha-forte);
  background: var(--papel);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.redondo:disabled {
  opacity: 0.4;
  cursor: default;
}
.tirar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  border: 0;
  background: var(--coluna);
  border-radius: 8px;
  padding: 0.45rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}
</style>
