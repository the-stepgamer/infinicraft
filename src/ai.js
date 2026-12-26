// Calls the Gemini API from the browser with the player's own key.
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

export async function invent(a, b, apiKey, model) {
  if (!apiKey) throw new Error('No API key');
  const res = await fetch(`${BASE}${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text:
        `Crafting game: what does "${a}" + "${b}" make? Reply with JSON {"name":"...","emoji":"..."}. Short name, one emoji.` }] }],
      generationConfig: { responseMimeType: 'application/json' }
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const parts = (await res.json()).candidates?.[0]?.content?.parts ?? [];
  const text = parts.filter(p => !p.thought).map(p => p.text ?? '').join('');
  const { name, emoji } = JSON.parse(text);
  if (typeof name !== 'string' || !name.trim()) throw new Error('Bad reply');
  return { name: name.trim().slice(0, 30), emoji: String(emoji || '❔').slice(0, 8) };
}
