import { key, buildIndex } from './recipes.js';
import { invent } from './ai.js';

const $ = id => document.getElementById(id);
const data = await (await fetch('data/recipes.json')).json();
const index = buildIndex(data.recipes);
const SAVE = 'infinicraft-v1';
let save = { found: [...data.base], emoji: {}, ai: {} };
try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE)) }; } catch {}
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch {} };
const icon = n => data.elements[n] || save.emoji[n] || '❔';

function chip(name) {
  const el = document.createElement('button');
  el.className = 'chip';
  el.dataset.name = name;
  el.textContent = `${icon(name)} ${name}`;
  el.onpointerdown = e => start(e, el);
  return el;
}

function render() {
  const q = $('search').value.toLowerCase();
  $('list').replaceChildren(...save.found.filter(n => n.toLowerCase().includes(q)).map(chip));
  $('count').textContent = `${save.found.length} elements discovered`;
}

function place(el, x, y) {
  const b = $('board').getBoundingClientRect();
  el.style.left = Math.max(0, Math.min(x, b.width - el.offsetWidth)) + 'px';
  el.style.top = Math.max(0, Math.min(y, b.height - el.offsetHeight)) + 'px';
}

function start(e, source) {
  e.preventDefault();
  const fromList = source.parentElement === $('list');
  const el = fromList ? chip(source.dataset.name) : source;
  const r = source.getBoundingClientRect();
  const dx = e.clientX - r.left, dy = e.clientY - r.top;
  Object.assign(el.style, { position: 'fixed', zIndex: 9, left: r.left + 'px', top: r.top + 'px' });
  document.body.append(el);
  const move = ev => Object.assign(el.style, { left: ev.clientX - dx + 'px', top: ev.clientY - dy + 'px' });
  const up = ev => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    const b = $('board').getBoundingClientRect();
    const inside = ev.clientX < b.right && ev.clientY < b.bottom && ev.clientX > b.left && ev.clientY > b.top;
    el.style.position = el.style.zIndex = '';
    if (!inside) return el.remove();
    const target = document.elementsFromPoint(ev.clientX, ev.clientY)
      .find(t => t !== el && t.matches('#board .chip'));
    $('board').append(el);
    place(el, ev.clientX - dx - b.left, ev.clientY - dy - b.top);
    if (target) combine(el, target);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
}

async function combine(a, b) {
  const [x, y] = [a.dataset.name, b.dataset.name];
  const k = key(x, y);
  let result = index.get(k) || save.ai[k];
  if (!result && $('ai').checked) {
    $('msg').textContent = 'Inventing…';
    try {
      const made = await invent(x, y, $('apikey').value.trim(), $('model').value.trim());
      result = save.ai[k] = made.name;
      save.emoji[result] ??= made.emoji;
    } catch (err) {
      return $('msg').textContent = `AI request failed (${err.message}). Check your API key and model.`;
    }
  }
  if (!result) return $('msg').textContent = `${x} + ${y} makes nothing yet.`;
  if (!a.isConnected || !b.isConnected) return;
  const isNew = !save.found.includes(result);
  if (isNew) save.found.push(result);
  const made = chip(result);
  if (isNew) made.classList.add('new');
  $('board').append(made);
  place(made, parseFloat(b.style.left), parseFloat(b.style.top));
  a.remove(); b.remove();
  $('msg').textContent = `${isNew ? 'New discovery: ' : ''}${x} + ${y} = ${result}`;
  persist(); render();
}

$('search').oninput = render;
try { $('apikey').value = sessionStorage.getItem('gemini-key') || ''; } catch {}
$('apikey').onchange = () => { try { sessionStorage.setItem('gemini-key', $('apikey').value); } catch {} };
$('clear').onclick = () => $('board').querySelectorAll('.chip').forEach(c => c.remove());
let armed = false;
$('reset').onclick = () => {
  if (!armed) { armed = true; return $('reset').textContent = 'Click again to erase'; }
  try { localStorage.removeItem(SAVE); } catch {}
  location.reload();
};
render();
