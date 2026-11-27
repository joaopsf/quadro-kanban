<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Avisos from './componentes/Avisos.vue'
import BarraFiltros from './componentes/BarraFiltros.vue'
import DetalhesCartao from './componentes/DetalhesCartao.vue'
import GuiaRapido from './componentes/GuiaRapido.vue'
import Icone from './componentes/Icone.vue'
import MenuSimular from './componentes/MenuSimular.vue'
import QuadroKanban from './componentes/QuadroKanban.vue'
import { FILTRO_VAZIO, type Filtro } from './dominio/quadro.ts'
import { useQuadro } from './estado/quadro.ts'

// O guia aparece na primeira visita; depois de fechado, só volta pelo botão "Como testar".
const CHAVE_GUIA = 'quadro-kanban:guia-fechado'
function lerGuia() {
  try {
    return localStorage.getItem(CHAVE_GUIA) !== '1'
  } catch {
    return true
  }
}
const guiaAberto = ref(lerGuia())
watch(guiaAberto, (aberto) => {
  try {
    localStorage.setItem(CHAVE_GUIA, aberto ? '0' : '1')
  } catch {
    // Sem armazenamento: o guia só não fica lembrado.
  }
})

const loja = useQuadro()
const filtro = ref<Filtro>({ ...FILTRO_VAZIO })
const aberto = ref<string | null>(null)
const salvando = computed(() => loja.pendentes.length)

// Ctrl+Z / Ctrl+Shift+Z (e Ctrl+Y). Dentro de campo de texto, o desfazer é o do próprio campo.
function atalho(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return
  const alvo = e.target
  if (alvo instanceof Element && alvo.closest('input, textarea, [contenteditable="true"], dialog[open]')) return
  const k = e.key.toLowerCase()
  if (k === 'z' && !e.shiftKey) {
    e.preventDefault()
    void loja.desfazer()
  } else if ((k === 'z' && e.shiftKey) || k === 'y') {
    e.preventDefault()
    void loja.refazer()
  }
}
onMounted(() => window.addEventListener('keydown', atalho))
onBeforeUnmount(() => window.removeEventListener('keydown', atalho))

const linkNovaAba = typeof location !== 'undefined' ? location.href : '#'
</script>

<template>
  <a class="pular" href="#quadro">Pular pro quadro</a>
  <header class="topo">
    <div class="marca">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--brasa)" />
        <rect x="6" y="7" width="5.5" height="16" rx="1.6" fill="#fff" />
        <rect x="13.25" y="7" width="5.5" height="10" rx="1.6" fill="#fff" fill-opacity=".7" />
        <rect x="20.5" y="9" width="5.5" height="7" rx="1.6" fill="#fff" transform="rotate(10 23 12)" />
      </svg>
      <span class="nome">Quadro</span>
      <span class="descricao">Kanban com arrastar feito à mão</span>
    </div>

    <div class="acoes">
      <span class="salvo" :class="{ ocupado: salvando > 0 }">
        <Icone :nome="salvando > 0 ? 'enviando' : 'nuvem'" :tamanho="17" />
        <span class="rotulo-encolhe">{{ salvando > 0 ? `Salvando ${salvando}…` : 'Tudo salvo' }}</span>
      </span>
      <div class="par" role="group" aria-label="Histórico">
        <button
          type="button"
          class="botao fino quadrado"
          :disabled="!loja.podeDesfazer"
          aria-label="Desfazer"
          title="Desfazer (Ctrl+Z)"
          @click="loja.desfazer()"
        >
          <Icone nome="desfazer" />
        </button>
        <button
          type="button"
          class="botao fino quadrado"
          :disabled="!loja.podeRefazer"
          aria-label="Refazer"
          title="Refazer (Ctrl+Shift+Z)"
          @click="loja.refazer()"
        >
          <Icone nome="refazer" />
        </button>
      </div>
      <button v-if="!guiaAberto" type="button" class="botao fino" @click="guiaAberto = true">
        <Icone nome="ajuda" />
        <span class="rotulo-encolhe">Como testar</span>
      </button>
      <MenuSimular />
      <a class="botao fino" :href="linkNovaAba" target="_blank" rel="noopener" title="Abre o mesmo quadro em outra aba">
        <Icone nome="abas" />
        <span class="rotulo-encolhe">Nova aba</span>
      </a>
      <a class="autor" href="https://joaopaulo.omniahub.com.br" target="_blank" rel="noopener">por João Paulo ↗</a>
    </div>
  </header>

  <GuiaRapido v-if="guiaAberto" @fechar="guiaAberto = false" />
  <BarraFiltros v-model="filtro" />
  <main id="quadro" tabindex="-1">
    <h1 class="so-leitor">Quadro do time</h1>
    <QuadroKanban :filtro="filtro" @abrir="aberto = $event" />
  </main>

  <DetalhesCartao :cartao-id="aberto" @fechar="aberto = null" />
  <Avisos />
  <div class="so-leitor" aria-live="assertive" aria-atomic="true">{{ loja.anuncio }}</div>
</template>

<style scoped>
.topo {
  position: relative;
  z-index: 30;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem 1rem;
  padding: 0.7rem var(--margem);
  background: var(--tinta);
  color: #fff;
}
.marca {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.nome {
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.descricao {
  font-size: 0.82rem;
  color: #b9c3d9;
}
.acoes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}
.par {
  display: flex;
  gap: 0.25rem;
}
.salvo {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  color: #b9e8c9;
  padding: 0 0.4rem;
  min-width: 7.5rem;
}
.salvo.ocupado {
  color: #ffd6a8;
}
.salvo.ocupado .icone {
  animation: pulsar 1s ease-in-out infinite;
}
.autor {
  color: #dfe5f2;
  font-size: 0.82rem;
  font-weight: 600;
  text-decoration: none;
  padding: 0.4rem 0.3rem;
  border-radius: 6px;
}
.autor:hover {
  color: #fff;
  text-decoration: underline;
}
.topo :deep(.botao.fino) {
  background: rgb(255 255 255 / 0.08);
  border-color: rgb(255 255 255 / 0.22);
  color: #fff;
}
.topo :deep(.botao.fino:hover:not(:disabled)) {
  background: rgb(255 255 255 / 0.16);
}
.topo :deep(.botao.fino.ligado) {
  border-color: #ff8a6b;
  color: #ffb19c;
}
.topo :deep(:focus-visible) {
  outline-color: #ffb19c;
}
main:focus {
  outline: none;
}
@keyframes pulsar {
  50% {
    opacity: 0.35;
  }
}
@media (max-width: 760px) {
  .descricao {
    display: none;
  }
  .salvo {
    min-width: 0;
  }
}
@media (max-width: 520px) {
  .acoes {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
