<script setup lang="ts">
import { computed } from 'vue'
import type { Pessoa } from '../dominio/tipos.ts'

const props = defineProps<{ pessoa: Pessoa }>()
const iniciais = computed(() =>
  props.pessoa.nome
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join(''),
)
</script>

<template>
  <span class="avatar" :style="{ background: pessoa.cor }" :title="pessoa.nome">
    <span aria-hidden="true">{{ iniciais }}</span>
    <span class="so-leitor">{{ pessoa.nome }}</span>
  </span>
</template>

<style scoped>
.avatar {
  width: 1.65rem;
  height: 1.65rem;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
  color: #fff;
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  flex: none;
}
</style>
