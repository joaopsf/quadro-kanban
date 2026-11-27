<script setup lang="ts">
import { computed } from 'vue'
import { ETIQUETAS, PESSOAS } from '../dados/exemplo.ts'
import { filtroAtivo, FILTRO_VAZIO, passaNoFiltro, type Filtro } from '../dominio/quadro.ts'
import { useQuadro } from '../estado/quadro.ts'
import Avatar from './Avatar.vue'
import Icone from './Icone.vue'

const filtro = defineModel<Filtro>({ required: true })
const loja = useQuadro()

const todos = computed(() => Object.values(loja.quadro.cartoes))
const mostrando = computed(() => todos.value.filter((c) => passaNoFiltro(c, filtro.value)).length)

function alternar(campo: 'etiquetas' | 'responsaveis', id: string) {
  const lista = filtro.value[campo]
  filtro.value = { ...filtro.value, [campo]: lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id] }
}
</script>

<template>
  <section class="filtros" aria-label="Filtros">
    <label class="busca">
      <Icone nome="busca" :tamanho="17" />
      <span class="so-leitor">Buscar cartões</span>
      <input
        :value="filtro.busca"
        type="search"
        placeholder="Buscar cartões"
        autocomplete="off"
        @input="filtro = { ...filtro, busca: ($event.target as HTMLInputElement).value }"
      />
    </label>

    <div class="grupo" role="group" aria-label="Filtrar por etiqueta">
      <button
        v-for="e in ETIQUETAS"
        :key="e.id"
        type="button"
        class="chip"
        :style="{ '--cor': e.cor }"
        :aria-pressed="filtro.etiquetas.includes(e.id)"
        @click="alternar('etiquetas', e.id)"
      >
        {{ e.nome }}
      </button>
    </div>

    <div class="grupo pessoas" role="group" aria-label="Filtrar por responsável">
      <button
        v-for="p in PESSOAS"
        :key="p.id"
        type="button"
        class="pessoa"
        :aria-pressed="filtro.responsaveis.includes(p.id)"
        @click="alternar('responsaveis', p.id)"
      >
        <Avatar :pessoa="p" />
      </button>
    </div>

    <p class="resumo" aria-live="polite">
      <template v-if="filtroAtivo(filtro)">
        {{ mostrando }} de {{ todos.length }} cartões
        <button type="button" class="limpar" @click="filtro = { ...FILTRO_VAZIO }"><Icone nome="limpar" :tamanho="15" />Limpar</button>
      </template>
    </p>
  </section>
</template>

<style scoped>
.filtros {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 1rem;
  padding: 0.9rem var(--margem) 0;
}
.busca {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.7rem;
  height: 2.5rem;
  background: var(--papel);
  border: 1px solid var(--linha-forte);
  border-radius: 999px;
  color: var(--texto-2);
  flex: 1 1 14rem;
  max-width: 20rem;
}
.busca:focus-within {
  outline: 3px solid var(--foco);
  outline-offset: 1px;
}
.busca input {
  border: 0;
  background: none;
  outline: none;
  width: 100%;
  color: var(--texto);
}
.grupo {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.chip {
  min-height: 2.25rem;
  padding: 0 0.7rem;
  border-radius: 999px;
  border: 1.5px solid color-mix(in srgb, var(--cor) 35%, white);
  background: var(--papel);
  color: var(--cor);
  font-weight: 650;
  font-size: 0.8rem;
  cursor: pointer;
}
.chip[aria-pressed='true'] {
  background: var(--cor);
  border-color: var(--cor);
  color: #fff;
}
.pessoa {
  width: 2.25rem;
  height: 2.25rem;
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2px solid transparent;
  background: none;
  cursor: pointer;
}
.pessoa[aria-pressed='true'] {
  border-color: var(--tinta);
  box-shadow: 0 0 0 2px var(--papel) inset;
}
.pessoas:has([aria-pressed='true']) .pessoa[aria-pressed='false'] {
  opacity: 0.45;
}
.resumo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.82rem;
  color: var(--texto-2);
  min-height: 2.25rem;
}
.limpar {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  border: 0;
  background: none;
  font-weight: 650;
  color: var(--tinta);
  cursor: pointer;
  padding: 0.3rem 0.4rem;
  border-radius: 6px;
  text-decoration: underline;
}
@media (max-width: 640px) {
  .busca {
    max-width: none;
    flex-basis: 100%;
  }
}
</style>
