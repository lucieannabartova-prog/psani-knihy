// Ochrana rukopisu: ukládání, verze, snímky, koš, spojení dvou zařízení, stav uložení, přístupové údaje.

const OKNO = uid() + uid();
let ulozeno = true, uklada = 0, bezi = null, bezUloziste = false, neaktivni = false, chybaUlozeni = false, zalohaStav = '', zalohaCas = 0, zalohuje = false;
const spinave = new Set(); // kapitoly, kterým se změnila historie verzí

// ---------- úložiště ----------
function vsechnyKapitoly(s) { // i ty v koši
  const k = (s.books || []).flatMap(b => b.chapters);
  for (const x of s.kos || []) { if (x.typ === 'kapitola') k.push(x.data); if (x.typ === 'kniha') k.push(...x.data.chapters); }
  return k;
}
const bezV = c => { const { versions, ...z } = c; return z; };
const bezVerzi = s => ({ ...s, books: s.books.map(b => ({ ...b, chapters: b.chapters.map(bezV) })), kos: (s.kos || []).map(x => x.typ === 'kapitola' ? { ...x, data: bezV(x.data) } : x.typ === 'kniha' ? { ...x, data: { ...x.data, chapters: x.data.chapters.map(bezV) } } : x) });
const kopie = x => JSON.parse(JSON.stringify(x));

const Uloziste = {
  // stav i historie verzí v jedné transakci: buď se uloží všechno, nebo nic
  uloz(stav, idVerzi) {
    return new Promise((ok, ko) => {
      const t = DB.db.transaction('kv', 'readwrite'), o = t.objectStore('kv'); let vysl = 'ok';
      const v = o.get('vlastnik');
      v.onsuccess = () => {
        if (v.result && v.result !== OKNO) { // píše se v jiném okně: nic nepřepsat, naše úpravy odložit
          vysl = 'cizi'; o.put({ at: Date.now(), proc: 'neuložené úpravy z druhého okna', stav: kopie(stav) }, 'snimek:' + Date.now()); return;
        }
        o.put(bezVerzi(stav), 'stav');
        const m = new Map(vsechnyKapitoly(stav).map(c => [c.id, c.versions || []]));
        for (const id of idVerzi) if (m.has(id)) o.put(m.get(id), 'verze:' + id);
      };
      t.oncomplete = () => ok(vysl); t.onerror = t.onabort = () => ko(t.error || new Error('úložiště'));
    });
  },
  vse(prefix) {
    return new Promise((ok, ko) => {
      const out = [], r = DB.db.transaction('kv').objectStore('kv').openCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'));
      r.onsuccess = () => { const c = r.result; if (!c) return ok(out); out.push([c.key, c.value]); c.continue(); };
      r.onerror = () => ko(r.error);
    });
  },
  smaz: k => new Promise((ok, ko) => { const t = DB.db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => ok(); t.onerror = () => ko(t.error); }),
  async nacti() { // stav + verze + případný deník z náhlého zavření
    let s = await DB.get('stav'); const stary = s && !(s.v >= 2);
    if (stary) await DB.set('snimek:' + Date.now(), { at: Date.now(), proc: 'před aktualizací aplikace', stav: s, drzet: true });
    let j = null;
    try { j = JSON.parse(localStorage.getItem('psani-knihy-denik') || 'null'); } catch { /* poškozený deník se nepoužije */ }
    if (j && j.stav && j.rev > ((s && s.rev) || 0)) s = j.stav;
    else if (j && j.kap && s && j.rev > s.rev) { const c = vsechnyKapitoly(s).find(x => x.id === j.kap.id); if (c) { Object.assign(c, j.kap); s.rev = j.rev; } }
    if (!s) return null;
    s = doplnStav(s);
    const v = new Map((await Uloziste.vse('verze:')).map(([k, x]) => [k.slice(6), x]));
    for (const c of vsechnyKapitoly(s)) if (v.has(c.id)) c.versions = v.get(c.id); else if ((c.versions || []).length) spinave.add(c.id);
    s.v = 2;
    return s;
  },
};
function denik() { // synchronní pojistka: při zavření už databáze nemusí stihnout zapsat
  if (ulozeno || bezUloziste || neaktivni) return;
  const kl = 'psani-knihy-denik';
  try { localStorage.setItem(kl, JSON.stringify({ rev: S.rev, stav: bezVerzi(S) })); } catch {
    try { const c = kap(); localStorage.setItem(kl, JSON.stringify({ rev: S.rev, kap: { id: c.id, text: c.text, brief: c.brief, title: c.title } })); } catch { /* plné úložiště */ }
  }
}

let zmenaOd = 0; // od kdy čeká něco na zálohu
function zmena() {
  S.rev++; ulozeno = false; uklidPozdeji(); clearTimeout(uklada); uklada = setTimeout(uloz, 500);
  const b = kniha(), d = new Date().toISOString().slice(0, 10);
  clearTimeout(logCas); logCas = setTimeout(() => { b.log[d] = b.chapters.reduce((s, c) => s + slova(c.text).length, 0); }, 400);
  if (Zaloha.zapnuta() && zalohaStav !== 'konflikt') { clearTimeout(zalohaCas); if (!zmenaOd) zmenaOd = Date.now(); zalohaCas = setTimeout(() => zalohuj(), UCET ? (Date.now() - zmenaOd > 60000 ? 500 : 8000) : 60000); }
  kresliUlozeni();
}
async function uloz() {
  clearTimeout(uklada);
  if (bezi) { await bezi; return uloz(); }
  if (ulozeno || bezUloziste || neaktivni) return;
  const rev = S.rev, ids = [...spinave];
  bezi = Uloziste.uloz(S, ids).then(v => {
    if (v === 'cizi') { ztratOkno(); return; }
    chybaUlozeni = false; ids.forEach(i => spinave.delete(i));
    if (rev === S.rev) { ulozeno = true; try { localStorage.removeItem('psani-knihy-denik'); } catch { /* nevadí */ } } else { clearTimeout(uklada); uklada = setTimeout(uloz, 300); }
  }).catch(() => {
    if (!chybaUlozeni) hlas('Ukládání selhalo. Stáhni si hned zálohu v Nastavení, ať o text nepřijdeš.', 15000);
    chybaUlozeni = true; denik(); clearTimeout(uklada); uklada = setTimeout(uloz, 5000);
  }).finally(() => { bezi = null; kresliUlozeni(); });
  await bezi;
}

// ---------- trvalý stav ukládání ----------
let zalohaV = 0;
function stavUlozeni() {
  if (bezUloziste && !(UCET && Zaloha.zapnuta())) return ['zle', 'Náhled, nic se neukládá'];
  if (neaktivni) return ['zle', 'Píše se v jiném okně'];
  if (chybaUlozeni) return ['zle', 'Chyba ukládání'];
  if (!ulozeno && !bezUloziste) return ['', 'Ukládám'];
  if (zalohaStav === 'konflikt') return ['zle', `Uloženo v zařízení, ${MISTO.na} je jiná verze`];
  if (Zaloha.zapnuta()) {
    if (UCET) return S.rev === Nast.data.ghRev ? ['ok', 'Uloženo ve tvém účtu'] : zalohuje ? ['', 'Ukládám do účtu'] : zalohaStav && zalohaStav !== 'ok' ? ['zle', 'Uloženo v zařízení, do účtu zatím ne'] : ['', 'Uloženo v zařízení, za chvíli i v účtu'];
    if (zalohuje) return ['', 'Uloženo v zařízení, zálohuju'];
    if (S.rev === Nast.data.ghRev) return ['ok', `Zálohováno${zalohaV ? ' ' + new Date(zalohaV).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' }) : ''}`];
    if (!navigator.onLine) return ['', 'Uloženo v zařízení, čeká na internet'];
    return zalohaStav && zalohaStav !== 'ok' ? ['zle', 'Uloženo v zařízení, záloha selhala'] : ['', 'Uloženo v zařízení, čeká na zálohu'];
  }
  if (Nast.data.ghRepo && !Nast.data.ghToken) return ['zle', 'Uloženo v zařízení, záloze chybí token'];
  return ['', 'Uloženo v zařízení'];
}
function kresliUlozeni() { const x = document.getElementById('ulozeni'); if (!x) return; const [c, t] = stavUlozeni(); if (x.textContent !== t) x.textContent = t; x.className = 'ulozeni ' + c; }
addEventListener('online', () => { kresliUlozeni(); if (Zaloha.zapnuta() && S.rev !== Nast.data.ghRev && zalohaStav !== 'konflikt') zalohuj(); });
addEventListener('offline', kresliUlozeni);

// ---------- dvě okna ----------
const kanal = 'BroadcastChannel' in window ? new BroadcastChannel('psani-knihy') : null;
let slysim = null;
if (kanal) kanal.onmessage = async ev => {
  const m = ev.data; if (!m || m.od === OKNO) return;
  if (m.typ === 'jeTuNekdo' && !neaktivni && !bezUloziste && vlastnim) kanal.postMessage({ typ: 'jsemTu', od: OKNO });
  if (m.typ === 'jsemTu' && slysim) slysim();
  if (m.typ === 'prebiram' && !neaktivni && vlastnim) { await uloz(); kanal.postMessage({ typ: 'predano', od: OKNO }); ztratOkno(); }
  if (m.typ === 'predano' && slysim) slysim();
};
let vlastnim = false;
const cekej = ms => new Promise(ok => { const t = setTimeout(() => { slysim = null; ok(false); }, ms); slysim = () => { clearTimeout(t); slysim = null; ok(true); }; });
async function zaberOkno() { // vrací false, když píše jiné okno a uživatelka ho nechce převzít
  if (kanal) {
    kanal.postMessage({ typ: 'jeTuNekdo', od: OKNO });
    if (await cekej(400)) {
      neaktivni = true;
      await okno({ nadpis: 'Kniha je otevřená v jiném okně', telo: '<p>Kdybys psala v obou, jedno by přepsalo druhé. Psát se dá vždycky jen v jednom. Druhé okno uloží, co má rozepsané, a počká.</p>', akce: [['tady', 'Psát tady', 'hl']], bezEsc: true });
      kanal.postMessage({ typ: 'prebiram', od: OKNO });
      await cekej(1500);
    }
  }
  await DB.set('vlastnik', OKNO); vlastnim = true; neaktivni = false;
  return true;
}
async function ztratOkno() {
  if (neaktivni) return;
  neaktivni = true; vlastnim = false; kresliUlozeni(); if (prace) prace.ctl.abort();
  if (DLG.open) { DLG.close(); await new Promise(r => setTimeout(r, 50)); } // ať doběhne zavření předchozího okna
  await okno({ nadpis: 'Píšeš teď v jiném okně', telo: '<p>Tohle okno čeká, aby se verze nepřepsaly. Co v něm bylo rozepsané, je uložené.</p>', akce: [['tady', 'Pokračovat tady', 'hl']], bezEsc: true });
  await zaberOkno(); const s = await Uloziste.nacti(); if (s) S = s; zapamatujTexty(true); ulozeno = true; kresli(); kresliUlozeni();
}

// ---------- verze kapitol ----------
function verze(ch, duvod, auto) {
  if (!ch.text.trim() || (ch.versions[0] && ch.versions[0].text === ch.text)) return;
  ch.versions.unshift({ text: ch.text, at: Date.now(), why: duvod, ...(auto ? { auto: true } : {}) });
  const max = +Nast.data.maxVerzi;
  while (max && ch.versions.length > max) { let i = ch.versions.length - 1; while (i > 0 && !ch.versions[i].auto) i--; ch.versions.splice(i > 0 ? i : ch.versions.length - 1, 1); } // nejdřív mizí automatické
  spinave.add(ch.id);
}
function prubeznaVerze(ch, novy) { // volá se před zápisem ručně psaného textu
  const min = +Nast.data.verzePo || 10, posl = ch.versions[0], ubylo = ch.text.length - novy.length;
  if (ubylo > 400) verze(ch, `před smazáním ${cislo(ubylo)} znaků`); else if (!posl || Date.now() - posl.at > min * 60000) verze(ch, 'průběžně při psaní', true);
}

// ---------- snímky celého stavu ----------
async function snimek(proc, drzet = true, stav = S) {
  if (bezUloziste) return;
  const at = Date.now();
  await DB.set('snimek:' + at, { at, proc, stav: kopie(drzet ? stav : bezVerzi(stav)), drzet });
  const vse = (await Uloziste.vse('snimek:')).sort((a, b) => b[1].at - a[1].at);
  for (const [d, n] of [[true, 10], [false, 7]]) for (const [k] of vse.filter(x => !!x[1].drzet === d).slice(n)) await Uloziste.smaz(k);
}
async function denniSnimek() {
  const vse = await Uloziste.vse('snimek:'), dnes = new Date().toDateString();
  if (S.books.some(b => b.chapters.some(c => c.text.trim() || c.brief.trim())) && !vse.some(x => new Date(x[1].at).toDateString() === dnes)) await snimek('denní snímek', false);
}
async function nahradStav(novy, proc) { // jediná cesta, kterou se vymění celý stav
  await snimek(proc);
  const n = doplnStav(kopie(novy)); n.v = 2; n.rev = Math.max(n.rev || 0, S.rev) + 1;
  const mam = new Map(vsechnyKapitoly(S).map(c => [c.id, c.versions || []]));
  for (const c of vsechnyKapitoly(n)) { if (!(c.versions || []).length && mam.has(c.id)) c.versions = mam.get(c.id); spinave.add(c.id); }
  S = n; zapamatujTexty(true); chId = null; postavaId = null; talkId = null; ulozeno = false; await uloz(); kresli();
}

// ---------- koš ----------
const TYP_KOSE = { kapitola: 'Kapitola', postava: 'Postava', napad: 'Nápad', kniha: 'Kniha', konverzace: 'Konverzace', svet: 'Svět knihy', linka: 'Dějová linka', kdyby: 'Co kdyby', pozn: 'Poznámka k textu', ukazka: 'Ukázka hlasu', navrh: 'Návrh od AI', vztah: 'Vztah' };
const KDE_KOSE = { postava: 'characters', napad: 'notes', konverzace: 'talks', svet: 'world', linka: 'lines', kdyby: 'whatifs' };
function doKose(typ, data, dalsi = {}) {
  const b = kniha();
  S.kos.unshift({ id: uid(), typ, at: Date.now(), kniha: b.id, nazev: String(data.title || data.name || data.q || data.text || data.quote || 'bez názvu').slice(0, 80), data: kopie(data), ...dalsi });
  hlas(`V koši: ${TYP_KOSE[typ].toLowerCase()}.`, 9000, ['Vrátit', () => zKose(S.kos[0].id)]);
}
function zKose(id) {
  const x = S.kos.find(k => k.id === id); if (!x) return;
  if (x.typ === 'kniha') S.books.push(x.data);
  else if (x.typ === 'ukazka') S.voice.samples.push(x.data);
  else {
    const b = S.books.find(k => k.id === x.kniha) || kniha(), c = b.chapters.find(k => k.id === x.kapitola);
    if (x.typ === 'kapitola') { b.chapters.splice(Math.min(x.kde ?? 1e9, b.chapters.length), 0, x.data); b.threads.push(...(x.nitky || []).filter(t => !b.threads.some(q => q.id === t.id))); spinave.add(x.data.id); vratSKapitolou(b, x); }
    else if (x.typ === 'linka') { b.lines.push(x.data); for (const k of b.chapters) if ((x.kapitoly || []).includes(k.id)) k.lines.push(x.data.id); }
    else if (KDE_KOSE[x.typ]) { if (x.auto) { delete x.data.from; b.psych.push(...(x.psych || [])); } b[KDE_KOSE[x.typ]].push(x.data); } // co si vrátí sama, to už úklid nechá být
    else if (!c) return hlas('Nejdřív vrať kapitolu, ke které to patří.');
    else if (x.typ === 'pozn') c.notes.push(x.data); else if (x.typ === 'vztah') c.rels.push(x.data);
    else if (x.typ === 'navrh') { if (c.navrh) return hlas('V té kapitole už jeden návrh čeká. Nejdřív ho vyřeš.'); c.navrh = x.data; }
  }
  S.kos = S.kos.filter(k => k !== x); zmena(); kresli(); hlas('Je to zpátky.');
}

// ---------- spojení dvou zařízení ----------
const stejne = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const jeObj = x => x && typeof x === 'object' && !Array.isArray(x);
const TICHO = new Set(['rev', 'current', 'v', 'checked', 'draft', 'talkDraft', 'studioDraft', 'whatDraft', 'noteDraft', 'moment', 'navrh', 'ai', 'timeline', 'explained', 'states', 'scenes', 'curve', 'findings', 'scenyStranou', 'rucne', 'navrhOsnovy', 'curveR', 'smazane', 'dopadCeka', 'inner', 'branches', 'review', 'board']);
const POPISKY = { text: 'text kapitoly', brief: 'zadání', title: 'název', summary: 'shrnutí', rules: 'jazyk a styl', philosophy: 'filozofie', drama: 'dramaturgie', banned: 'čemu se vyhýbat', profile: 'rozbor hlasu', name: 'jméno', styl: 'odchylky knihy', premise: 'o čem to je' };
function spojText(z, a, b) { // dvě úpravy na různých místech textu
  const Z = z.split('\n'), zmen = x => { const X = x.split('\n'); let p = 0, k = 0; while (p < Z.length && p < X.length && Z[p] === X[p]) p++; while (k < Z.length - p && k < X.length - p && Z[Z.length - 1 - k] === X[X.length - 1 - k]) k++; return { od: p, do: Z.length - k, s: X.slice(p, X.length - k) }; };
  let A = zmen(a), B = zmen(b); if (A.od > B.od) [A, B] = [B, A];
  if (A.do > B.od || (A.od === B.od && A.do === B.do)) return null;
  return [...Z.slice(0, A.od), ...A.s, ...Z.slice(A.do, B.od), ...B.s, ...Z.slice(B.do)].join('\n');
}
function spoj(z, a, b, kde, konf, set, klic) { // z = poslední společný stav, a = tady, b = GitHub
  if (stejne(a, b) || stejne(b, z)) return a;
  if (stejne(a, z)) return b;
  if (klic === 'versions') { const m = new Map(); for (const v of [...(a || []), ...(b || [])]) m.set(v.at + ':' + v.text.length, v); return [...m.values()].sort((x, y) => y.at - x.at); }
  if (klic === 'log') { const o = { ...b }; for (const k in a) o[k] = Math.max(a[k], o[k] || 0); return o; }
  if (['reakce', 'historie'].includes(klic)) { const m = new Map([...a, ...b].map(x => [JSON.stringify(x), x])); return [...m.values()]; }
  if (klic === 'rels') { const m = new Map([...b, ...a].map(r => [`${r.fromId || r.from}>${r.toId || r.to}`, r])); return [...m.values()]; }
  if (klic === 'notes' && !([...a, ...b][0] || {}).id) { const m = new Map([...a, ...b].map(x => [JSON.stringify(x), x])); return [...m.values()]; }
  if (Array.isArray(a) && Array.isArray(b) && [...a, ...b].every(x => x && x.id)) {
    const Zm = new Map((z || []).map(x => [x.id, x])), Am = new Map(a.map(x => [x.id, x])), Bm = new Map(b.map(x => [x.id, x]));
    const ida = a.map(x => x.id), idb = b.map(x => x.id), spolecne = l => l.filter(i => Zm.has(i) && Am.has(i) && Bm.has(i));
    const [hl, ve] = stejne(spolecne(ida), spolecne((z || []).map(x => x.id))) ? [idb, ida] : [ida, idb], por = [...hl];
    ve.forEach((i, n) => { if (!por.includes(i)) { const q = n ? por.indexOf(ve[n - 1]) : -1; por.splice(q + 1, 0, i); } });
    const out = [];
    for (const i of por) {
      const A = Am.get(i), B = Bm.get(i), Z = Zm.get(i);
      if (A && B) { const n = out.length; out.push(null); out[n] = spoj(Z, A, B, [...kde, A.title || A.name || ''], konf, v => { out[n] = v; }, ''); }
      else if (!Z) out.push(A || B); else if (!stejne(A || B, Z)) out.push(A || B); // smazané jinde, ale tady změněné zůstane
    }
    return out;
  }
  if (jeObj(a) && jeObj(b)) { const o = {}; for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) o[k] = spoj(jeObj(z) ? z[k] : undefined, a[k], b[k], kde, konf, v => { o[k] = v; }, k); return o; }
  if (typeof a === 'string' && typeof b === 'string') { if (!b.trim()) return a; if (!a.trim()) return b; if (typeof z === 'string') { const t = spojText(z, a, b); if (t != null) return t; } }
  if (!TICHO.has(klic)) konf.push({ kde: [...kde.filter(Boolean), POPISKY[klic] || (POLE_POSTAVY.find(p => p[0] === klic) || [])[1] || klic].join(', '), klic, a, b, set });
  return a;
}
async function resKonflikt() {
  if (DLG.open || prace) return;
  let r; try { r = await Zaloha.stahni(); } catch (x) { zalohaStav = x.message; kresliUlozeni(); return hlas(x.message, 9000); }
  if (!r) return;
  const zaklad = await DB.get('zaklad').catch(() => null), konf = [];
  const nove = spoj(zaklad || undefined, kopie(S), r.stav, [], konf, null, '');
  const uk = x => typeof x === 'string' ? x : JSON.stringify(x, null, 1);
  const v = await okno({ nadpis: 'Psala jsi na dvou zařízeních', telo: `<p>${konf.length ? `Nezávislé úpravy se spojí samy. ${konf.length === 1 ? 'Na jednom místě se verze liší' : `Na ${konf.length} místech se verze liší`} a musíš vybrat.` : 'Úpravy se nikde nekříží, takže se dají spojit bez ztráty.'} Oba stavy se předtím uloží do snímků v Nastavení.</p>${konf.map((k, i) => `<div class="zmena"><h3>${e(k.kde)}</h3><details><summary>Rozdíl</summary><div class="rozdil in">${rozdil(uk(k.b), uk(k.a))}</div><p class="s"><del>Přeškrtnuté</del> je ${MISTO.na}, <ins>podtržené</ins> tady.</p></details><label class="zas"><input type="radio" name="kf${i}" value="a" checked><span>Nechat z tohohle zařízení</span></label><label class="zas"><input type="radio" name="kf${i}" value="b" id="kb${i}"><span>Vzít ${MISTO.z}</span></label></div>`).join('')}`, akce: [['spojit', 'Spojit', 'hl'], ['vzdalena', `Vzít jen verzi ${MISTO.z}`], ['mistni', 'Nechat jen tuhle'], ['', 'Rozhodnout později', 't']] });
  if (!v) return kresliUlozeni();
  await snimek(`${MISTO.kdo} před spojením`, true, r.stav);
  if (v === 'spojit') konf.forEach((k, i) => { const b = document.getElementById('kb' + i).checked; if (b) k.set(k.b); });
  const cil = v === 'spojit' ? nove : v === 'vzdalena' ? r.stav : S;
  await nahradStav(cil, 'toto zařízení před spojením');
  Nast.data.ghSha = r.sha; Nast.data.ghRev = 0; Nast.save(); zalohaStav = 'ok';
  if (!bezUloziste) await DB.set('zaklad', bezVerzi(r.stav)); // společný základ je to, co je teď na GitHubu
  await zalohuj(false, true);
}
async function zalohuj(prepsat, rucne) {
  clearTimeout(zalohaCas);
  if (!Zaloha.zapnuta() || neaktivni) return;
  if (prace || zalohuje) { if (rucne) hlas('Zkus to, až AI nebo předchozí záloha doběhne.'); else zalohaCas = setTimeout(() => zalohuj(), 20000); return; }
  zalohuje = true; zmenaOd = 0; kresliUlozeni();
  try {
    await uloz(); // na GitHubu nesmí být nic, co ještě není tady
    const v = S.rev < Nast.data.ghRev && !prepsat ? 'konflikt' : await Zaloha.nahraj(S, prepsat);
    zalohaStav = v; if (v === 'ok') zalohaV = Date.now();
    zalohuje = false;
    if (v === 'konflikt') resKonflikt(); else if (rucne) hlas(`Záloha je ${MISTO.na}.`);
  } catch (x) {
    zalohaStav = x.message; if (rucne || (navigator.onLine && !UCET)) hlas('Záloha se nepovedla. ' + x.message, 9000);
    zalohaCas = setTimeout(() => zalohuj(), UCET ? 30000 : 300000);
  }
  zalohuje = false; kresliUlozeni(); if (T === 'nastaveni' && !DLG.open) kresli();
}
async function obnovZGitHubu() {
  try {
    const r = await Zaloha.stahni(); if (!r) return hlas(`Zatím ${MISTO.na} žádná kniha není.`);
    await nahradStav(r.stav, `před načtením ${MISTO.z}`);
    Nast.data.ghSha = r.sha; Nast.data.ghRev = S.rev; Nast.save(); zalohaStav = 'ok'; if (!bezUloziste) await DB.set('zaklad', bezVerzi(r.stav)); kresliUlozeni(); hlas(`Kniha je načtená ${MISTO.z}.`);
  } catch (x) { hlas(x.message, 9000); }
}

// ---------- návrh od AI, oddělený od rukopisu ----------
let useknuto = false;
function navrhHtml(ch) {
  const n = ch.navrh; if (!n) return '';
  const pise = prace && prace.navrh === n;
  return `<section class="navrh-ai"><h2>${pise ? 'AI píše návrh' : n.hotovo ? 'Návrh od AI' : 'Nedokončený návrh od AI'}</h2><p class="s">${pise ? 'Do tvého textu se nic nezapisuje, můžeš zatím psát dál.' : `Tvůj text zůstal, jak byl.${n.hotovo ? '' : ' Psaní se přerušilo uprostřed.'} Návrh můžeš přepsat.`}</p>
<textarea class="text" id="nav-text" aria-label="Návrh od AI" lang="cs"${pise ? ' readonly' : ''}>${e(n.text)}</textarea>
${pise ? '' : `<div class="lista"><button class="b hl" data-a="navrh-ber" data-q="${n.pripsat || !ch.text.trim() ? 'pripsat' : 'nahradit'}">${n.pripsat ? 'Připsat za můj text' : ch.text.trim() ? 'Nahradit můj text' : 'Vložit do kapitoly'}</button>${ch.text.trim() && !n.pripsat ? '<button class="b" data-a="navrh-ber" data-q="pripsat">Připsat za můj text</button>' : ''}${ch.text.trim() ? '<button class="b" data-a="navrh-ber" data-q="cast">Připsat jen označené</button><button class="b" data-a="navrh-porovnej">Porovnat s mým</button>' : ''}<button class="b t zle" data-a="navrh-zahod">Zahodit</button></div>`}</section>`;
}
async function prijmiNavrh(ch, jak) {
  const n = ch.navrh, t = document.getElementById('nav-text'), b = kniha(); if (!n) return;
  let x = t ? t.value : n.text;
  if (jak === 'cast') { x = t.value.slice(t.selectionStart, t.selectionEnd); if (!x.trim()) return hlas('Nejdřív v návrhu označ část, kterou chceš.'); }
  verze(ch, 'před přijetím návrhu od AI');
  if (x.trim() !== n.text.trim() && jak !== 'cast') reakce('přepsala', n.text.slice(0, 600), x.slice(0, 600));
  ch.text = jak === 'nahradit' ? x : [ch.text.trimEnd(), x.trim()].filter(Boolean).join('\n\n');
  ch.ai = jak === 'nahradit' ? n.text : [ch.ai, n.text].filter(Boolean).join('\n\n');
  if (jak === 'cast') { zmena(); kresli(); return hlas('Připsáno. Návrh tu zůstává, dokud ho nezahodíš.'); }
  ch.navrh = null; ch.checked = ''; zmena(); kresli();
  if (Nast.data.autoCheck && sKlicem()) await zkontroluj(ch, b);
}

// ---------- přístupové údaje ----------
const TAJNE = ['claudeKey', 'geminiKey', 'ghToken', 'serverHeslo'];

// ---------- začernění screenshotů ----------
async function zacerni(n) {
  const img = new Image(); img.src = 'data:image/jpeg;base64,' + fotky[n]; await img.decode();
  const cekam = okno({ nadpis: 'Začernit údaje', telo: '<p class="s">Táhni prstem nebo myší přes to, co AI nemá vidět. Začerní se to natrvalo ještě před odesláním.</p><div class="platno"><canvas id="platno"></canvas></div>', akce: [['ok', 'Uložit', 'hl'], ['', 'Zrušit', 't']] });
  const c = document.getElementById('platno'), x = c.getContext('2d'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  let r = [], od = null; const bod = ev => { const q = c.getBoundingClientRect(); return [(ev.clientX - q.left) * c.width / q.width, (ev.clientY - q.top) * c.height / q.height]; };
  const kr = () => { x.drawImage(img, 0, 0); x.fillStyle = '#000'; for (const [a, b, w, h] of r) x.fillRect(a, b, w, h); }; kr();
  c.onpointerdown = ev => { ev.preventDefault(); c.setPointerCapture(ev.pointerId); od = bod(ev); r.push([...od, 0, 0]); };
  c.onpointermove = ev => { if (!od) return; const p = bod(ev); r[r.length - 1] = [Math.min(od[0], p[0]), Math.min(od[1], p[1]), Math.abs(p[0] - od[0]), Math.abs(p[1] - od[1])]; kr(); };
  c.onpointerup = c.onpointercancel = () => { od = null; };
  if (await cekam === 'ok') { fotky[n] = c.toDataURL('image/jpeg', 0.85).split(',')[1]; kresli(); }
}
async function zacerniHoru() { // lišta se jménem a fotkou bývá v horních 13 % screenshotu
  for (let i = 0; i < fotky.length; i++) { const img = new Image(); img.src = 'data:image/jpeg;base64,' + fotky[i]; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height * 0.13); fotky[i] = c.toDataURL('image/jpeg', 0.85).split(',')[1]; }
  kresli(); hlas('Horní pruh je začerněný. Zkontroluj náhledy, jestli to stačí.');
}

// ---------- Nastavení: koš, snímky, verze ----------
let snimky = null;
async function nactiSnimky() { if (bezUloziste) return; snimky = (await Uloziste.vse('snimek:')).map(([k, x]) => ({ k, at: x.at, proc: x.proc, slov: x.stav.books.reduce((s, b) => s + b.chapters.reduce((q, c) => q + slova(c.text).length, 0), 0) })).sort((a, b) => b.at - a.at); if (T === 'nastaveni' && !DLG.open) kresli(); }
const cas = x => new Date(x).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
function ochranaHtml() {
  return `<section class="sek"><h2>Koš</h2>${S.kos.length ? `<details><summary>Smazané věci (${S.kos.length})</summary><ul class="radky in">${S.kos.map(x => `<li class="lista mezi"><span class="roste"><b>${e(x.nazev)}</b><br><span class="s">${TYP_KOSE[x.typ]}, ${cas(x.at)}</span></span><button class="b" data-a="z-kose" data-id="${x.id}">Vrátit</button><button class="b t zle" data-a="natrvalo" data-id="${x.id}">Smazat natrvalo</button></li>`).join('')}</ul><button class="b t zle" data-a="vysyp">Vysypat koš</button></details>` : '<p class="s">Prázdný. Co smažeš, najdeš tady, dokud koš sama nevysypeš.</p>'}</section>
<section class="sek"><h2>Verze a snímky</h2><div class="dva">${sel('na.verzePo', 'Uložit verzi kapitoly při psaní', [[5, 'Každých 5 minut'], [10, 'Každých 10 minut'], [30, 'Každých 30 minut']])}${sel('na.maxVerzi', 'Kolik verzí u kapitoly držet', [[50, '50'], [200, '200'], [0, 'Všechny']])}</div>
<details><summary>Snímky celého stavu${snimky ? ` (${snimky.length})` : ''}</summary><div class="in"><p class="s">Vznikají jednou denně a před každou obnovou, načtením nebo spojením.</p>${(snimky || []).length ? `<ul class="radky">${snimky.map(x => `<li class="lista mezi"><span class="roste">${cas(x.at)}<br><span class="s">${e(x.proc)}, ${cislo(x.slov)} slov</span></span><button class="b" data-a="snimek-obnov" data-q="${e(x.k)}">Vrátit se k němu</button></li>`).join('')}</ul>` : '<p class="s">Zatím žádný.</p>'}<div><button class="b" data-a="snimek-ted">Udělat snímek teď</button></div></div></details></section>`;
}
