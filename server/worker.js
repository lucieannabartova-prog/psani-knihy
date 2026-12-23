// Prostředník mezi aplikací Mezi řádky a Claude. Klíč zná jen tenhle server.
// Tajné údaje (nastavují se v Cloudflare, nikdy sem): ANTHROPIC_API_KEY, HESLO
const MODELY = ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5', 'claude-fable-5-2'];
const MAX_TELO = 24 * 1024 * 1024; // dvanáct screenshotů se vejde

async function stejneHeslo(a, b) { // porovnání, které neprozradí heslo dobou trvání
  const h = async x => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let r = 0; for (let i = 0; i < x.length; i++) r |= x[i] ^ y[i];
  return r === 0;
}

export default {
  async fetch(req, env) {
    const povoleny = env.ADRESA_APLIKACE, zdroj = req.headers.get('origin');
    const cors = { 'access-control-allow-origin': povoleny, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400', vary: 'origin' };
    const chyba = (status, message) => Response.json({ type: 'error', error: { message } }, { status, headers: cors });
    if (zdroj !== povoleny) return new Response('Zakázáno', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/v1/messages') return chyba(404, 'Tady nic není.');
    if (!env.HESLO || env.HESLO.length < 20 || !env.ANTHROPIC_API_KEY) return chyba(500, 'Server nemá nastavené heslo (aspoň 20 znaků) nebo klíč.');
    if (!await stejneHeslo(req.headers.get('authorization') || '', `Bearer ${env.HESLO}`)) return chyba(401, 'Špatné heslo.');
    if (+(req.headers.get('content-length') || 0) > MAX_TELO) return chyba(413, 'Moc velký požadavek.');
    const text = await req.text();
    if (text.length > MAX_TELO) return chyba(413, 'Moc velký požadavek.');
    let b; try { b = JSON.parse(text); } catch { return chyba(400, 'Nečitelný požadavek.'); }
    if (!b || !MODELY.includes(b.model)) return chyba(400, 'Tenhle model server nepovoluje.');
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: b.model, max_tokens: Math.min(+b.max_tokens || 4096, 32000), stream: true, system: b.system, messages: b.messages }),
    });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'content-type': r.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' } });
  },
};
