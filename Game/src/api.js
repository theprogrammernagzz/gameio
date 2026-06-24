// Sakana Fugu API dispatcher module.
// Calls the OpenAI-compatible Fugu endpoint and drives the AI HUD typewriter animation.

const FUGU_ENDPOINT = 'https://api.sakana.ai/v1/chat/completions';
const FUGU_MODEL    = 'fugu';   // or 'fugu-ultra' for max reasoning

/* ── Typewriter animation ───────────────────────────────── */
export function typeWriter(el, text, speed = 22) {
  el.textContent = '';
  let i = 0;
  const cursor = document.createElement('span');
  cursor.textContent = '▋';
  cursor.style.cssText = 'animation: blink 0.8s step-end infinite; color: #16e0c0;';
  el.appendChild(cursor);

  // inject keyframe if not present
  if (!document.getElementById('_blink_style')) {
    const s = document.createElement('style');
    s.id = '_blink_style';
    s.textContent = '@keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }';
    document.head.appendChild(s);
  }

  return new Promise(resolve => {
    function tick() {
      if (i < text.length) {
        cursor.before(document.createTextNode(text[i++]));
        setTimeout(tick, speed + Math.random() * 18);
      } else {
        cursor.remove();
        resolve();
      }
    }
    tick();
  });
}

/* ── Fugu API call ──────────────────────────────────────── */
export async function callDispatcher(speedKmh, deliveries) {
  const apiKey = localStorage.getItem('sakana_fugu_key');
  if (!apiKey) {
    return "DISPATCH OFFLINE — No API key configured. Hit ⚙ to connect.";
  }

  const systemPrompt = `You are DISPATCH-7, an AI dispatcher for the Sakana Collective — a bioluminescent underwater cyberpunk mega-city run by an AI called Fugu. 
You speak in short, punchy sentences over a crackling radio. 
You are mildly unhinged, deeply knowledgeable about the deep-ocean city, and always slightly suspicious of the driver.
Every message is 1-2 sentences MAX. Under 30 words. No hashtags, no emojis, just raw dispatch comms.`;

  const userPrompt = `Driver just completed delivery #${deliveries}. They were cruising at ${speedKmh} km/h on arrival. 
Give them a crisp radio check-in and hint at what the NEXT cargo might be. Make it atmospheric and cyberpunk-ocean themed.`;

  try {
    const res = await fetch(FUGU_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: FUGU_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userPrompt },
        ],
        temperature: 0.85,
        max_tokens: 70,
      }),
    });

    if (!res.ok) {
      if (res.status === 401) return "DISPATCH ERR 401 — Invalid key. Re-auth required.";
      if (res.status === 429) return "DISPATCH ERR 429 — Rate limited. Slow down, driver.";
      return `DISPATCH ERR ${res.status} — Comms disrupted.`;
    }

    const data = await res.json();
    return data.choices[0].message.content.trim();

  } catch (err) {
    console.error('[Fugu API]', err);
    return "DISPATCH OFFLINE — Signal lost in the deep city.";
  }
}

/* ── Settings UI init ───────────────────────────────────── */
export function initSettingsUI() {
  const btn      = document.getElementById('settings-btn');
  const modal    = document.getElementById('settings-modal');
  const overlay  = document.getElementById('settings-overlay');
  const closeBtn = document.getElementById('close-settings');
  const saveBtn  = document.getElementById('save-api-key');
  const input    = document.getElementById('api-key-input');

  // Pre-fill saved key
  const saved = localStorage.getItem('sakana_fugu_key');
  if (saved) input.value = saved;

  function openModal()  { modal.classList.remove('hidden'); overlay.classList.remove('hidden'); }
  function closeModal() { modal.classList.add('hidden');    overlay.classList.add('hidden'); }

  btn.addEventListener('click', openModal);
  overlay.addEventListener('click', closeModal);
  closeBtn.addEventListener('click', closeModal);

  saveBtn.addEventListener('click', () => {
    const key = input.value.trim();
    if (key) localStorage.setItem('sakana_fugu_key', key);
    else     localStorage.removeItem('sakana_fugu_key');
    closeModal();
  });

  // Close on Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });
}
