// Data, ukládání, záloha na GitHub, volání AI, místní kontroly a export.

const uid = () => Math.random().toString(36).slice(2, 9);
const novaKapitola = (title = '') => ({ id: uid(), title, pov: '', when: '', where: '', brief: '', text: '', summary: '', goal: '', conflict: '', change: '', hook: '', timeline: [], explained: [], states: [], findings: [], versions: [], checked: '', review: null, branches: null, ai: '', scenes: [], rels: [], curve: {}, lines: [], notes: [], navrh: null, inner: {}, scenyStranou: [], rucne: {}, navrhOsnovy: {}, curveR: {}, smazane: [], dopadCeka: null });
const novaPostava = (o = {}) => ({ id: uid(), name: '', byvala: [], chat: [], draft: '', talk: [], talkDraft: '', moment: '', photo: '', ...Object.fromEntries(POLE_POSTAVY.map(([k]) => [k, ''])), ...o });
const novaKniha = (title = 'Moje kniha') => ({ id: uid(), title, genre: '', person: '', tense: '', heat: 'zavřené dveře, scéna skončí dřív', premise: '', want: '', obstacle: '', stakes: '', theme: '', beat1: '', beat2: '', beat3: '', beat4: '', target: 80000, chapters: [novaKapitola('1. kapitola')], characters: [], suggested: [], talks: [], threads: [], known: [], ideas: '', review: null, author: '', audience: '', mood: '', intent: '', world: [], lines: [], notes: [], noteDraft: '', studio: {}, studioDraft: '', styl: '', facts: [], psych: [], board: null, whatifs: [], whatDraft: '', pub: {}, log: {} });
const novyStav = () => { const b = novaKniha(); return { v: 2, rev: 0, kos: [], books: [b], current: b.id, voice: { samples: [], rules: '', philosophy: '', drama: '', zjisteni: [], historie: [], examples: [], reakce: [], profile: '', banned: '', tech: { proud: 0, situace: 0, dva: 0 } } }; };

const TECH_STARE = { soukupova: 'proud', hartl: 'situace', tomforde: 'dva' };
const prevedTech = t => { const o = { proud: 0, situace: 0, dva: 0 }; for (const k in t || {}) { const n = TECH_STARE[k] || k; if (n in o) o[n] = +t[k] || 0; } return o; };
const typTextu = x => (['beletrie', 'rec'].includes(x.typ) ? x.typ : x.q === 'Z knihy' || /fikce|próza/i.test(x.q || '') ? 'beletrie' : 'rec');
function opravHlas(v) { v.tech = prevedTech(v.tech); for (const x of v.samples) x.typ = typTextu(x); }
function doplnStav(s) { // starší nebo neúplná záloha nesmí aplikaci shodit
  if (!s || !Array.isArray(s.books) || !s.books.length) throw new Error('Tohle není záloha z téhle aplikace.');
  const z = novyStav();
  s.voice = { ...z.voice, ...s.voice };
  opravHlas(s.voice);
  s.books = s.books.map(b => {
    const n = { ...novaKniha(), ...b };
    n.chapters = (b.chapters && b.chapters.length ? b.chapters : [novaKapitola()]).map(c => ({ ...novaKapitola(), ...c }));
    n.characters = (b.characters || []).map(c => novaPostava(c));
    (b.chapters || []).forEach((c, i) => { const k = n.chapters[i]; if (c.rucne) return; // starší data: nevíme, co je psané ručně, tak se nic nepřepíše bez ptaní
      if (k.summary.trim()) k.rucne = { summary: true };
      k.scenes.forEach(s => { s.r = Object.fromEntries(Object.keys(s).filter(x => typeof s[x] === 'string' && s[x].trim() && x !== 'id').map(x => [x, true])); }); });
    n.known = (n.known || []).filter(x => !(n.characters.some(c => stejneJmeno(c.name, x.term)) && n.characters.some(c => stejneJmeno(c.name, x.how)))); // zbytky po chybě ve formuláři vztahů
    svaz(n);
    if (txt(n.ideas).trim()) { n.notes.push({ id: uid(), text: n.ideas.trim(), kind: 'Poznámka', link: '', at: Date.now() }); n.ideas = ''; }
    return n;
  });
  if (!s.books.some(b => b.id === s.current)) s.current = s.books[0].id;
  s.rev = s.rev || 0; s.kos = Array.isArray(s.kos) ? s.kos : [];
  return s;
}

// ---------- ukládání v prohlížeči ----------
const DB = {
  db: null,
  open() {
    return new Promise((ok, ko) => {
      const r = indexedDB.open('psani-knihy', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { DB.db = r.result; ok(); };
      r.onerror = () => ko(r.error);
    });
  },
  get: k => new Promise((ok, ko) => { const r = DB.db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }),
  set: (k, v) => new Promise((ok, ko) => { const t = DB.db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error); }),
};
const Nast = {
  data: { provider: 'rucne', claudeKey: '', geminiKey: '', writeModel: 'claude-opus-5-6', checkModel: 'claude-sonnet-5-6', geminiModel: 'gemini-3.5-flash', autoCheck: true, preCheck: true, spent: 0, month: '', limit: 10, theme: 'auto', pamatovat: 'relace', serverUrl: '', serverHeslo: '', maxVerzi: 50, verzePo: 10, krit: 2, podrob: 2, studioKap: true, ghToken: '', ghRepo: '', ghSha: '', ghRev: 0 },
  load() {
    try {
      const u = JSON.parse(localStorage.getItem('psani-knihy-nastaveni') || '{}');
      if (!u.pamatovat && TAJNE.some(k => u[k])) u.pamatovat = 'trvale'; // kdo už klíč uložený měl, nesmí o něj přijít
      Object.assign(Nast.data, u);
      if (UCET && u.provider !== 'rucne') Nast.data.provider = 'ucet';
      if (Nast.data.pamatovat === 'relace') Object.assign(Nast.data, JSON.parse(sessionStorage.getItem('psani-knihy-klice') || '{}'));
    } catch { if (UCET) Nast.data.provider = 'ucet'; /* bez úložiště jen do zavření */ }
  },
  save() {
    try {
      const d = { ...Nast.data }, t = Object.fromEntries(TAJNE.map(k => [k, d[k]]));
      if (d.pamatovat === 'relace') { for (const k of TAJNE) d[k] = ''; sessionStorage.setItem('psani-knihy-klice', JSON.stringify(t)); } else sessionStorage.removeItem('psani-knihy-klice');
      localStorage.setItem('psani-knihy-nastaveni', JSON.stringify(d));
    } catch { /* dtto */ }
  },
};

// ---------- záloha do soukromého repozitáře ----------
const Zaloha = {
  soubor: 'kniha.json',
  zapnuta: () => !!(Nast.data.ghToken && /^[\w.-]+\/[\w.-]+$/.test(Nast.data.ghRepo)),
  async api(cesta, opt = {}) {
    let r;
    try {
      r = await fetch(`https://api.github.com/repos/${Nast.data.ghRepo}${cesta}`, { cache: 'no-store', ...opt, headers: { Authorization: `Bearer ${Nast.data.ghToken}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...opt.headers } });
    } catch { throw new Error('GitHub teď není dostupný. Zkontroluj připojení.'); }
    return r;
  },
  chyba(r) {
    if (r.status === 401) return new Error('GitHub nepřijal token. Možná vypršel, vytvoř nový.');
    if (r.status === 403) return new Error('Token nemá právo zapisovat. Potřebuje Contents: Read and write.');
    if (r.status === 404) return new Error('Repozitář se nenašel. Zkontroluj název a jestli k němu má token přístup.');
    return new Error(`GitHub vrátil chybu ${r.status}.`);
  },
  async vzdalene() { // sha souboru, nebo '' když ještě není
    const info = await Zaloha.api('');
    if (!info.ok) throw Zaloha.chyba(info);
    if (!(await info.json()).private) throw new Error('Tenhle repozitář je veřejný a rukopis by si mohl přečíst kdokoli. Vyber soukromý.');
    const r = await Zaloha.api('/contents/');
    if (r.status === 404) return '';
    if (!r.ok) throw Zaloha.chyba(r);
    return ((await r.json()).find(f => f.name === Zaloha.soubor) || {}).sha || '';
  },
  async stahni() {
    const sha = await Zaloha.vzdalene();
    if (!sha) return null;
    const r = await Zaloha.api('/contents/' + Zaloha.soubor, { headers: { Accept: 'application/vnd.github.raw+json' } });
    if (!r.ok) throw Zaloha.chyba(r);
    return { sha, stav: doplnStav(JSON.parse(await r.text())) };
  },
  async nahraj(stav, prepsat) { // vrací 'ok' nebo 'konflikt'
    const sha = await Zaloha.vzdalene();
    if (sha && sha !== Nast.data.ghSha && !prepsat) return 'konflikt';
    const rev = stav.rev, zaklad = kopie(bezVerzi(stav));
    const bytes = new TextEncoder().encode(JSON.stringify(proZalohu(stav), null, 1));
    let bin = '';
    for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    const r = await Zaloha.api('/contents/' + Zaloha.soubor, { method: 'PUT', body: JSON.stringify({ message: 'Záloha knihy', content: btoa(bin), ...(sha ? { sha } : {}) }) });
    if (r.status === 409 || r.status === 422) return 'konflikt';
    if (!r.ok) throw Zaloha.chyba(r);
    Nast.data.ghSha = (await r.json()).content.sha;
    Nast.data.ghRev = rev;
    Nast.save();
    if (!bezUloziste) await DB.set('zaklad', zaklad);
    return 'ok';
  },
};
// úplná záloha má i starší verze kapitol, koš a historii profilu; úsporná je bez verzí
const proZalohu = (s, uspora) => (uspora ? bezVerzi(s) : s);

// ---------- AI ----------
const CENY = { 'claude-opus-5-6': [4, 20], 'claude-sonnet-5-6': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], 'claude-fable-5-2': [8, 40] };

async function* sse(res) {
  const rd = res.body.getReader(), dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await rd.read();
    buf += done ? '\n\n' : dec.decode(value, { stream: true });
    buf = buf.replace(/\r\n/g, '\n');
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const data = buf.slice(0, i).split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('');
      buf = buf.slice(i + 2);
      if (data && data !== '[DONE]') yield JSON.parse(data);
    }
    if (done) return;
  }
}
async function volej(url, opt) {
  try { return await fetch(url, opt); } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Nejde se spojit s AI. Zkontroluj připojení k internetu a zkus to znovu.');
  }
}
async function claudeApi({ system, user, images = [] }, model, signal, onText) {
  const srv = Nast.data.provider === 'server';
  const r = await volej(srv ? Nast.data.serverUrl.replace(/\/+$/, '') + '/v1/messages' : 'https://api.anthropic.com/v1/messages', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', ...(srv ? { authorization: `Bearer ${Nast.data.serverHeslo}` } : { 'x-api-key': Nast.data.claudeKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }) },
    body: JSON.stringify({ model, max_tokens: 32000, stream: true, system, messages: [{ role: 'user', content: images.length ? [...images.map(d => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: d } })), { type: 'text', text: user }] : user }] }),
  });
  if (!r.ok) {
    const m = ((await r.json().catch(() => ({}))).error || {}).message || '';
    if (r.status === 401) throw new Error(srv ? 'Server nepřijal heslo, nebo na něm chybí platný klíč.' : 'Claude nepřijal klíč. Zkontroluj ho v Nastavení.');
    if (/credit balance/i.test(m)) throw new Error('Na účtu Claude API došel kredit. Dobij ho v konzoli Anthropic.');
    if (r.status === 429) throw new Error('Moc požadavků za sebou. Počkej minutu a zkus to znovu.');
    if (r.status >= 500) throw new Error('Claude je teď přetížený. Zkus to za chvíli.');
    throw new Error(`Claude vrátil chybu ${r.status}. ${m}`);
  }
  let out = '', stop = '', vstup = 0, vystup = 0;
  for await (const ev of sse(r)) {
    if (ev.type === 'message_start') vstup = ev.message.usage.input_tokens || 0;
    else if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { out += ev.delta.text; onText && onText(out); }
    else if (ev.type === 'message_delta') { stop = ev.delta.stop_reason || stop; vystup = (ev.usage || {}).output_tokens || vystup; }
    else if (ev.type === 'error') throw new Error('Spojení s AI spadlo uprostřed. Zkus to znovu.');
  }
  const c = CENY[model];
  const mesic = new Date().toISOString().slice(0, 7); if (Nast.data.month !== mesic) { Nast.data.month = mesic; Nast.data.spent = 0; }
  if (c) { Nast.data.spent += (vstup * c[0] + vystup * c[1]) / 1e6; Nast.save(); }
  if (!stop) throw new Error('Odpověď se přerušila uprostřed. Zkus to znovu.');
  return { out, konec: stop === 'end_turn' ? '' : stop === 'refusal' ? 'odmitnuto' : 'useknuto' };
}
async function gemini({ system, user, images = [] }, signal, onText) {
  const r = await volej(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(Nast.data.geminiModel)}:streamGenerateContent?alt=sse`, {
    method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': Nast.data.geminiKey },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [...images.map(d => ({ inlineData: { mimeType: 'image/jpeg', data: d } })), { text: user }] }] }),
  });
  if (!r.ok) {
    if (r.status === 429) throw new Error('Limit Gemini je vyčerpaný. Zkus to později.');
    if (r.status === 404) throw new Error('Tenhle model Gemini neexistuje. Změň jeho název v Nastavení.');
    const m = ((await r.json().catch(() => ({}))).error || {}).message || '';
    throw new Error(/key/i.test(m) ? 'Gemini nepřijalo klíč. Zkontroluj ho v Nastavení.' : `Gemini vrátilo chybu ${r.status}. ${m}`);
  }
  let out = '', stop = '';
  for await (const ev of sse(r)) {
    const c = (ev.candidates || [])[0];
    if (ev.promptFeedback && ev.promptFeedback.blockReason) stop = 'SAFETY';
    if (!c) continue;
    for (const p of (c.content || {}).parts || []) if (p.text && !p.thought) out += p.text;
    stop = c.finishReason || stop;
    onText && onText(out);
  }
  if (!stop) throw new Error('Odpověď se přerušila uprostřed. Zkus to znovu.');
  return { out, konec: stop === 'STOP' ? '' : stop === 'MAX_TOKENS' ? 'useknuto' : 'odmitnuto' };
}

async function zmensi(file, max = 2000) { // screenshot na JPEG, ve kterém je text pořád čitelný
  const b = await createImageBitmap(file);
  const m = Math.min(1, max / Math.max(b.width, b.height));
  const c = document.createElement('canvas'); c.width = Math.round(b.width * m); c.height = Math.round(b.height * m);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close();
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}
// přepis je text „Kdo: zpráva“, aby šel ručně opravit
const zpravyOd = (prepis, kdo) => { let ted = ''; const out = []; for (const l of prepis.split('\n')) { const m = l.match(/^([^:]{1,40}):\s(.*)$/); const zna = m && prepisJmena(prepis).includes(m[1].trim()); if (zna) ted = m[1].trim(); if (stejneJmeno(ted, kdo)) out.push(zna ? m[2] : l); } return out.join('\n').trim(); };
const prepisJmena = p => { const n = {}; for (const l of p.split('\n')) { const m = l.match(/^([^:]{1,40}):\s/); if (m && !/https?$/.test(m[1])) n[m[1].trim()] = (n[m[1].trim()] || 0) + 1; } return Object.keys(n); };

function ctiJson(t) {
  const a = t.indexOf('{'), z = t.lastIndexOf('}');
  if (a < 0 || z < a) throw new Error('bez JSON');
  const o = JSON.parse(t.slice(a, z + 1));
  if (!o || typeof o !== 'object') throw new Error('bez JSON');
  return o;
}
const seznam = x => (Array.isArray(x) ? x : []);
const txt = x => (typeof x === 'string' ? x : x == null ? '' : typeof x === 'object' ? '' : String(x));
const TYPY = { postava: 'Nesedí k postavě', realita: 'Tohle se stát nemůže', vysvetleni: 'Čtenář tohle neví', navaznost: 'Nesedí s dějem', remeslo: 'Řemeslo' };
const cistiNalezy = x => seznam(x).filter(f => f && txt(f.problem)).map(f => ({ id: uid(), type: TYPY[f.type] ? f.type : 'remeslo', severity: f.severity === 'vazne' ? 'vazne' : 'mene', nature: ['chyba', 'doporuceni', 'vkus'].includes(f.nature) ? f.nature : '', quote: txt(f.quote), problem: txt(f.problem), fix: txt(f.fix), status: 'open' }))
  .sort((a, b) => (a.severity === 'vazne' ? 0 : 1) - (b.severity === 'vazne' ? 0 : 1));

// ---------- text ----------
const slova = t => (t.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []);
const normostrany = t => (t.length / 1800);
const otisk = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return t.length + '-' + h; };

function najdi(text, uryvek) { // snese jiné uvozovky, pomlčky a mezery
  const q = (uryvek || '').trim();
  if (!q) return null;
  const i = text.indexOf(q);
  if (i >= 0) return [i, i + q.length];
  const re = q.replace(/^[„“”"‚‘'»«]+|[„“”"‚‘'»«]+$/g, '').split('').map(c => /\s/.test(c) ? '\\s' : /[„“”"»«]/.test(c) ? '[„“”"»«]' : /[‚‘’']/.test(c) ? "[‚‘’']" : /[-–—]/.test(c) ? '[-–—]' : c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('').replace(/(\\s)+/g, '\\s+');
  if (!re) return null;
  try { const m = new RegExp(re).exec(text); return m ? [m.index, m.index + m[0].length] : null; } catch { return null; }
}

const KLISE = ['přeskočila jiskra', 'vzduch mezi nimi', 'potemněly touhou', 'zatajila dech', 'svět kolem nich', 'něco se v ní zlomilo', 'tělo ji zradilo', 'chaosem i klidem', 'skutečně živá', 'byl jejím domovem', 'celý vesmír', 'srdce jí vynechalo', 'srdce mu vynechalo', 'zadržuje dech', 'zadržovala dech', 'motýli v břiše', 'motýlky v břiše', 'bledá jako stěna', 'bledý jako stěna', 'čas se zastavil', 'jako blesk z čistého nebe', 'krev jí ztuhla', 'krev mu ztuhla', 'utopila v jeho očích', 'ticho by se dalo krájet', 'spadl jí kámen ze srdce', 'spadl mu kámen ze srdce'];
const FILTRY = ['uvědomila si', 'uvědomil si', 'všimla si', 'všiml si', 'ucítila', 'ucítil', 'pocítila', 'pocítil', 'zdálo se', 'viděla, jak', 'viděl, jak', 'slyšela, jak', 'slyšel, jak', 'najednou', 'náhle'];
const BEZNA = new Set('který která které kterou kterého když protože jenom taky také nebo ještě jejich jeho jsem jsme jste jsou byla bylo byli byly bude budou bych mohla mohl může musela musel něco někdo někde nikdo nějak nějaký nějaká nějaké tohle tenhle tahle potom nakonec přece možná vlastně prostě úplně trochu hodně dneska kolem proti mezi řekla řekl říká tady teďka jestli docela akorát nejspíš zrovna pořádně vůbec takovým'.split(' '));

function mistniKontrola(t) {
  const vety = t.split(/(?<=[.!?…])["“”]?\s+|\n+/).filter(v => slova(v).length);
  const w = slova(t).map(x => x.toLowerCase());
  const delky = vety.map(v => slova(v).length);
  const nejdelsi = vety[delky.indexOf(Math.max(0, ...delky))] || '';
  const posl = {}, opak = {};
  w.forEach((x, i) => {
    if (x.length < 5 || BEZNA.has(x)) return;
    const k = x.length > 6 ? x.slice(0, -2) : x;
    if (posl[k] != null && i - posl[k] <= 30) (opak[k] = opak[k] || { slovo: x, n: 1 }).n++;
    posl[k] = i;
  });
  const primaRec = (t.match(/[„"»][^“”"«\n]{1,800}[“”"«]/g) || []).join(' ');
  const low = t.toLowerCase();
  const pocet = s => low.split(s).length - 1;
  return {
    slov: w.length, vet: vety.length, prumer: vety.length ? w.length / vety.length : 0,
    rec: w.length ? Math.round(slova(primaRec).length / w.length * 100) : 0,
    nejdelsi, nejdelsiSlov: Math.max(0, ...delky),
    opak: Object.values(opak).filter(o => o.n >= 3).sort((a, b) => b.n - a.n).slice(0, 10),
    filtry: FILTRY.map(f => [f, pocet(f)]).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]),
    klise: KLISE.filter(k => low.includes(k)),
  };
}

// ---------- export ----------
function stahni(jmeno, blob) {
  if (UCET) return uStahni(jmeno, blob);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = jmeno;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const jmenoSouboru = s => (s || 'kniha').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'kniha';

function zip(files) { // nekomprimovaný ZIP, na .docx stačí
  const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = u => { let c = ~0; for (const b of u) c = T[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  const hl = (sig, arr) => { const d = new DataView(new ArrayBuffer(4 + arr.reduce((s, [n]) => s + n, 0))); d.setUint32(0, sig, true); let p = 4; for (const [n, v] of arr) { n === 2 ? d.setUint16(p, v, true) : d.setUint32(p, v, true); p += n; } return new Uint8Array(d.buffer); };
  for (const [name, s] of files) {
    const n = enc.encode(name), u = enc.encode(s), c = crc(u);
    const zakl = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, u.length], [4, u.length], [2, n.length], [2, 0]];
    const h = hl(0x04034b50, zakl);
    parts.push(h, n, u);
    cd.push(hl(0x02014b50, [[2, 20], ...zakl, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), n);
    off += h.length + n.length + u.length;
  }
  const cdl = cd.reduce((s, x) => s + x.length, 0);
  return [...parts, ...cd, hl(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, cdl], [4, off], [2, 0]])];
}
function docx(b) {
  const x = s => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const p = (s, st) => `<w:p>${st ? `<w:pPr><w:pStyle w:val="${st}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${x(s)}</w:t></w:r></w:p>`;
  const telo = p(b.title || 'Kniha', 'Title') + b.chapters.filter(c => c.text.trim()).map((c, i) => p(c.title || `${i + 1}. kapitola`, 'Heading1') + c.text.split(/\n+/).filter(l => l.trim()).map(l => l.trim() === '***' ? p('***', 'Predel') : p(l.trim())).join('')).join('');
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const st = (id, name, ppr, rpr) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
  return new Blob(zip([
    ['[Content_Types].xml', `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/_rels/document.xml.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['word/styles.xml', `${H}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:lang w:val="cs-CZ"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:ind w:firstLine="425"/></w:pPr></w:style>${st('Title', 'Title', '<w:spacing w:after="600"/><w:ind w:firstLine="0"/><w:jc w:val="center"/>', '<w:b/><w:sz w:val="44"/>')}${st('Heading1', 'heading 1', '<w:keepNext/><w:pageBreakBefore/><w:spacing w:after="360"/><w:ind w:firstLine="0"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="32"/>')}${st('Predel', 'Predel', '<w:spacing w:before="240" w:after="240"/><w:ind w:firstLine="0"/><w:jc w:val="center"/>', '')}</w:styles>`],
    ['word/document.xml', `${H}<w:document ${W}><w:body>${telo}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`],
  ]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
