// Když autorka smaže kapitolu nebo kus textu, zmizí i to, co z něj AI zapsala jinam: svět knihy, postavy, závěry o nich.
// Maže se jen to, co z té kapitoly vzniklo a co se nikde jinde neobjevuje. Všechno jde do koše. Co založila sama, zůstává.

const slovoKmen = w => { // „Eliška“ najde i Elišku a Elišce, „Marek“ i Markem
  let k = w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const cele = k.length;
  k = k.replace(/[aeiouy]+$/, '') || k; if (k.length >= 4) k = /e[ckln]$/.test(k) ? k.slice(0, -2) : k.slice(0, -1);
  return [k, cele + 3];
};
const slovaTextu = t => slova(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
const jeSlovo = (w, txtSlova) => { const [k, max] = slovoKmen(w); return txtSlova.some(s => s.startsWith(k) && s.length <= max); };
function zminkaPostavy(t, c) {
  const ts = slovaTextu(t);
  return [c.name, ...(c.nick || '').split(/[,;]/), ...(c.byvala || [])].filter(n => n.trim()).some(n => { const w = slova(n), v = w.filter(x => /^\p{Lu}/u.test(x)); return (v.length ? v : w).some(x => jeSlovo(x, ts)); });
}
function zminkaSveta(t, x) { // všechna slova názvu v jednom odstavci
  const w = slova(x.name), d = w.filter(q => q.length > 2), n = d.length ? d : w;
  return !!n.length && t.split(/\n+/).some(o => { const ts = slovaTextu(o); return n.every(q => jeSlovo(q, ts)); });
}
const jinde = (b, ch, f) => b.chapters.find(c => c !== ch && f(c.text)) || null;
function presunNeboVezmi(b, ch, x, f) { // objevuje se i jinde: zůstane a patří té druhé kapitole
  const c = jinde(b, ch, f); if (c) { x.from = c.id; delete x.z; return false; } return true;
}

// ---------- celá kapitola ----------
function coSKapitolou(b, ch) {
  const svet = b.world.filter(w => w.from === ch.id && !jinde(b, ch, t => zminkaSveta(t, w)));
  const postavy = b.characters.filter(c => c.name.trim() && !jinde(b, ch, t => zminkaPostavy(t, c)) && (c.from === ch.id || (!c.from && zminkaPostavy(ch.text, c))));
  return { svet, postavy };
}
async function smazKapitolu() {
  const b = kniha(), c = kap(); if (prace) return hlas('Nejdřív nech AI dokončit práci.');
  const { svet, postavy } = coSKapitolou(b, c), vse = [...postavy.map(x => ['characters', x, x.from === c.id]), ...svet.map(x => ['world', x, true])];
  if (c.text.trim() || c.brief.trim() || vse.length) {
    const v = await okno({ nadpis: `Smazat „${nazev(b, c)}“?`, telo: `<p>Přesune se do koše i se staršími verzemi.</p>${vse.length ? `<h3>Spolu s ní zmizí</h3>${vse.map(([k, x, a], i) => `<label class="zas"><input type="checkbox" id="sk${i}"${a ? ' checked' : ''}><span>${e(x.name)} <span class="s">${k === 'world' ? 'Svět knihy' : a ? 'Postavy' : 'Postavy, možná jsi ji založila sama'}</span></span></label>`).join('')}<p class="s">Co se objevuje i v jiných kapitolách, zůstane.</p>` : ''}`, akce: [['ano', 'Smazat', 'zle'], ['', 'Nechat být', 't']] });
    if (v !== 'ano') return;
  }
  const pryc = vse.filter((_, i) => { const x = document.getElementById('sk' + i); return x && x.checked; });
  const s = { world: [], characters: [], suggested: b.suggested.filter(x => x.from === c.id && !jinde(b, c, t => zminkaPostavy(t, x))), psych: [], facts: b.facts.filter(f => f.od === c.id && !f.rucne) };
  for (const [k, x] of pryc) s[k].push(x);
  s.psych = b.psych.filter(p => p.ch === c.id || s.characters.some(x => x.id === p.kdo));
  doKose('kapitola', c, { kde: b.chapters.indexOf(c), nitky: b.threads.filter(t => t.opened === c.id), s: kopie(s) });
  for (const k in s) { const id = new Set(s[k].map(x => x.id)); b[k] = b[k].filter(x => !id.has(x.id)); }
  for (const w of b.world) if (w.from === c.id) presunNeboVezmi(b, c, w, t => zminkaSveta(t, w));
  for (const x of [...b.characters, ...b.suggested]) if (x.from === c.id) presunNeboVezmi(b, c, x, t => zminkaPostavy(t, x));
  b.chapters = b.chapters.filter(x => x !== c); if (!b.chapters.length) b.chapters.push(novaKapitola('1. kapitola'));
  b.threads = b.threads.filter(t => t.opened !== c.id); b.threads.forEach(t => { if (t.closed === c.id) t.closed = ''; });
  minule.delete(c.id); chId = null; zmena(); kresli();
}
function vratSKapitolou(b, x) { for (const k in x.s || {}) b[k].push(...x.s[k].filter(q => !b[k].some(y => y.id === q.id))); minule.set(x.data.id, x.data.text); }

// ---------- kus textu ----------
const minule = new Map(); let uklidCas = 0; // text kapitol, jak byl při posledním úklidu
function zapamatujTexty(znovu) { if (znovu) minule.clear(); for (const b of S.books) for (const c of b.chapters) if (!minule.has(c.id)) minule.set(c.id, c.text); }
function uklidPozdeji() { zapamatujTexty(); clearTimeout(uklidCas); uklidCas = setTimeout(uklidTextu, 4000); }
function uklidTextu(hned) {
  clearTimeout(uklidCas); if (neaktivni) return;
  if (prace || (DLG.open && hned !== true)) { if (hned !== true) uklidCas = setTimeout(uklidTextu, 4000); return; }
  const pryc = [], zpet = []; let zmeneno = false;
  for (const b of S.books) for (const ch of b.chapters) {
    const pred = minule.get(ch.id), ted = ch.text; minule.set(ch.id, ted); if (pred == null || pred === ted) continue;
    for (const x of S.kos.filter(q => q.auto && q.kniha === b.id)) { // text se vrátil: vyjmout a vložit, zpět, starší verze
      const f = x.typ === 'svet' ? zminkaSveta : zminkaPostavy, kde = KDE_KOSE[x.typ];
      if (f(ted, x.data) && !f(pred, x.data)) { if (!b[kde].some(q => stejneJmeno(q.name, x.data.name))) { b[kde].push({ ...x.data, from: ch.id }); b.psych.push(...(x.psych || [])); zpet.push(x.data.name); } S.kos = S.kos.filter(q => q !== x); }
    }
    const ziveSceny = new Set(sceny(ch) && ch.scenes.map(s => s.id));
    const zmizel = (x, f) => !f(ted) && (f(pred) || !ted.trim() || (x.z && x.z.s && !ziveSceny.has(x.z.s)));
    const vezmi = (kde, typ, zm) => {
      for (const x of b[kde].filter(q => q.from === ch.id && zmizel(q, t => zm(t, q)))) {
        zmeneno = true; if (!presunNeboVezmi(b, ch, x, t => zm(t, x))) continue;
        const psych = typ === 'postava' ? b.psych.filter(p => p.kdo === x.id) : [];
        b.psych = b.psych.filter(p => !psych.includes(p)); b[kde] = b[kde].filter(q => q !== x);
        const id = uid(); S.kos.unshift({ id, typ, at: Date.now(), kniha: b.id, nazev: x.name, data: kopie(x), auto: true, psych }); pryc.push([x.name, id]);
      }
    };
    vezmi('world', 'svet', zminkaSveta); vezmi('characters', 'postava', zminkaPostavy);
    const n = b.suggested.length + b.psych.length;
    b.suggested = b.suggested.filter(x => !((!x.from || x.from === ch.id) && zminkaPostavy(pred, x) && !zminkaPostavy(ted, x) && !jinde(b, ch, t => zminkaPostavy(t, x))));
    b.psych = b.psych.filter(p => !(p.ch === ch.id && p.stav === 'ceka' && najdi(pred, p.quote) && !najdi(ted, p.quote)));
    if (b.suggested.length + b.psych.length !== n) zmeneno = true;
  }
  if (!pryc.length && !zpet.length && !zmeneno) return;
  zmena(); if (T !== 'psani' && !DLG.open) kresli(); // při psaní se nesmí ztratit kurzor
  if (pryc.length) hlas(`S textem zmizelo i: ${pryc.map(x => x[0]).join(', ')}.`, 10000, ['Vrátit', () => { for (const [, id] of pryc) if (S.kos.some(k => k.id === id)) zKose(id); }]);
  else if (zpet.length) hlas(`S textem se vrátilo i: ${zpet.join(', ')}.`, 6000);
}
