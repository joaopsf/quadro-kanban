<script setup lang="ts">
import { useAvisos } from '../estado/avisos.ts'
import Icone from './Icone.vue'

const avisos = useAvisos()
</script>

<template>
  <div class="avisos" aria-live="polite" aria-relevant="additions">
    <div v-for="a in avisos.lista" :key="a.id" class="aviso" :class="a.tipo">
      <Icone :nome="a.tipo === 'erro' ? 'alerta' : 'concluir'" class="sinal" />
      <p>{{ a.texto }}</p>
      <button v-if="a.acao" type="button" class="acao" @click="avisos.agir(a.id)">
        <Icone :nome="a.acao.icone" :tamanho="16" />{{ a.acao.rotulo }}
      </button>
      <button type="button" class="fechar" aria-label="Fechar aviso" @click="avisos.fechar(a.id)">
        <Icone nome="fechar" :tamanho="16" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.avisos {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 60;
  display: grid;
  gap: 0.5rem;
  width: min(25rem, calc(100vw - 2rem));
}
.aviso {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  padding: 0.6rem 0.5rem 0.6rem 0.8rem;
  border-radius: 12px;
  background: var(--tinta);
  color: #fff;
  box-shadow: var(--sombra);
  font-size: 0.88rem;
  animation: entrar 0.18s ease-out;
}
.aviso.erro {
  border-left: 5px solid #ff8a6b;
}
.sinal {
  flex: none;
}
.aviso.erro .sinal {
  color: #ffb19c;
}
p {
  flex: 1 1 13rem;
}
.acao {
  flex: none;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 2.25rem;
  padding: 0 0.7rem;
  border: 0;
  border-radius: 8px;
  background: #fff;
  color: var(--tinta);
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
}
.fechar {
  flex: none;
  width: 2.25rem;
  height: 2.25rem;
  display: grid;
  place-items: center;
  border: 0;
  background: none;
  color: #dfe5f2;
  border-radius: 8px;
  cursor: pointer;
}
.fechar:hover {
  background: rgb(255 255 255 / 0.12);
}
.aviso :focus-visible {
  outline: 3px solid #ffb19c;
  outline-offset: 2px;
}
@keyframes entrar {
  from {
    transform: translateY(8px);
    opacity: 0;
  }
}
@media (max-width: 520px) {
  .avisos {
    right: 0.75rem;
    left: 0.75rem;
    bottom: 0.75rem;
    width: auto;
  }
}
@media (prefers-reduced-motion: reduce) {
  .aviso {
    animation: none;
  }
}
</style>
