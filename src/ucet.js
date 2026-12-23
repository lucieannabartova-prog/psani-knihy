// Když appka běží uvnitř Claude: AI přes účet autorky, bez klíče, a kniha uložená v jejím účtu.
// Na GitHub Pages tohle nic nedělá, UCET je false.

const UCET = typeof (window.claude || {}).use === 'function';
const MISTO = UCET ? { na: 've tvém účtu', z: 'z účtu', kdo: 'Účet' } : { na: 'na GitHubu', z: 'z GitHubu', kdo: 'GitHub' };
let uDb = null, uKdo = '', uAi = null, uSoubory = null;

const doLimitu = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('Účet Claude teď neodpovídá. Zkontroluj připojení.')), ms))]);
const uPripoj = !UCET ? Promise.resolve() : (async () => {
  const c = window.claude, uz = n => c.use(n).catch(() => null);
  uz('sample').then(x => { uAi = x; }); uz('downloads').then(x => { uSoubory = x; });
  const [db, user] = await Promise.all([uz('db'), uz('user')]);
  const id = user && await user.id().catch(() => null);
  if (db && id) { uKdo = id; uDb = db; }
})();

const uB64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const uZ64 = t => Uint8Array.from(atob(t), z => z.charCodeAt(0));
const uProud = async (b, p) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(p)).arrayBuffer());
const uSbal = async t => { const b = new TextEncoder().encode(t); return 'CompressionStream' in window ? [uB64(await uProud(b, new CompressionStream('gzip'))), true] : [uB64(b), false]; };
const uRozbal = async (t, gz) => new TextDecoder().decode(gz ? await uProud(uZ64(t), new DecompressionStream('gzip')) : uZ64(t));

if (UCET) Object.assign(Zaloha, {
  // Každé uložení jsou nové díly a teprve pak ukazatel na ně. Přerušené uložení tak nic nepoškodí. Předchozí znění zůstává.
  zapnuta: () => !!uDb,
  dok: id => uDb.collection('data/users/' + uKdo).doc(id),
  async cti(id) {
    const s = await doLimitu(Zaloha.dok(id).get(), 30000);
    if (s.metadata && s.metadata.fromCache) throw new Error('Účet Claude teď neodpovídá. Zkontroluj připojení.');
    return s.exists ? s.data() : null;
  },
  vzdalene: async () => ((await Zaloha.cti('hlavni')) || {}).gen || '',
  async stahni() {
    const h = await Zaloha.cti('hlavni'); if (!h) return null;
    let t = '';
    for (let i = 0; i < h.dilu; i++) { const d = await Zaloha.cti(`dil-${h.gen}-${i}`); if (!d) throw new Error('Uložená kniha není celá. Zkus to za chvíli znovu.'); t += d.t; }
    return { sha: h.gen, stav: doplnStav(JSON.parse(await uRozbal(t, h.gz))) };
  },
  async uklid(g) { if (g) for (let i = 0; i < g.dilu; i++) await Zaloha.dok(`dil-${g.gen}-${i}`).delete().catch(() => {}); },
  async nahraj(stav, prepsat) {
    const z = await Zaloha.dok('zamek').acquire({ holder: OKNO, ttlMs: 60000 });
    if (!z.acquired) throw new Error('Zrovna ukládá jiné tvoje zařízení. Za chvíli to zkusím znovu.');
    const h = await Zaloha.cti('hlavni');
    if (h && h.gen !== Nast.data.ghSha && !prepsat) return 'konflikt';
    const rev = stav.rev, zaklad = kopie(bezVerzi(stav)), [t, gz] = await uSbal(JSON.stringify(stav)), gen = Date.now().toString(36) + uid(), KUS = 200000;
    const nove = { gen, gz, dilu: Math.ceil(t.length / KUS) };
    try {
      for (let i = 0; i < nove.dilu; i++) await Zaloha.dok(`dil-${gen}-${i}`).set({ t: t.slice(i * KUS, (i + 1) * KUS) });
      await Zaloha.dok('hlavni').set({ ...nove, at: Date.now(), pred: h ? { gen: h.gen, dilu: h.dilu } : null });
    } catch (x) {
      if (x && x.code === 'quota_exceeded') throw new Error('Místo v účtu je plné. Smaž staré verze a stáhni si zálohu.');
      if (x && x.code) throw new Error('Uložit do účtu se teď nepovedlo. Zkusím to znovu.');
      throw x;
    }
    if (h) Zaloha.uklid(h.pred);
    Nast.data.ghSha = gen; Nast.data.ghRev = rev; Nast.save();
    if (!bezUloziste) await DB.set('zaklad', zaklad);
    return 'ok';
  },
});

const uChyby = {
  not_granted: 'Appka nemá svolení ptát se Claude. Zavři ji, znovu otevři a při dotazu to povol.',
  sampling_disabled: 'Claude se v tomhle účtu z appky použít nedá. V Nastavení přepni na schránku.',
  session_expired: 'Přihlášení ke Claude vypršelo. Přihlas se znovu.',
  prompt_too_large: 'Tohle je na jedno poslání moc dlouhé. U celé knihy posuď zvlášť kapitoly, nebo v Nastavení přepni na schránku.',
  images_unavailable: 'Obrázky tady poslat nejde. V Nastavení přepni na schránku.',
  image_rejected: 'Některý obrázek se nepodařilo přečíst. Zkus ho uložit jako JPG nebo PNG.',
  empty_completion: 'Claude nic nenapsal. Zkus zadání zkrátit nebo upravit.',
};
async function claudeUcet({ system, user, images = [] }, psat, signal, onText) {
  if (!uAi) uAi = await window.claude.use('sample').catch(() => null);
  if (!uAi) throw new Error('Claude tu teď není dostupný. Otevři appku přímo v Claude, přihlášená ke svému účtu.');
  const vstup = `${system}\n\n=====\n\n${user}`;
  if (new Blob([vstup]).size > 262144) throw new Error(uChyby.prompt_too_large);
  const o = { signal, cache: false, modelTier: psat ? 'complex' : 'default' };
  if (onText) o.onText = x => onText(x.text);
  if (images.length) {
    const l = ((await uAi.limits().catch(() => null)) || {}).images;
    if (!l) throw new Error(uChyby.images_unavailable);
    if (images.length > l.maxCount) throw new Error(`Najednou jde poslat nejvýš ${l.maxCount} obrázků. Zbytek nahraj zvlášť.`);
    o.images = images.map(d => new Blob([uZ64(d)], { type: 'image/jpeg' }));
  }
  try { const r = await uAi(vstup, o); return { out: r.text, konec: r.truncated ? 'useknuto' : '' }; } catch (x) {
    if (x && x.code === 'cancelled') throw new DOMException('', 'AbortError');
    if (x && x.code === 'refused') return { out: '', konec: 'odmitnuto' };
    if (x && x.code === 'rate_limited') throw new Error(x.reason === 'usage_limit' ? 'Vyčerpala jsi limit svého Claude. Pokračuj, až se obnoví.' : 'Moc požadavků za sebou. Počkej minutu a zkus to znovu.');
    throw new Error((x && uChyby[x.code]) || 'Spojení s Claude spadlo. Zkus to znovu.');
  }
}
async function uStahni(filename, data) {
  if (!uSoubory) return hlas('Stahování tu teď nejde. Otevři appku v prohlížeči na claude.ai.', 8000);
  try { await uSoubory.save({ filename, data }); } catch (x) {
    if (x && x.code !== 'declined') hlas(x && x.code === 'host_unavailable' ? 'Tahle aplikace Claude neumí ukládat soubory. Otevři to v prohlížeči.' : 'Soubor se nepodařilo stáhnout. Zkus to znovu.', 8000);
  }
}
