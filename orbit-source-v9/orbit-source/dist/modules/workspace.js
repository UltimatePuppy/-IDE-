import {initialFiles} from './starter.js';
const storageKey='orbit-ide-workspace-v1';
export const cloneInitial = () => Object.fromEntries(Object.entries(initialFiles));
export let state = { files: cloneInitial(), open: ['index.html', 'style.css', 'script.js'], active: 'index.html', autoRun: true };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && saved.files && typeof saved.files === 'object' && !Array.isArray(saved.files)) {
    const files = Object.fromEntries(Object.entries(saved.files).filter(([key, value]) => typeof key === 'string' && typeof value === 'string'));
    state = { files, open: Array.isArray(saved.open) ? saved.open.filter((name) => Object.hasOwn(files, name)) : [], active: Object.hasOwn(files, saved.active) ? saved.active : null, autoRun: saved.autoRun !== false };
  }
} catch (_) { /* Start with the sample if saved data is unavailable. */ }
if (state.active && !state.open.includes(state.active)) state.open.push(state.active);
export function saveWorkspace(){localStorage.setItem(storageKey,JSON.stringify(state));}
