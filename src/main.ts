import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import './estilo.css'

createApp(App).use(createPinia()).mount('#app')
