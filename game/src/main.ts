import { mount } from 'svelte';
import './ui/theme.css';
import App from './ui/App.svelte';
import { installDebug } from './state/debug';

installDebug();
mount(App, { target: document.getElementById('app')! });
