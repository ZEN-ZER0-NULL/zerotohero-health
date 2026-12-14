import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { startAuth } from './lib/auth.svelte'
import { registerServiceWorker } from './lib/update.svelte'

const app = mount(App, { target: document.getElementById('app')! })
startAuth()
registerServiceWorker()

export default app
