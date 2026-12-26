// Infinicraft backend. Run: node server.js  (Node 20.12+)
// .env next to this file: GEMINI_API_KEY=...  BACKEND_TOKEN=...
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';

try { process.loadEnvFile(new URL('.env', import.meta.url)); } catch (e) { if (e.code !== 'ENOENT') throw e; }

const data = {"base":["Water","Fire","Earth","Air"],"elements":{"Water":"💧","Fire":"🔥","Earth":"🌍","Air":"💨","Lake":"🏞️","Energy":"⚡","Mountain":"⛰️","Wind":"🌬️","Steam":"♨️","Mud":"🟤","Mist":"🌫️","Lava":"🌋","Smoke":"🌁","Dust":"🏜️","Sea":"🌊","Ocean":"🐋","Stone":"🪨","Cloud":"☁️","Rain":"🌧️","Storm":"⛈️","Lightning":"🌩️","Plant":"🌱","Tree":"🌳","Forest":"🌲","Algae":"🦠","Life":"✨","Animal":"🐾","Egg":"🥚","Bird":"🐦","Fish":"🐟","Lizard":"🦎","Dragon":"🐉","Human":"🧑","Metal":"⛓️","Sand":"⏳","Glass":"🪟","Brick":"🧱","Wall":"🏗️","House":"🏠","Village":"🏘️","City":"🏙️","Tool":"🔨","Wood":"🪵","Boat":"⛵","Charcoal":"⚫","Farmer":"🧑‍🌾","Wheat":"🌾","Flour":"🥣","Bread":"🍞","Electricity":"🔌","Lamp":"💡","Machine":"⚙️","Airplane":"✈️","Car":"🚗","Robot":"🤖","Hourglass":"⌛","Rocket":"🚀","Moon":"🌙","Sun":"☀️","Rainbow":"🌈"},"recipes":[["Water","Water","Lake"],["Fire","Fire","Energy"],["Earth","Earth","Mountain"],["Air","Air","Wind"],["Water","Fire","Steam"],["Water","Earth","Mud"],["Water","Air","Mist"],["Fire","Earth","Lava"],["Fire","Air","Smoke"],["Earth","Air","Dust"],["Lake","Lake","Sea"],["Sea","Sea","Ocean"],["Lava","Water","Stone"],["Lava","Air","Stone"],["Mist","Air","Cloud"],["Cloud","Water","Rain"],["Cloud","Energy","Storm"],["Storm","Energy","Lightning"],["Rain","Earth","Plant"],["Plant","Earth","Tree"],["Tree","Tree","Forest"],["Plant","Water","Algae"],["Ocean","Energy","Life"],["Life","Earth","Animal"],["Life","Stone","Egg"],["Egg","Air","Bird"],["Egg","Water","Fish"],["Egg","Earth","Lizard"],["Lizard","Fire","Dragon"],["Animal","Earth","Human"],["Stone","Fire","Metal"],["Stone","Air","Sand"],["Sand","Fire","Glass"],["Mud","Fire","Brick"],["Brick","Brick","Wall"],["Wall","Wall","House"],["House","House","Village"],["Village","Village","City"],["Human","Metal","Tool"],["Tool","Tree","Wood"],["Wood","Water","Boat"],["Wood","Fire","Charcoal"],["Human","Plant","Farmer"],["Farmer","Plant","Wheat"],["Wheat","Stone","Flour"],["Flour","Fire","Bread"],["Metal","Energy","Electricity"],["Electricity","Glass","Lamp"],["Electricity","Tool","Machine"],["Machine","Air","Airplane"],["Machine","Earth","Car"],["Machine","Human","Robot"],["Glass","Sand","Hourglass"],["Airplane","Fire","Rocket"],["Rocket","Stone","Moon"],["Fire","Cloud","Sun"],["Sun","Rain","Rainbow"]]};

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

async function invent(a, b, apiKey, model) {
  const res = await fetch(`${BASE}${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text:
        `Crafting game for children: what does "${a}" + "${b}" make? Reply with JSON {"name":"...","emoji":"..."}. Family friendly, short name, one emoji.` }] }],
      generationConfig: { responseMimeType: 'application/json' }
    })
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const parts = (await res.json()).candidates?.[0]?.content?.parts ?? [];
  const { name, emoji } = JSON.parse(parts.filter(p => !p.thought).map(p => p.text ?? '').join(''));
  if (typeof name !== 'string' || !name.trim()) throw new Error('Bad reply');
  return { name: name.trim().slice(0, 30), emoji: String(emoji || '❔').slice(0, 8) };
}

const key = (a, b) => [a, b].sort().join('+');

function createApp({ token, apiKey, model, cacheFile, maxPerMinute = 60, generate = invent }) {
  let cache = {};
  try { cache = JSON.parse(readFileSync(cacheFile)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const emoji = new Map(Object.entries(data.elements));
  const fixed = new Map(data.recipes.map(([a, b, r]) => [key(a, b), r]));
  for (const r of Object.values(cache)) emoji.set(r.name, r.emoji);
  const pending = new Map();
  let calls = [];

  async function combine(a, b) {
    const k = key(a, b);
    if (fixed.has(k)) return { name: fixed.get(k), emoji: emoji.get(fixed.get(k)) };
    if (Object.hasOwn(cache, k)) return cache[k];
    if (!pending.has(k)) {
      calls = calls.filter(t => Date.now() - t < 60000);
      if (calls.length >= maxPerMinute) throw Object.assign(new Error('Busy'), { status: 429 });
      calls.push(Date.now());
      pending.set(k, generate(a, b, apiKey, model).then(r => {
        cache[k] = r;
        if (!emoji.has(r.name)) emoji.set(r.name, r.emoji);
        writeFileSync(cacheFile + '.tmp', JSON.stringify(cache));
        renameSync(cacheFile + '.tmp', cacheFile);
        return r;
      }).finally(() => pending.delete(k)));
    }
    return pending.get(k);
  }

  const expected = Buffer.from(`Bearer ${token}`);
  const authorized = h => { const g = Buffer.from(h || ''); return g.length === expected.length && timingSafeEqual(g, expected); };

  return createServer(async (req, res) => {
    const send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.method !== 'POST' || req.url !== '/combine') return send(404, { error: 'Not found' });
    if (!authorized(req.headers.authorization)) return send(401, { error: 'Unauthorized' });
    let a, b;
    try {
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 1000) return send(413, { error: 'Too large' }); }
      ({ a, b } = JSON.parse(raw));
    } catch { return send(400, { error: 'Bad JSON' }); }
    // Only known elements reach the AI, so players cannot inject prompts.
    if (!emoji.has(a) || !emoji.has(b)) return send(400, { error: 'Unknown element' });
    try { send(200, await combine(a, b)); }
    catch (e) { console.error(e.message); send(e.status === 429 ? 429 : 502, { error: 'Could not combine' }); }
  });
}

const { GEMINI_API_KEY: apiKey, BACKEND_TOKEN: token, GEMINI_MODEL: model = 'gemini-3.5-flash-lite', PORT = 3000, CACHE_FILE = 'cache.json' } = process.env;
if (!apiKey || !token) throw new Error('Set GEMINI_API_KEY and BACKEND_TOKEN in .env');
createApp({ apiKey, token, model, cacheFile: CACHE_FILE }).listen(PORT, () => console.log(`Listening on ${PORT}`));
