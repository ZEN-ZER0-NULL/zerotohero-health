import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { startAuth } from './lib/auth.svelte'
import { registerServiceWorker } from './lib/update.svelte'
import { startSync } from './lib/sync.svelte'

const app = mount(App, { target: document.getElementById('app')! })
startAuth()
startSync()
registerServiceWorker()

export default app
