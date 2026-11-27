<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useQuadro } from '../estado/quadro.ts'
import { simulacao } from '../estado/simulacao.ts'
import Icone from './Icone.vue'

// Painel "Simular": deixa o servidor lento ou instável e mostra o que foi enviado de verdade.
const loja = useQuadro()
const aberto = ref(false)
const raiz = ref<HTMLElement | null>(null)
const botao = ref<HTMLButtonElement | null>(null)
const ligado = computed(() => simulacao.falha > 0 || simulacao.latencia >= 1500)

function fora(e: PointerEvent) {
  if (aberto.value && raiz.value && !raiz.value.contains(e.target as Node)) aberto.value = false
}
function tecla(e: KeyboardEvent) {
  if (e.key === 'Escape' && aberto.value) {
    aberto.value = false
    botao.value?.focus()
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', fora)
  document.addEventListener('keydown', tecla)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', fora)
  document.removeEventListener('keydown', tecla)
})

const ROTULO = { enviando: 'enviando', ok: 'aceito', falhou: 'recusado' } as const

function restaurar() {
  loja.reiniciar()
  aberto.value = false
  botao.value?.focus()
}
</script>

<template>
  <div ref="raiz" class="menu">
    <button
      ref="botao"
      type="button"
      class="botao fino"
      :class="{ ligado }"
      aria-haspopup="true"
      :aria-expanded="aberto"
      aria-controls="painel-simular"
      @click="aberto = !aberto"
    >
      <Icone nome="simular" />
      <span class="rotulo-encolhe">Simular</span>
      <span v-if="simulacao.falha > 0" class="contador">{{ simulacao.falha }}%</span>
    </button>
    <div v-show="aberto" id="painel-simular" class="painel" role="group" aria-label="Simular o servidor">
      <label class="faixa">
        <span class="linha">
          <b>Latência</b>
          <output>{{ (simulacao.latencia / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1 }) }}s</output>
        </span>
        <input v-model.number="simulacao.latencia" type="range" min="0" max="3000" step="100" />
        <small>Quanto o servidor demora pra responder. O cartão já muda na hora.</small>
      </label>
      <label class="faixa">
        <span class="linha">
          <b>Chance de falha</b>
          <output>{{ simulacao.falha }}%</output>
        </span>
        <input v-model.number="simulacao.falha" type="range" min="0" max="100" step="10" />
        <small>Com 100%, todo envio é recusado e o quadro volta como estava.</small>
      </label>
      <p class="dica">Vale só pra esta aba: abra outra aba sem falha e compare.</p>

      <div class="envios">
        <h3>Últimos envios</h3>
        <ol v-if="loja.envios.length">
          <li v-for="e in loja.envios" :key="e.id" :class="e.situacao">
            <code>{{ e.resumo }}</code>
            <span class="selo">{{ ROTULO[e.situacao] }}</span>
          </li>
        </ol>
        <p v-else class="dica">Nada enviado ainda. Mova um cartão.</p>
      </div>

      <button type="button" class="botao fino restaurar" @click="restaurar">
        <Icone nome="reiniciar" :tamanho="16" />Voltar ao quadro de exemplo
      </button>
    </div>
  </div>
</template>

<style scoped>
.menu {
  position: relative;
}
.ligado {
  border-color: var(--perigo);
  color: var(--perigo);
}
.contador {
  font-size: 0.72rem;
  font-weight: 750;
  padding: 0 0.35rem;
  border-radius: 999px;
  background: var(--perigo);
  color: #fff;
}
.painel {
  position: absolute;
  right: 0;
  top: calc(100% + 0.5rem);
  z-index: 40;
  width: min(23rem, calc(100vw - 1.5rem));
  background: var(--papel);
  color: var(--texto);
  border: 1px solid var(--linha-forte);
  border-radius: 14px;
  box-shadow: var(--sombra);
  padding: 0.9rem;
  display: grid;
  gap: 0.85rem;
}
.faixa {
  display: grid;
  gap: 0.3rem;
}
.linha {
  display: flex;
  justify-content: space-between;
  font-size: 0.88rem;
}
output {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}
input[type='range'] {
  width: 100%;
  accent-color: var(--brasa-forte);
  height: 1.75rem;
}
small,
.dica {
  font-size: 0.76rem;
  color: var(--texto-2);
}
.envios h3 {
  font-size: 0.8rem;
  margin-bottom: 0.35rem;
}
.envios ol {
  list-style: none;
  display: grid;
  gap: 0.3rem;
}
.envios li {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  justify-content: space-between;
  font-size: 0.74rem;
}
.envios code {
  font-family: var(--mono);
  overflow-wrap: anywhere;
  color: var(--texto);
}
.selo {
  flex: none;
  font-weight: 700;
  padding: 0 0.4rem;
  border-radius: 999px;
  background: var(--coluna);
  color: var(--texto-2);
}
.ok .selo {
  background: var(--ok-suave);
  color: var(--ok);
}
.falhou .selo {
  background: var(--perigo-suave);
  color: var(--perigo);
}
.restaurar {
  justify-self: start;
}
/* No celular o botão fica no meio do topo: o painel se prende às bordas da tela, não ao botão. */
@media (max-width: 640px) {
  .menu {
    position: static;
  }
  .painel {
    left: 0.75rem;
    right: 0.75rem;
    width: auto;
    top: calc(100% + 0.25rem);
  }
}
</style>
