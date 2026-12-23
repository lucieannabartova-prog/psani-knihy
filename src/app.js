// Obrazovky a ovládání.
let logCas = 0, S = novyStav(), T = 'psani', chId = null, postavaId = null, talkId = null, fotky = [], prace = null;
const V = document.getElementById('v'), NAV = document.getElementById('nav'), STAV = document.getElementById('stav'), DLG = document.getElementById('dlg');
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kniha = () => S.books.find(b => b.id === S.current) || S.books[0];
const kap = () => { const b = kniha(); return b.chapters.find(c => c.id === chId) || b.chapters[0]; };
const nazev = (b, c) => c.title.trim() || `${b.chapters.indexOf(c) + 1}. kapitola`;
const cislo = n => Math.round(n).toLocaleString('cs-CZ');
const maHlas = () => slova(S.voice.samples.map(s => s.text).join(' ')).length;

// ---------- ukládání ----------
// ---------- hlášky a okna ----------
let hlaska = null, hlaskaCas = 0;
function hlas(t, ms = 4500, akce) { hlaska = { t, akce }; clearTimeout(hlaskaCas); hlaskaCas = setTimeout(() => { hlaska = null; kresliStav(); }, ms); kresliStav(); }
function kresliStav() {
  STAV.innerHTML = (hlaska ? `<div><span>${e(hlaska.t)}</span>${hlaska.akce ? `<button data-a="hlaska-akce">${e(hlaska.akce[0])}</button>` : ''}</div>` : '') + (prace ? `<div><span class="toc"></span><span>${e(prace.popis)}</span><button data-a="stop">Zastavit</button></div>` : '');
}
function okno({ nadpis, telo, akce, bezEsc }) {
  return new Promise(ok => {
    DLG.innerHTML = `<form method="dialog"><h2>${e(nadpis)}</h2>${telo}<div class="lista">${akce.map(([v, t, c]) => `<button class="b ${c || ''}" value="${v}">${e(t)}</button>`).join('')}</div></form>`;
    DLG.returnValue = ''; DLG.oncancel = ev => { if (bezEsc) ev.preventDefault(); };
    DLG.onclose = () => ok(DLG.returnValue);
    DLG.showModal();
  });
}
const potvrd = async (nadpis, text, ano) => (await okno({ nadpis, telo: `<p>${e(text)}</p>`, akce: [['ano', ano, 'zle'], ['', 'Nechat být', 't']] })) === 'ano';

// ---------- AI ----------
const sKlicem = () => Nast.data.provider === 'ucet' || (Nast.data.provider === 'server' && Nast.data.serverUrl && Nast.data.serverHeslo) || (Nast.data.provider === 'claude' && Nast.data.claudeKey) || (Nast.data.provider === 'gemini' && Nast.data.geminiKey);
async function rucne(p, popis) {
  const cele = `${p.system}\n\n=====\n\n${p.user}`;
  const cekam = okno({
    nadpis: popis,
    telo: `<p>${UCET ? 'Máš zapnutou schránku.' : 'Nemáš nastavený klíč, takže to jde přes schránku.'} Zkopíruj zadání, vlož ho do nového chatu s Claude${p.images ? ', <b>přilož k němu ty samé screenshoty</b>' : ''} a jeho celou odpověď vlož sem.</p>
<button type="button" class="b hl" id="kop">Zkopírovat zadání (${cislo(cele.length / 1000)} tisíc znaků)</button><textarea id="zad" readonly aria-label="Zadání pro AI" style="height:5rem"></textarea><label class="p">Odpověď<textarea id="odp"></textarea></label>`,
    akce: [['ok', 'Použít odpověď', 'hl'], ['', 'Zrušit', 't']],
  });
  document.getElementById('zad').value = cele;
  document.getElementById('kop').onclick = async ev => { try { await navigator.clipboard.writeText(cele); } catch { document.getElementById('zad').select(); document.execCommand('copy'); } ev.target.textContent = 'Zkopírováno'; };
  const odp = document.getElementById('odp');
  if (await cekam !== 'ok') return null;
  if (!odp.value.trim()) { hlas('Odpověď byla prázdná.'); return null; }
  return odp.value.trim();
}
// vrací text nebo objekt; null = zrušeno nebo chyba (uživatelka už ví proč)
async function ai(p, { popis, json, psat, onText, navrh }) {
  useknuto = false;
  if (neaktivni) return null;
  if (prace) { hlas('AI ještě pracuje na předchozí věci.'); return null; }
  if (Nast.data.provider !== 'rucne' && !sKlicem()) { hlas('Chybí klíč k AI. Vlož ho v Nastavení.', 7000, ['Otevřít', () => jdi('nastaveni')]); return null; }
  if (!['gemini', 'rucne', 'ucet'].includes(Nast.data.provider) && +Nast.data.limit > 0 && Nast.data.month === new Date().toISOString().slice(0, 7) && Nast.data.spent >= +Nast.data.limit) { hlas(`Tenhle měsíc jsi dosáhla svého limitu ${Nast.data.limit} dolarů. Změníš ho v Nastavení.`, 9000, ['Otevřít', () => jdi('nastaveni')]); return null; }
  const ctl = new AbortController();
  prace = { popis, ctl, navrh }; if (navrh) kresli(); kresliStav(); zamkni();
  try {
    for (let pokus = 0; ; pokus++) {
      let o;
      if (!sKlicem()) { const t = await rucne(p, popis); if (t == null) return null; o = { out: t, konec: '' }; }
      else if (Nast.data.provider === 'ucet') o = await claudeUcet(p, psat, ctl.signal, onText);
      else o = Nast.data.provider !== 'gemini' ? await claudeApi(p, psat ? Nast.data.writeModel : Nast.data.checkModel, ctl.signal, onText) : await gemini(p, ctl.signal, onText);
      if (o.konec === 'odmitnuto') { hlas('AI tenhle text odmítla napsat nebo posoudit. Zkus zadání zmírnit nebo přeformulovat.', 9000); return null; }
      if (!json) { if (o.konec === 'useknuto') { useknuto = true; hlas('Text byl moc dlouhý a skončil v půlce. Přijmi, co se ti hodí, a pokračuj tlačítkem Připsat na konec.', 9000); } return o.out.trim() || null; }
      try { return ctiJson(o.out); } catch {
        if (pokus || !sKlicem()) { hlas('AI odpověděla v jiném tvaru, než aplikace čeká. Zkus to ještě jednou.', 8000); return null; }
        p = { ...p, user: p.user + '\n\nPozor: vrať opravdu jen platný JSON v zadaném tvaru, uvozovky uvnitř textů zapiš jako \\".' };
      }
    }
  } catch (x) {
    if (x.name === 'AbortError') hlas('Zastaveno.'); else hlas(x.message || 'Něco se nepovedlo. Zkus to znovu.', 9000);
    return null;
  } finally { prace = null; kresliStav(); zamkni(); }
}
function zamkni() { document.querySelectorAll('[data-ai]').forEach(b => { b.disabled = !!prace || 'malo' in b.dataset; }); }

async function napis(pripsat) {
  const b = kniha(), ch = kap();
  if (!ch.brief.trim()) { hlas('Nejdřív napiš nebo nadiktuj, co se v kapitole stane.'); document.querySelector('[data-b="ch.brief"]').focus(); return; }
  if (ch.navrh && !await potvrd('Napsat nový návrh?', 'V kapitole už jeden návrh čeká. Ten starý půjde do koše.', 'Napsat nový')) return;
  if (Nast.data.preCheck && sKlicem()) {
    const r = await ai(PROMPTY.zadani(b, S.voice, ch), { popis: 'Kontroluju, jestli zadání dává smysl', json: true });
    if (!r) return;
    const n = cistiNalezy(r.findings);
    if (n.length) {
      const v = await okno({ nadpis: 'V zadání něco nesedí', telo: n.map(nalezHtml).join(''), akce: [['upravit', 'Upravím zadání', 'hl'], ['psat', 'Je to schválně, napiš to'], ['', 'Zavřít', 't']] });
      if (v !== 'psat') { if (v === 'upravit') { const t = document.querySelector('[data-b="ch.brief"]'); if (t) t.focus(); } return; }
    }
  }
  const delka = +(document.getElementById('delka') || {}).value || 1200;
  if (ch.navrh) doKose('navrh', ch.navrh, { kapitola: ch.id });
  const p = PROMPTY.psani(b, S.voice, ch, { delka, pripsat }), n = ch.navrh = { text: '', at: Date.now(), hotovo: false, pripsat }, prazdna = !ch.text.trim();
  let posl = Date.now();
  // píše se vedle, rukopisu se to nedotkne
  const o = await ai(p, { popis: `Píšu návrh: ${nazev(b, ch)}`, psat: true, navrh: n, onText: t => {
    n.text = t; const x = document.getElementById('nav-text'); if (x && kap() === ch && T === 'psani') { x.value = t; vyska(x); }
    if (Date.now() - posl > 4000) { posl = Date.now(); zmena(); }
  } });
  if (o) { n.text = o; n.hotovo = !useknuto; } else if (!n.text.trim()) ch.navrh = null;
  zmena(); kresli();
  if (o && n.hotovo && prazdna && !ch.text.trim() && ch.navrh === n) await prijmiNavrh(ch, 'nahradit');
}

async function zkontroluj(ch = kap(), b = kniha()) {
  if (!ch.text.trim()) return hlas('Kapitola je zatím prázdná.');
  const h = otisk(ch.text); verze(ch, 'stav při kontrole', true); // kvůli porovnání, až se kapitola změní
  const r = await ai(PROMPTY.kontrola(b, S.voice, ch), { popis: `Kontroluju a zapisuju do osnovy: ${nazev(b, ch)}`, json: true });
  if (!r) return;
  zapisKontrolu(b, ch, r, h); zmena(); kresli();
  const n = ch.findings.filter(f => f.status === 'open').length;
  hlas(n ? `Hotovo. Osnova je zapsaná a našla jsem věci k podívání: ${n}.` : 'Hotovo. Osnova je zapsaná a nic nesedícího jsem nenašla.');
}

async function opravNalez(id) {
  const b = kniha(), ch = kap(), f = ch.findings.find(x => x.id === id);
  const r = await ai(PROMPTY.oprava(b, S.voice, ch, f), { popis: 'Opravuju to místo', json: true, psat: true });
  if (!r) return;
  if (await posudZmeny(ch, r.edits, 'Navržená oprava')) { f.status = 'done'; zmena(); kresli(); }
}

async function prepisVyber() {
  const x = document.getElementById('text'), ch = kap(), b = kniha(), [a, z] = vyber;
  const useknuty = ch.text.slice(a, z);
  if (!useknuty.trim()) return hlas('Nejdřív v textu označ úsek, který chceš přepsat.');
  const v = await okno({ nadpis: 'Přepsat označený úsek', telo: `<p class="cit">${e(useknuty.length > 160 ? useknuty.slice(0, 160) + '…' : useknuty)}</p><label class="p">Co s ním?<textarea id="pokyn" placeholder="Třeba: víc dialogu, míň lítosti, ať je to vtipnější"></textarea></label>`, akce: [['vlastni', 'Přepsat podle pokynu', 'hl'], ['ja', 'Víc jako já'], ['plynule', 'Plynuleji'], ['rozvin', 'Rozvinout'], ['kratsi', 'Zkrátit'], ['ukaz', 'Ukázat ve scéně'], ['dialog', 'Lepší dialog'], ['emoce', 'Silnější emoce'], ['jinak', 'Úplně jinak'], ['proc', 'Proč to nefunguje?'], ['', 'Zrušit', 't']] });
  if (!v) return;
  if (v === 'proc') { const o = await ai(PROMPTY.procNe(b, S.voice, ch, useknuty), { popis: 'Čtu tu pasáž', json: false }); if (o && await okno({ nadpis: 'Co s tou pasáží', telo: `<p style="white-space:pre-wrap">${e(o)}</p>`, akce: [['uloz', 'Uložit jako poznámku'], ['', 'Zavřít', 't']] }) === 'uloz') { ch.notes.push({ quote: useknuty.trim(), text: o }); zmena(); kresli(); } return; }
  const pokyn = { plynule: 'Zlepši plynulost a rytmus. Slova a obsah měň co nejmíň.', rozvin: 'Rozviň to dovnitř i ven: co postava čeká, čeho se bojí, co si představuje, co jí to připomíná a jak to změní, co udělá. Použij jen to, co sem patří. Každá věta ať přidá něco nového. Žádné nové zvraty.', dialog: 'Uprav dialog, ať zní jako skuteční lidé: neúplné věty, uhýbání, každý po svém.', emoce: 'Posil emoci: přesněji, konkrétněji a osobitěji, klidně ji i pojmenuj. Bez metafor a tělesných reakcí.', jinak: 'Napiš to úplně jiným způsobem se stejným výsledkem v ději.', ja: 'Přepiš to, ať to zní víc jako autorka podle ukázek jejího hlasu. Obsah nech stejný.', kratsi: 'Zkrať to. Vyhoď jen to, co opakuje už řečený význam, a nech asociace, představy a rozpory, které něco přidávají. Syrová místa neuhlazuj.', ukaz: 'Místo shrnutí to ukaž jako živou scénu s jednáním a dialogem.', vlastni: document.getElementById('pokyn').value.trim() }[v];
  if (!pokyn) return hlas('Napiš, co se má změnit.');
  const o = await ai(PROMPTY.prepis(b, S.voice, ch, useknuty, pokyn), { popis: 'Přepisuju označený úsek', psat: true });
  if (!o) return;
  if (ch.text.slice(a, z) !== useknuty) return hlas('Text se mezitím změnil, úsek jsem nepřepsala.');
  const w = await okno({ nadpis: 'Porovnej obě verze', telo: `<h3>Teď</h3><p class="puv">${e(useknuty.trim())}</p><label class="p">Návrh<small>Můžeš ho ještě přepsat.</small><textarea id="navrh" style="height:14rem">${e(o)}</textarea></label>`, akce: [['ano', 'Použít návrh', 'hl'], ['', 'Nechat původní', 't']] });
  if (w !== 'ano') return reakce('odmítla', o, useknuty);
  if (ch.text.slice(a, z) !== useknuty) return;
  reakce('přepsala', o, document.getElementById('navrh').value);
  const pred = ch.text;
  verze(ch, 'před přepsáním úseku');
  ch.text = pred.slice(0, a) + (useknuty.match(/^\s*/)[0]) + document.getElementById('navrh').value.trim() + (useknuty.match(/\s*$/)[0]) + pred.slice(z);
  zmena(); kresli();
  hlas('Přepsáno.', 9000, ['Vrátit', () => { ch.text = pred; zmena(); kresli(); }]);
}

// ---------- diktování ----------
const SR = UCET ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function diktuj(btn, cesta) {
  if (rec) { const r = rec; rec = null; r.stop(); return; }
  const r = new SR(); rec = r; r.lang = 'cs-CZ'; r.interimResults = false; r.continuous = false;
  const cil = () => document.querySelector(`[data-b="${cesta}"]`);
  const konec = () => { rec = null; btn.textContent = 'Diktovat'; btn.classList.remove('nahravam'); };
  r.onresult = ev => { const t = cil(); if (!t) return; const s = [...ev.results].slice(ev.resultIndex).filter(x => x.isFinal).map(x => x[0].transcript.trim()).join(' '); if (!s) return; t.value = (t.value.trimEnd() + ' ' + s).trim(); t.dispatchEvent(new Event('input', { bubbles: true })); };
  r.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { hlas('Prohlížeč nemá povolený mikrofon.', 7000); konec(); } else if (ev.error === 'network' || ev.error === 'language-not-supported') { hlas('Diktování v tomhle prohlížeči nejde. Zkus mikrofon na klávesnici telefonu.', 7000); konec(); } };
  r.onend = () => { if (rec === r && btn.isConnected) { try { r.start(); return; } catch { /* skončíme */ } } if (rec === r || !rec) konec(); };
  try { r.start(); btn.textContent = 'Dost, mám to'; btn.classList.add('nahravam'); } catch { konec(); }
}
const mik = c => (SR ? `<button type="button" class="b" data-a="diktuj" data-c="${c}">Diktovat</button>` : '');

// ---------- obrazovky ----------
const inp = (b, l, h = '', ph = '') => `<label class="p">${l}${h ? `<small>${h}</small>` : ''}<input data-b="${b}" value="${e(hodnota(b))}" placeholder="${e(ph)}"></label>`;
const area = (b, l, h = '', ph = '') => `<label class="p">${l}${h ? `<small>${h}</small>` : ''}<textarea data-b="${b}" placeholder="${e(ph)}">${e(hodnota(b))}</textarea></label>`;
const sel = (b, l, o, h = '') => `<label class="p">${l}${h ? `<small>${h}</small>` : ''}<select data-b="${b}">${o.map(x => Array.isArray(x) ? x : [x, x]).map(([v, t]) => `<option value="${e(v)}"${String(hodnota(b)) === String(v) ? ' selected' : ''}>${e(t)}</option>`).join('')}</select></label>`;
const zas = (b, l, h) => `<label class="zas"><input type="checkbox" data-b="${b}"${hodnota(b) ? ' checked' : ''}><span>${l}<br><span class="s">${h}</span></span></label>`;

function cil(c) { // "ch.brief", "po.<id>.name", "vz.<id>.text"…
  const [r, ...k] = c.split('.');
  const pole = k.pop();
  const o = { kn: kniha, ch: kap, hl: () => S.voice, te: () => S.voice.tech, na: () => Nast.data, po: () => kniha().characters.find(x => x.id === k[0]), vz: () => S.voice.samples.find(x => x.id === k[0]), vf: () => S.voice.examples.find(x => x.id === k[0]), zj: () => S.voice.zjisteni.find(x => x.id === k[0]), kp: () => kniha().chapters.find(x => x.id === k[0]), ni: () => kniha().threads.find(x => x.id === k[0]), ro: () => kniha().talks.find(x => x.id === k[0]), sv: () => kniha().world.find(x => x.id === k[0]), li: () => kniha().lines.find(x => x.id === k[0]), nt: () => kniha().notes.find(x => x.id === k[0]), pu: () => kniha().pub, cu: () => kniha().chapters.find(x => x.id === k[0]).curve, sc: () => kniha().chapters.find(x => x.id === k[0]).scenes[+k[1]], fa: () => kniha().facts.find(x => x.id === k[0]), ps: () => kniha().psych.find(x => x.id === k[0]), vn: () => kniha().chapters.find(x => x.id === k[0]).inner, vs: () => kniha().chapters.find(x => x.id === k[0]).scenes[+k[1]].inner, re: () => kniha().chapters.find(x => x.id === k[0]).rels[+k[1]] }[r]();
  return [o, pole, r];
}
const hodnota = c => { const [o, k] = cil(c); return o ? o[k] : ''; };

const POVAHA = { chyba: 'chyba', doporuceni: 'doporučení', vkus: 'věc vkusu' };
const nalezHtml = f => `<div class="nalez ${f.severity}"><h3>${TYPY[f.type]}</h3>${f.quote ? `<p class="cit">${e(f.quote)}</p>` : ''}<p>${e(f.problem)}</p>${f.fix ? `<p class="s">Návrh: ${e(f.fix)}</p>` : ''}</div>`;
const nalezAkce = f => `<div class="nalez ${f.severity}"><h3>${TYPY[f.type]}${POVAHA[f.nature] ? ` <span class="s">${POVAHA[f.nature]}</span>` : ''}</h3>${f.quote ? `<button class="cit" data-a="skoc" data-id="${f.id}" title="Ukázat v textu">${e(f.quote)}</button>` : ''}<p>${e(f.problem)}</p>${f.fix ? `<p class="s">Návrh: ${e(f.fix)}</p>` : ''}<div class="lista"><button class="b" data-ai data-a="oprav" data-id="${f.id}">Opravit</button><button class="b t" data-a="schvalne" data-id="${f.id}">Je to schválně</button></div></div>`;

function posudekHtml(r) {
  if (!r) return '';
  return `<p>${e(txt(r.verdict))}</p>${txt(r.first_step) ? `<div class="upoz"><h3>Začni tímhle</h3><p>${e(txt(r.first_step))}</p></div>` : ''}
<h3>Co funguje</h3><ul>${seznam(r.good).map(x => `<li>${e(txt(x))}</li>`).join('')}</ul>
<h3>Beta čtenářka</h3><ul class="radky">${seznam(r.reader).map(x => `<li><b>${e(txt(x.question))}</b><br>${e(txt(x.answer))}</li>`).join('')}</ul>
<h3>Kritička</h3><ul class="radky">${seznam(r.critic).map(x => `<li><b>${e(txt(x.problem))}</b>${txt(x.where) ? `<br><span class="s">${e(txt(x.where))}</span>` : ''}<br>${e(txt(x.advice))}</li>`).join('')}</ul>`;
}

const OBR = {
  psani() {
    const b = kniha(), ch = kap(), i = b.chapters.indexOf(ch);
    const ot = ch.findings.filter(f => f.status === 'open'), sch = ch.findings.filter(f => f.status === 'ok');
    const zastarala = ch.text.trim() && ch.checked !== otisk(ch.text);
    const m = mistniKontrola(ch.text);
    const start = !maHlas() || !b.characters.length;
    return `<div class="sloup psani">
<div class="lista cele jenveliky"><button class="b t" data-a="panel" data-q="vlevo">Menu vlevo</button><button class="b t" data-a="panel" data-q="vpravo">Hlídač vpravo</button></div>
<div class="lista mob"><label class="roste"><span hidden>Kapitola</span><select data-a="vyber-kap" aria-label="Kapitola">${b.chapters.map(c => `<option value="${c.id}"${c === ch ? ' selected' : ''}>${e(nazev(b, c))}</option>`).join('')}</select></label><button class="b" data-a="nova-kap">Nová kapitola</button></div>
${start ? `<div class="upoz cele"><h2>Než začneš psát</h2><p>AI píše tak dobře, jak dobře tě zná. ${!maHlas() ? 'Nejdřív jí namluv, jak mluvíš. ' : ''}${!b.characters.length ? 'Založ aspoň hlavní postavu, ať má co hlídat.' : ''}</p><div class="lista">${!maHlas() ? '<button class="b hl" data-a="jdi" data-t="hlas">Namluvit můj hlas</button>' : ''}${!b.characters.length ? '<button class="b" data-a="nova-postava">Založit postavu</button>' : ''}</div></div>` : ''}
<div class="sek">
<article class="list">
<input class="nadpis" data-b="ch.title" value="${e(ch.title)}" placeholder="${i + 1}. kapitola" aria-label="Název kapitoly">
<details><summary>Čí pohled, kdy a kde</summary><div class="in dva">
<label class="p">Čí pohled<input data-b="ch.pov" value="${e(ch.pov)}" list="jmena"></label>${inp('ch.when', 'Kdy', '', 'Úterý ráno')}${inp('ch.where', 'Kde')}</div></details>
<datalist id="jmena">${b.characters.map(c => `<option value="${e(c.name)}">`).join('')}</datalist>
<label class="p">Co se v kapitole stane<small>Piš to hrubě, klidně v bodech. AI z toho napíše celý děj tvým hlasem.</small><textarea data-b="ch.brief" placeholder="Klára přijde pozdě do školky. Ředitelka ji čeká ve dveřích a…">${e(ch.brief)}</textarea></label>
<details><summary>Vnitřní děj, když ho chceš naplánovat</summary><div class="in"><p class="s">Vyplň jen to, na čem ti záleží. Prázdné je v pořádku.</p>${vnitrniHtml(`vn.${ch.id}`, ch.inner)}</div></details>
<div class="lista">${mik('ch.brief')}<label class="roste"><select id="delka" aria-label="Délka"><option value="600">Asi 600 slov</option><option value="1200" selected>Asi 1 200 slov</option><option value="2500">Asi 2 500 slov</option><option value="4000">Asi 4 000 slov</option></select></label></div>
<div class="lista"><button class="b hl" data-ai data-a="napis">${ch.text.trim() ? 'Napsat znovu' : 'Napsat kapitolu'}</button>${ch.text.trim() ? '<button class="b" data-ai data-a="pripis">Připsat na konec</button>' : ''}</div>
<textarea class="text" id="text" data-b="ch.text" aria-label="Text kapitoly" placeholder="Tady se objeví text. Můžeš do něj kdykoli psát i sama." spellcheck="true" lang="cs">${e(ch.text)}</textarea>
<p class="s" id="pocty">${pocty(ch.text)}</p>
</article>
${navrhHtml(ch)}
<div class="lista"><button class="b" data-ai data-a="prepis">Přepsat označené</button><button class="b" data-a="poznamka">Poznámka k označenému</button><button class="b" data-ai data-a="korektura">Korektura</button><button class="b" data-a="do-hlasu">Označené přidat do mého hlasu</button><button class="b" data-a="klid">Psát bez rušení</button></div>
<button class="b konec-klidu" data-a="klid">Konec psaní bez rušení</button>
${ch.versions.length ? `<details><summary>Starší verze (${ch.versions.length})</summary><ul class="radky in">${ch.versions.map((v, n) => `<li class="lista mezi"><span>${new Date(v.at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}, ${e(v.why)}<br><span class="s">${cislo(slova(v.text).length)} slov</span></span><button class="b" data-a="porovnej" data-n="${n}">Porovnat</button></li>`).join('')}</ul></details>` : ''}
<div class="lista"><button class="b t" data-a="kap-nahoru"${i ? '' : ' disabled'}>Posunout dřív</button><button class="b t" data-a="kap-dolu"${i < b.chapters.length - 1 ? '' : ' disabled'}>Posunout později</button><button class="b t zle" data-a="smaz-kap">Smazat kapitolu</button></div>
</div>
<aside class="sek okraj">
<div class="sek"><h2>Hlídač</h2>
${!ch.text.trim() ? '<p class="s">Až bude kapitola napsaná, ukáže se tu, co nesedí k postavám, co se nemůže stát a co čtenář nemá odkud vědět.</p>' : `${zastarala ? `<p class="s">${ch.checked ? 'Text se od poslední kontroly změnil.' : 'Tenhle text ještě nikdo nezkontroloval.'}</p>` : !ot.length ? '<p>Všechno sedí.</p>' : ''}<div><button class="b${zastarala ? ' hl' : ''}" data-ai data-a="kontrola">Zkontrolovat a zapsat do osnovy</button></div>`}
${dopadHtml(b, ch)}
${ot.map(nalezAkce).join('')}
${sch.length ? `<details><summary>Schválně (${sch.length})</summary><div class="in">${sch.map(f => `<div class="lista mezi"><span class="s roste">${e(f.problem)}</span><button class="b t" data-a="hlidat" data-id="${f.id}">Zase hlídat</button></div>`).join('')}</div></details>` : ''}</div>
<div class="sek"><h2>Kam dál</h2><p class="s">Tři různé větve, kterými může děj pokračovat po téhle kapitole.</p><div><button class="b" data-ai data-a="vetve">Navrhnout tři větve</button></div>
${seznam(ch.branches).map((v, n) => `<div class="nalez"><h3>${e(txt(v.title))}</h3><p>${e(txt(v.brief))}</p><p class="s">${e(txt(v.consequence))}</p><div><button class="b" data-a="vezmi-vetev" data-n="${n}">Udělat z toho kapitolu</button></div></div>`).join('')}</div>
<div class="sek"><h2>Posudek kapitoly</h2><p class="s">Jak by ji četla beta čtenářka a co by jí vytkla kritička.</p><div><button class="b" data-ai data-a="posudek">Nechat posoudit</button></div>${posudekHtml(ch.review)}</div>
${psaniNavic(b, ch)}
${m.slov > 80 ? `<details class="sek"><summary>Rozbor textu</summary><div class="in"><p>Věta má průměrně ${cislo(m.prumer)} slov. Přímá řeč tvoří ${m.rec} % textu.</p>
${m.nejdelsiSlov > 45 ? `<p>Nejdelší věta má ${m.nejdelsiSlov} slov:</p><button class="cit" data-a="skoc-text" data-q="${e(m.nejdelsi.slice(0, 120))}">${e(m.nejdelsi.slice(0, 120))}…</button>` : ''}
${m.opak.length ? `<p>Opakuje se blízko u sebe: ${m.opak.map(o => `${e(o.slovo)} (${o.n}×)`).join(', ')}.</p>` : ''}
${m.filtry.length ? `<p>Zkus ubrat, čtenáře to drží dál od postavy: ${m.filtry.map(o => `${e(o[0])} (${o[1]}×)`).join(', ')}.</p>` : ''}
${(k => k.length ? `<p>Doslova převzaté ze schválených formulací, měly být jen inspirace: ${k.map(x => `„${e(x)}“`).join(', ')}</p>` : '')(opsane(ch.text))}
${m.klise.length ? `<p>Klišé: ${m.klise.map(e).join(', ')}.</p>` : ''}</div></details>` : ''}
</aside></div>`;
  },

  postavy() {
    if (talkId) return konverzaceHtml();
    const b = kniha(), c = b.characters.find(x => x.id === postavaId);
    if (c) {
      const stavy = b.chapters.flatMap(ch => ch.states.filter(s => jePostava(s, c)).map(s => [nazev(b, ch), s.state]));
      const h = { need: ['Často něco jiného než to, co chce. Z toho rozporu žije příběh.', ''], role: ['', 'Hlavní hrdinka, její bývalý, šéfová…'], traits: ['Vlastnosti i chyby. Podle tohohle hlídač pozná, že něco nesedí.', 'Netrpělivá, vtipkuje, když se bojí'], never: ['Není to zákaz, ale hlídač se zeptá, proč to udělala.', 'Nečetla by cizí zprávy'], cross: ['', 'Kdyby se bála o dítě'], self: ['', 'Myslí si, že je ta rozumná'], deceit: ['', 'Že jí na něm nezáleží'], seen: ['', 'Drzá, ale spolehlivá'], contra: ['', 'Chce klid a pořád něco rozjíždí'], insight: ['', 'Prokoukne se, ale nic s tím neudělá'], limits: ['Hlídač podle toho pozná nesmysly.', 'Neumí plavat, alergie na ořechy, neběhala od školy'], speech: ['', 'Krátké věty, sprostě jen v autě'], sample: ['Třeba zprávy z konverzace. AI z nich odkouká způsob, ne obsah.', ''], fear: ['', ''], arc: ['', ''] };
      return `<div class="sloup"><div><button class="b t" data-a="postavy-zpet">Zpátky na všechny postavy</button></div>
${chatHtml(c)}
<article class="list"><input class="nadpis" data-b="po.${c.id}.name" value="${e(c.name)}" placeholder="Jméno" aria-label="Jméno postavy">
${c.photo ? `<div class="lista"><img class="foto" src="data:image/jpeg;base64,${c.photo}" alt="Předloha vzhledu"><button class="b t zle" data-a="smaz-foto">Odebrat fotku</button></div>` : '<div><button class="b" data-a="foto">Přidat fotku pro inspiraci</button><p class="s">Jen pro tebe, AI ji neuvidí.</p></div>'}<input type="file" id="foto" accept="image/*" hidden>
${SKUPINY.map(([n, ks, o]) => `<details${o ? ' open' : ''}><summary>${n}</summary><div class="in">${ks.map(k => (['nick', 'role', 'age', 'job'].includes(k) ? inp : area)(`po.${c.id}.${k}`, POLE_POSTAVY.find(x => x[0] === k)[1], ...(h[k] || ['', '']))).join('')}</div></details>`).join('')}</article>
${psychHtml(b, c)}
${stavy.length ? `<section class="sek"><h2>Co se s ní děje</h2><p class="s">Zapisuje se samo z kapitol.</p><ul class="radky">${stavy.map(([k, s]) => `<li><b>${e(k)}</b><br>${e(s)}</li>`).join('')}</ul></section>` : ''}
<div><button class="b t zle" data-a="smaz-postavu">Smazat postavu</button></div>${rozhovorHtml(b, c)}</div>`;
    }
    return `<div class="sloup"><div class="lista mezi"><h1>Postavy</h1><button class="b hl" data-a="nova-postava">Nová postava</button></div>
${b.suggested.length ? `<div class="upoz"><h2>Nové v textu</h2><p class="s">Tyhle postavy se objevily v kapitole a nemají kartu.</p>${b.suggested.map(c => `<div class="lista mezi"><span class="roste"><b>${e(c.name)}</b> ${e(c.role)}</span><button class="b" data-a="prijmi" data-id="${c.id}">Založit kartu</button><button class="b t" data-a="odmitni" data-id="${c.id}">Netřeba</button></div>`).join('')}</div>` : ''}
${b.characters.length ? `<article class="list"><ul class="radky">${b.characters.map(c => `<li><button class="karta-btn" data-a="postava" data-id="${c.id}"><b>${e(c.name || 'Beze jména')}</b><br><span class="s">${e([c.role, c.traits].filter(Boolean).join('. ') || 'Karta je zatím prázdná')}</span></button></li>`).join('')}</ul></article>` : '<p>Zatím tu nikdo není. Založ hlavní postavu a napiš aspoň povahu, co chce a co by nikdy neudělala. Podle toho tě aplikace upozorní, když se začne chovat jako někdo jiný.</p>'}
<section class="sek"><h2>Podle skutečných lidí</h2><p>Nahraj screenshoty konverzace. AI je přepíše, tvoje zprávy použije pro tvůj hlas a z druhého člověka udělá postavu, která mluví jako on.</p><div><button class="b" data-a="nova-konverzace">Nahrát screenshoty</button></div>
${b.talks.length ? `<ul class="radky">${b.talks.map(t => `<li><button class="karta-btn" data-a="konverzace" data-id="${t.id}"><b>${e(t.title || 'Konverzace')}</b><br><span class="s">${e(prepisJmena(t.text).filter(x => x !== 'Já').join(', '))}</span></button></li>`).join('')}</ul>` : ''}</section></div>`;
  },

  osnova() {
    const b = kniha(), celkem = b.chapters.reduce((s, c) => s + slova(c.text).length, 0);
    const jm = id => { const c = b.chapters.find(x => x.id === id); return c ? nazev(b, c) : ''; };
    const cas = b.chapters.flatMap(c => c.timeline.map((t, n) => [nazev(b, c), t, c.id, n]));
    const vi = b.chapters.flatMap(c => c.explained.map((x, n) => [nazev(b, c), x, c.id, n]));
    const dny = Object.keys(b.log).sort(), tyden = dny.filter(d => d >= new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10)), pred = dny.filter(d => !tyden.includes(d)).pop(), zaklad = pred ? b.log[pred] : tyden.length ? b.log[tyden[0]] : celkem;
    return `<div class="sloup"><h1>${e(b.title)}</h1><p>${cislo(celkem)} z ${cislo(b.target)} slov, ${b.chapters.length} ${b.chapters.length === 1 ? 'kapitola' : b.chapters.length < 5 ? 'kapitoly' : 'kapitol'}, zhruba ${cislo(b.chapters.reduce((s, c) => s + c.text.length, 0) / 1800)} normostran. ${celkem - zaklad > 0 ? `Za poslední týden přibylo ${cislo(celkem - zaklad)} slov.` : ''}</p>${b.chapters.some(c => c.findings.some(f => f.status === 'open')) ? `<p>Nevyřešené připomínky: ${b.chapters.filter(c => c.findings.some(f => f.status === 'open')).map(c => `<button class="b t" data-a="otevri-kap" data-id="${c.id}">${e(nazev(b, c))} (${c.findings.filter(f => f.status === 'open').length})</button>`).join('')}</p>` : ''}
<article class="list"><h2>Osnova</h2><p class="s">Zapisuje se sama při kontrole kapitoly. Můžeš ji přepsat.</p><ul class="radky">${b.chapters.map(c => `<li class="sek"><div class="lista mezi"><h3>${e(nazev(b, c))}</h3><button class="b t" data-a="otevri-kap" data-id="${c.id}">Otevřít</button></div>
<label class="p"><span hidden>Shrnutí</span><textarea data-b="kp.${c.id}.summary" aria-label="Shrnutí: ${e(nazev(b, c))}" placeholder="${c.text.trim() ? 'Pusť v kapitole kontrolu a shrnutí se doplní' : 'Zatím nenapsaná'}">${e(c.summary)}</textarea></label>${zastaraly(c) ? '<p class="s">Text kapitoly se od tohohle zápisu změnil.</p>' : ''}${Object.entries(c.navrhOsnovy).map(([k, v]) => `<div class="upoz"><p><b>Nová kontrola to vidí jinak:</b> ${e(v)}</p><div class="lista"><button class="b" data-a="osn-ber" data-id="${c.id}" data-q="${k}">Použít</button><button class="b t" data-a="osn-nech" data-id="${c.id}" data-q="${k}">Nechat moje</button></div></div>`).join('')}
${c.goal || c.change ? `<p class="s">${[['Chce', c.goal], ['Brání jí', c.conflict], ['Změní se', c.change], ['Proč číst dál', c.hook]].filter(x => x[1]).map(x => `<b>${x[0]}:</b> ${e(x[1])}`).join('<br>')}</p>` : ''}</li>`).join('')}</ul></article>
<details class="sek" open><summary>Nedořešené nitky (${b.threads.filter(t => !t.closed).length})</summary><div class="in"><p class="s">Otázky a sliby, na které čtenář čeká odpověď.</p><ul class="radky">${b.threads.map(t => `<li class="lista mezi"><label class="zas roste"><input type="checkbox" data-a="nitka" data-id="${t.id}"${t.closed ? ' checked' : ''}><span><span class="${t.closed ? 'hotovo' : ''}">${e(t.what)}</span><br><span class="s">${t.opened ? `otevřela ${e(jm(t.opened))}` : 'přidala jsi'}${t.closed && t.closed !== 'rucne' ? `, vyřešila ${e(jm(t.closed))}` : ''}</span></span></label><button class="b t" data-a="smaz-nitku" data-id="${t.id}">Smazat</button></li>`).join('')}</ul><form class="lista" data-f="nitka"><input class="roste" style="flex:1" name="x" placeholder="Kdo poslal ten dopis?" aria-label="Nová nitka"><button class="b">Přidat</button></form></div></details>
<details class="sek"><summary>Co už čtenář ví (${vi.length + b.known.length})</summary><div class="in"><p class="s">Co je tady, to AI znovu nevysvětluje. Co tu chybí a není všeobecně známé, na to upozorní.</p><ul class="radky">${b.known.map((x, n) => `<li class="lista mezi"><span class="roste"><b>${e(x.term)}</b> ${e(x.how)}</span><button class="b t" data-a="smaz-vi" data-n="${n}">Smazat</button></li>`).join('')}${vi.map(([k, x, id, n]) => `<li class="lista mezi"><span class="roste"><b>${e(x.term)}</b> ${e(x.how)}<br><span class="s">${e(k)}</span></span><button class="b t" data-a="smaz-z-kap" data-id="${id}" data-q="explained" data-n="${n}">Smazat</button></li>`).join('')}</ul><form class="lista" data-f="vi"><input style="flex:1 1 8rem" name="x" placeholder="Co" aria-label="Co čtenář ví"><input style="flex:2 1 10rem" name="y" placeholder="Jak to ví" aria-label="Jak to ví"><button class="b">Přidat</button></form></div></details>
<details class="sek"><summary>Časová osa (${cas.length})</summary><ul class="radky in">${cas.map(([k, t, id, n]) => `<li class="lista mezi"><span class="roste"><b>${e(t.when || 'neurčeno')}</b> ${e(t.what)}<br><span class="s">${e(k)}${t.flashback ? ', vzpomínka' : ''}</span></span><button class="b t" data-a="smaz-z-kap" data-id="${id}" data-q="timeline" data-n="${n}">Smazat</button></li>`).join('') || '<li class="s">Doplní se po první kontrole kapitoly.</li>'}</ul></details>
<details class="sek"${b.premise ? '' : ' open'}><summary>Kostra příběhu</summary><div class="in">
<p class="s">Tohle AI čte před každou kapitolou. Nemusíš vědět všechno hned.</p>${inp('kn.title', 'Název knihy')}
<div class="dva">${inp('kn.genre', 'Žánr', '', 'Současný román o vztazích')}${sel('kn.person', 'Kdo vypráví', [['', 'Zatím nevím'], 'hlavní postava v ich-formě', 'střídají se dvě postavy v ich-formě', 'střídá se víc postav v ich-formě', 'er-forma, vždy z hlavy jedné postavy'])}${sel('kn.tense', 'Čas', [['', 'Zatím nevím'], 'přítomný', 'minulý'])}${sel('kn.heat', 'Milostné scény', ['žádné', 'zavřené dveře, scéna skončí dřív', 'smyslné, ale bez explicitních detailů', 'otevřené, když to scéna potřebuje'])}${inp('kn.target', 'Cílový počet slov')}${inp('kn.audience', 'Pro koho je')}${inp('kn.mood', 'Atmosféra')}${inp('kn.author', 'Jméno na knize')}</div>${area('kn.intent', 'Co chceš knihou říct')}${area('kn.styl', 'Čím se tahle kniha liší od mého obvyklého stylu', 'Platí jen pro ni a má přednost před autorským otiskem.', 'Míň ironie, kratší věty, er-forma')}
${area('kn.premise', 'O čem to je', 'Dvě tři věty.')}${area('kn.want', 'Co hlavní postava chce')}${area('kn.obstacle', 'Co jí stojí v cestě')}${area('kn.stakes', 'Co ztratí, když to nevyjde', 'Bez tohohle čtenáři přestane záležet na tom, jak to dopadne.')}${area('kn.theme', 'O čem to je pod povrchem')}${area('kn.beat1', 'Co příběh rozjede')}${area('kn.beat2', 'Zlom uprostřed')}${area('kn.beat3', 'Nejhorší chvíle')}${area('kn.beat4', 'Konec')}
<div><button class="b" data-ai data-a="kostra">Navrhnout prázdná pole</button></div></div></details>
<section class="sek"><h2>Posudek celé knihy</h2><p class="s">AI přečte všechno, co je napsané, jako beta čtenářka a jako kritička. ${UCET ? 'Z limitu vezme nejvíc ze všech tlačítek.' : 'S klíčem je to nejdražší tlačítko v aplikaci.'}</p><div><button class="b" data-ai data-a="posudek-knihy">Nechat posoudit celou knihu</button></div>${posudekHtml(b.review)}</section></div>`;
  },

  hlas() {
    const v = S.voice, n = maHlas();
    const otazky = ['Vyprávěj, co se ti dneska nebo včera stalo. Jako kamarádce.', 'Popiš člověka, který tě fakt štve. Bez jména.', 'Jak jsi zažila nějaký trapas?', 'Vyprávěj o chvíli, kdy ti bylo smutno, a co jsi u toho dělala.', 'Vysvětli někomu, co děláš v práci, jako by o tom nevěděl vůbec nic.'];
    return `<div class="sloup"><h1>Autorský otisk</h1><p>AI se učí z toho, jak doopravdy mluvíš. Nejlepší je mluvit nahlas a neupravovat to. Hodí se i zkopírované zprávy, které jsi psala kamarádkám.</p>
<p><b>${cislo(n)} slov ukázek.</b> <span class="s">${n < 400 ? 'Pro první výsledek jich dej aspoň 400, líp 1 500.' : n < 1500 ? 'To už stačí. S 1 500 slovy to bude znít přesněji.' : 'To je dost, přidávej už jen to, co zní nejvíc jako ty.'}</span></p>
<article class="list">${v.samples.map((s, i) => `<div class="sek"><label class="p">${e(s.q || 'Ukázka')}<textarea data-b="vz.${s.id}.text">${e(s.text)}</textarea></label><div class="lista"><label class="roste"><select data-b="vz.${s.id}.typ" aria-label="Co je to za text"><option value="rec"${s.typ !== 'beletrie' ? ' selected' : ''}>Jak mluvím a píšu zprávy</option><option value="beletrie"${s.typ === 'beletrie' ? ' selected' : ''}>Moje próza, má největší váhu</option></select></label>${mik(`vz.${s.id}.text`)}<button class="b t zle" data-a="smaz-vzorek" data-id="${s.id}">Smazat ukázku</button></div></div>`).join('')}
<div class="sek"><h2>${v.samples.length ? 'Přidat další' : 'Vyber si, o čem budeš mluvit'}</h2><div class="lista">${otazky.filter(q => !v.samples.some(s => s.q === q)).map(q => `<button class="b" style="text-align:left" data-a="vzorek" data-q="${e(q)}">${e(q)}</button>`).join('')}<button class="b" data-a="vzorek" data-q="">Vložit vlastní text</button><button class="b" data-a="nova-konverzace">Nahrát screenshoty zpráv</button></div></div></article>
<section class="sek"><h2>Rozbor</h2><p class="s">AI z ukázek popíše, jak mluvíš. Přepiš, co nesedí.</p><div><button class="b${n >= 400 && !v.profile ? ' hl' : ''}" data-ai data-a="rozbor">Rozebrat můj hlas</button></div>${v.profile ? area('hl.profile', 'Jak mluvím') : ''}</section>
${profilHtml(v)}
<section class="sek"><h2>Která jsem víc já?</h2><p class="s">AI napíše totéž dvěma způsoby. Vybraná verze půjde mezi schválené formulace, ta druhá mezi odmítnuté.</p><div class="lista"><input id="tema" style="flex:1 1 12rem" value="Ráno ve frontě na kafe" aria-label="Námět zkoušky"><button class="b" data-ai data-a="zkouska">Napsat dvě verze</button></div>${zkouska ? `<p class="s">${e(txt(zkouska.rozdil))}</p>${['a', 'b'].map(k => `<div class="nalez"><p style="font:1.1rem/1.7 var(--kniha);white-space:pre-wrap">${e(zkouska[k])}</p><div><button class="b" data-a="vyber-verzi" data-q="${k}">Tahle</button></div></div>`).join('')}<div><button class="b t" data-a="vyber-verzi" data-q="">Ani jedna</button></div>` : ''}</section>
<section class="sek"><h2>Vyprávěcí techniky</h2><p class="s">Obecné postupy navíc. Tvůj profil a hlas mají vždycky přednost.</p>
${Object.entries(TECHNIKY).map(([k, t]) => sel(`te.${k}`, t.jmeno, [[0, 'Nic'], [1, 'Lehce'], [2, 'Hodně']], t.popis)).join('')}</section></div>`;
  },

  nastaveni() {
    const d = Nast.data, b = kniha();
    return `<div class="sloup"><h1>Nastavení</h1>
<section class="sek"><h2>Vzhled</h2>${sel('na.theme', 'Barvy', [['auto', 'Podle telefonu nebo počítače'], ['light', 'Světlé'], ['dark', 'Tmavé'], ['evening', 'Večerní, teplé']])}</section>
${UCET ? `<section class="sek"><h2>AI</h2>${sel('na.provider', 'Čím se píše', [['ucet', 'Claude z mého účtu'], ['rucne', 'Přes schránku']])}
${d.provider === 'ucet' ? `<p>Claude píše rovnou v appce. Čerpá to limit tvého Claude stejně jako chat a nic se neplatí zvlášť. Poprvé se tě zeptá na svolení.</p>${zas('na.preCheck', 'Zkontrolovat zadání před psaním', 'Zlomený kotník a patnáct kilometrů odhalí dřív, než z toho vznikne kapitola.')}${zas('na.autoCheck', 'Po napsání hned zkontrolovat a zapsat do osnovy', 'Když to vypneš, spustíš kontrolu tlačítkem.')}` : '<p>Appka připraví zadání, ty ho vložíš do chatu s Claude a odpověď vložíš zpátky.</p>'}</section>
<section class="sek"><h2>Kde je kniha uložená</h2>${Zaloha.zapnuta() ? '<p>Ve tvém účtu Claude a taky v tomhle zařízení. Když appku otevřeš jinde pod stejným účtem, kniha se načte sama.</p>' : '<p class="upoz">Účet teď není dostupný, takže se ukládá jen do tohohle zařízení. Stáhni si zálohu.</p>'}<p>Občas si stáhni i vlastní zálohu. Kdybys appku v Claude smazala, zmizí s ní i kniha.</p><div class="lista"><button class="b hl" data-a="zaloha">Stáhnout úplnou zálohu</button><button class="b" data-a="zaloha-mala">Stáhnout bez starších verzí</button><button class="b" data-a="obnova">Nahrát zálohu</button><input type="file" id="soubor" accept=".json,application/json" hidden></div>${Zaloha.zapnuta() ? '<div><button class="b" data-a="gh-uloz">Uložit do účtu teď</button></div>' : ''}</section>` : `<section class="sek"><h2>AI</h2>${sel('na.provider', 'Čím se píše', [['rucne', 'Bez klíče, přes schránku'], ['server', 'Claude přes můj server (nejbezpečnější)'], ['claude', 'Claude s klíčem v prohlížeči'], ['gemini', 'Google Gemini s vlastním klíčem']])}
${d.provider === 'rucne' ? '<p>Nic neplatíš navíc. Aplikace připraví zadání, ty ho vložíš do chatu s Claude a odpověď vložíš zpátky. Všechno funguje, jen je to o pár klepnutí delší a kontrola se po psaní nespustí sama.</p>' : ''}
${d.provider === 'server' ? `<p>Klíč ke Claude leží na tvém serveru u Cloudflare a do prohlížeče se nikdy nedostane. Tady je jen heslo k serveru, které jde kdykoli změnit. Jak server založit, je v návodu <a href="https://github.com/lucieannabartova-prog/psani-knihy/tree/main/server" target="_blank" rel="noopener">ve složce server</a>.</p>${inp('na.serverUrl', 'Adresa serveru', '', 'https://mezi-radky.jmeno.workers.dev')}<label class="p">Heslo k serveru<input type="password" data-b="na.serverHeslo" value="${e(d.serverHeslo)}" autocomplete="off"></label>` : ''}
${d.provider === 'claude' ? `<p>Klíč si vytvoříš na <a href="https://platform.claude.com/" target="_blank" rel="noopener">platform.claude.com</a>. Platí se podle spotřeby a zvlášť od předplatného Claude. Nastav si tam měsíční limit.</p><label class="p">Klíč k API<input type="password" data-b="na.claudeKey" value="${e(d.claudeKey)}" autocomplete="off" placeholder="sk-ant-"></label>` : ''}
${d.provider === 'claude' || d.provider === 'server' ? `<div class="dva">${sel('na.writeModel', 'Píše', [['claude-opus-5-6', 'Opus 5.6, nejlepší poměr'], ['claude-sonnet-5-6', 'Sonnet 5.6, poloviční cena'], ['claude-fable-5-2', 'Fable 5.2, dvojnásobná cena']])}${sel('na.checkModel', 'Kontroluje', [['claude-sonnet-5-6', 'Sonnet 5.6'], ['claude-opus-5-6', 'Opus 5.6, dvojnásobná cena'], ['claude-haiku-5-5', 'Haiku 5.5, nejlevnější']])}</div>${inp('na.limit', 'Měsíční limit v dolarech', 'Po dosažení se AI zastaví. Nula znamená bez limitu.')}<p class="s">Tenhle měsíc zhruba ${d.spent.toLocaleString('cs-CZ', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} dolaru. Přesné číslo je v konzoli.</p>` : ''}
${d.provider === 'gemini' ? `<p>Klíč si vytvoříš v <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studiu</a>. Má bezplatnou úroveň, ale Google podle svého ceníku smí texty z ní používat ke zlepšování svých produktů. U rukopisu si to rozmysli.</p><label class="p">Klíč k API<input type="password" data-b="na.geminiKey" value="${e(d.geminiKey)}" autocomplete="off"></label>${inp('na.geminiModel', 'Model')}` : ''}
${d.provider !== 'rucne' ? '' + zas('na.preCheck', 'Zkontrolovat zadání před psaním', 'Zlomený kotník a patnáct kilometrů odhalí dřív, než z toho vznikne kapitola.') + zas('na.autoCheck', 'Po napsání hned zkontrolovat a zapsat do osnovy', 'Když to vypneš, spustíš kontrolu tlačítkem.') : ''}</section>
<section class="sek"><h2>Přístupové údaje</h2>${sel('na.pamatovat', 'Klíče, tokeny a hesla', [['relace', 'Zapomenout po zavření aplikace'], ['trvale', 'Pamatovat v tomhle prohlížeči']])}
${d.pamatovat === 'trvale' ? '<p class="upoz">Uložené údaje si může přečíst každý, kdo se dostane k tvému odemčenému zařízení, škodlivé rozšíření prohlížeče a jakákoli další stránka na adrese lucieannabartova-prog.github.io. Nastav si u poskytovatele nízký měsíční limit.</p>' : '<p class="s">Po zavření je zadáš znovu. Bez tokenu se do té doby nezálohuje na GitHub.</p>'}
<p class="s">Údaje jdou jen té službě, ke které patří. V záloze ani ve snímcích nejsou.</p><div><button class="b zle" data-a="smaz-klice"${TAJNE.some(k => d[k]) ? '' : ' disabled'}>Smazat všechny přístupové údaje</button></div></section>
<section class="sek"><h2>Co se kam posílá</h2><p>Aplikace nemá vlastní server a nic nesdílí. Když použiješ AI, odejde jí to, co k úkolu potřebuje: ukázky tvého hlasu, karty postav, osnova a kapitola, u posudku knihy celý text. Jak s tím nakládá, určují podmínky té služby. Psaní, karty, osnova i stahování fungují i bez AI a bez internetu.</p></section>
<section class="sek"><h2>Záloha</h2><p>Kniha je uložená jen v tomhle prohlížeči. Když smažeš jeho data nebo ztratíš telefon, bez zálohy o ni přijdeš.</p><div class="lista"><button class="b hl" data-a="zaloha">Stáhnout úplnou zálohu</button><button class="b" data-a="zaloha-mala">Stáhnout bez starších verzí</button><button class="b" data-a="obnova">Nahrát zálohu</button><input type="file" id="soubor" accept=".json,application/json" hidden></div>
<details${d.ghRepo ? ' open' : ''}><summary>Automatická záloha na GitHub</summary><div class="in"><p>Minutu po poslední změně se kniha sama uloží do soukromého repozitáře. Na druhém zařízení ji odtud načteš.</p>
<ol><li>Na GitHubu založ <b>soukromý</b> repozitář, třeba kniha-zaloha.</li><li>V <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">nastavení tokenů</a> vytvoř token jen pro tenhle repozitář s právem Contents: Read and write.</li><li>Obojí vlož sem.</li></ol>
${inp('na.ghRepo', 'Repozitář', '', 'lucie/kniha-zaloha')}<label class="p">Token<input type="password" data-b="na.ghToken" value="${e(d.ghToken)}" autocomplete="off" placeholder="github_pat_"></label>
<div class="lista"><button class="b" data-a="gh-uloz">Zálohovat teď</button><button class="b" data-a="gh-nacti">Načíst z GitHubu</button></div>${zalohaStav && zalohaStav !== 'ok' && zalohaStav !== 'konflikt' ? `<p class="upoz">${e(zalohaStav)}</p>` : ''}</div></details></section>`}
${ochranaHtml()}
<section class="sek"><h2>Knihy</h2><ul class="radky">${S.books.map(x => `<li class="lista mezi"><span class="roste"><b>${e(x.title || 'Bez názvu')}</b>${x === b ? ' <span class="s">otevřená</span>' : ''}</span>${x === b ? '' : `<button class="b" data-a="kniha" data-id="${x.id}">Otevřít</button>`}${S.books.length > 1 ? `<button class="b t zle" data-a="smaz-knihu" data-id="${x.id}">Smazat</button>` : ''}</li>`).join('')}</ul><div><button class="b" data-a="nova-kniha">Nová kniha</button></div></section></div>`;
  },
};
const popisPole = k => (k === 'name' ? 'Jméno' : (POLE_POSTAVY.find(x => x[0] === k) || [])[1]);
function chatHtml(c) {
  const kdo = c.name.trim();
  return `<section class="sek"><h2>Poradit se o postavě${c.name.trim() ? ': ' + e(kdo) : ''}</h2>
${c.chat.length ? `<div class="chat" id="chat" tabindex="0" role="log" aria-label="Rozhovor o postavě">${c.chat.map((m, i) => `<div class="zpr ${m.kdo}"><p>${e(m.text)}</p>${m.navrh && m.navrh.length ? `<div class="navrh"><h3>${m.ulozeno ? 'Uloženo do karty' : 'Do karty'}</h3>${m.navrh.map(n => `<p><b>${e(popisPole(n.field))}:</b> ${e(n.value)}</p>${!m.ulozeno && c[n.field].trim() && c[n.field].trim() !== n.value ? `<p class="s">Teď tam je: ${e(c[n.field])}</p>` : ''}`).join('')}${m.ulozeno ? '' : `<div><button class="b hl" data-a="chat-uloz" data-n="${i}">Uložit do karty</button></div>`}</div>` : ''}</div>`).join('')}</div>` : `<p class="s">Vymýšlejte spolu, jak vypadá, co má za sebou nebo jak mluví. Na čem se shodnete, to se uloží do karty.</p><div class="lista">${['Jak by mohla ta postava vypadat?', 'Ptej se mě, ať na ni přijdeme spolu.', 'Co jí chybí, aby byla uvěřitelná?'].map(q => `<button class="b" data-ai data-a="chat-rychle" data-q="${q}">${q}</button>`).join('')}</div>`}
<label class="p"><span>Tvoje zpráva</span><textarea data-b="po.${c.id}.draft" placeholder="Chci, aby byla vysoká, ale nesnášela to">${e(c.draft)}</textarea></label>
<div class="lista"><button class="b hl" data-ai data-a="chat-posli">Poslat</button>${mik(`po.${c.id}.draft`)}${c.chat.length ? '<button class="b t zle" data-a="chat-smaz">Smazat rozhovor</button>' : ''}</div></section>`;
}
function ulozNavrh(c, m) {
  const zpet = m.navrh.map(n => [n.field, c[n.field]]);
  for (const n of m.navrh) c[n.field] = n.value;
  m.ulozeno = true; zmena(); kresli();
  hlas(`Uloženo do karty: ${m.navrh.map(n => popisPole(n.field)).join(', ')}.`, 10000, ['Vrátit', () => { for (const [k, v] of zpet) c[k] = v; m.ulozeno = false; zmena(); kresli(); }]);
}
async function posliChat(text) {
  const b = kniha(), c = b.characters.find(x => x.id === postavaId);
  text = (text || c.draft).trim();
  if (!text) return hlas('Nejdřív napiš, na co se chceš zeptat.');
  if (prace) return hlas('AI ještě pracuje na předchozí věci.');
  const moje = { kdo: 'ja', text };
  c.chat.push(moje); c.draft = ''; zmena(); kresli();
  const r = await ai(PROMPTY.postavaChat(b, c), { popis: 'Přemýšlím o postavě', json: true, psat: true });
  if (!r || !txt(r.reply).trim()) { // zpráva se nesmí ztratit
    c.chat = c.chat.filter(x => x !== moje); c.draft = c.draft || text; zmena(); kresli();
    if (r) hlas('Odpověď byla prázdná. Zkus to znovu.');
    return;
  }
  const navrh = seznam(r.proposal).map(n => ({ field: txt(n && n.field), value: txt(n && n.value).trim() })).filter(n => popisPole(n.field) && n.value && n.value !== c[n.field].trim());
  const m = { kdo: 'ai', text: txt(r.reply).trim(), navrh, ulozeno: false };
  c.chat.push(m);
  if (navrh.length && r.agreed === true) ulozNavrh(c, m); else { zmena(); kresli(); }
}
function konverzaceHtml() {
  const b = kniha(), zpet = '<div><button class="b t" data-a="talk-zpet">Zpátky na postavy</button></div>';
  const t = b.talks.find(x => x.id === talkId);
  if (!t) return `<div class="sloup">${zpet}<h1>Screenshoty konverzace</h1>
<section class="sek"><p>Vyber je v pořadí, jak šly za sebou. Najednou jich může být 12. Obrázky se nikam neukládají, zůstane jen přepis.</p>
<div><button class="b${fotky.length ? '' : ' hl'}" data-a="vyber-fotky">${fotky.length ? 'Přidat další' : 'Vybrat screenshoty'}</button><input type="file" id="fotky" accept="image/*" multiple hidden></div>
${fotky.length ? `<div class="fotky">${fotky.map((f, i) => `<figure><img src="data:image/jpeg;base64,${f}" alt="Screenshot ${i + 1}"><button class="b" data-a="zacerni" data-n="${i}">Začernit</button><button class="b" data-a="smaz-fotku" data-n="${i}" aria-label="Odebrat screenshot ${i + 1}">Odebrat</button></figure>`).join('')}</div>
<div class="upoz"><h3>Než je odešleš</h3><p>Na screenshotech bývají jména, fotky, čísla a zprávy lidí, kteří o tom nevědí. Začerni, co AI vidět nemusí.</p><div class="lista"><button class="b" data-a="zacerni-horu">Začernit horní pruh se jménem na všech</button></div><label class="zas"><input type="checkbox" id="anonym" checked><span>Skutečná jména v přepisu nahradit vymyšlenými</span></label></div>
<div class="dva"><label class="p">Moje zprávy jsou<select id="strana"><option value="vpravo">Vpravo</option><option value="vlevo">Vlevo</option></select></label><label class="p">Jméno druhého člověka<input id="kdo" placeholder="Nemusí být"></label></div>
<div><button class="b hl" data-ai data-a="precti-fotky">Přečíst konverzaci</button></div>` : ''}
<p class="s">Screenshoty uvidí AI, kterou máš nastavenou. Lidé o tom, že jsou předlohou, nejspíš nevědí, proto postavy dostanou jiné jméno. Než knihu někomu ukážeš, změň i to, podle čeho by se poznali.</p></section></div>`;
  const moje = zpravyOd(t.text, 'Já');
  const lide = prepisJmena(t.text).filter(x => x !== 'Já');
  return `<div class="sloup">${zpet}<article class="list"><input class="nadpis" data-b="ro.${t.id}.title" value="${e(t.title)}" placeholder="Konverzace" aria-label="Název konverzace">
<label class="p">Přepis<small>Zkontroluj ho. Každá zpráva začíná jménem a dvojtečkou, tvoje jsou „Já“.</small><textarea data-b="ro.${t.id}.text">${e(t.text)}</textarea></label></article>
<section class="sek"><h2>Můj hlas</h2>${moje ? `<p>${cislo(slova(moje).length)} slov jsi napsala ty.</p><div><button class="b" data-a="talk-hlas"${t.voiced ? ' disabled' : ''}>${t.voiced ? 'Už je v ukázkách' : 'Přidat moje zprávy do mého hlasu'}</button></div>` : '<p class="s">V přepisu nejsou žádné zprávy označené „Já“.</p>'}</section>
<section class="sek"><h2>Lidé</h2>${lide.map(n => { const p = t.people.find(x => stejneJmeno(x.name, n)) || {}, c = b.characters.find(x => x.id === (t.linked || {})[n]); return `<div class="nalez"><h3>${e(n)}</h3>${p.speech ? `<p>${e(p.speech)}</p>` : ''}${p.traits ? `<p>${e(p.traits)}</p>` : ''}${c ? `<div><button class="b" data-a="postava" data-id="${c.id}">Otevřít kartu ${e(c.name)}</button></div>` : `<div class="lista"><label class="roste"><select data-a="nic" aria-label="Do které karty" id="do-${e(n)}"><option value="">Nová postava${p.fictional_name ? ': ' + e(p.fictional_name) : ''}</option>${b.characters.map(x => `<option value="${x.id}">Doplnit do karty: ${e(x.name || 'Beze jména')}</option>`).join('')}</select></label><button class="b" data-a="talk-postava" data-q="${e(n)}">Použít jako postavu</button></div>`}</div>`; }).join('')}</section>
<section class="sek"><h2>Děj</h2>${area(`ro.${t.id}.story`, 'O co mezi nimi jde')}<div><button class="b" data-a="talk-kapitola">Udělat z toho kapitolu</button></div></section>
<div><button class="b t zle" data-a="smaz-talk">Smazat konverzaci</button></div></div>`;
}
let zkouska = null, vyber = [0, 0];
const pocty = t => `${cislo(slova(t).length)} slov, ${normostrany(t).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} normostrany`;

const IK = { psani: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13 7l4 4"/>', postavy: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6"/><path d="M15.500 5a3.500 3.500 0 010 6.500M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>', osnova: '<path d="M9 5h11M9 12h11M9 19h11"/><path d="M4 5h.01M4 12h.01M4 19h.01"/>', hlas: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>', napady: '<path d="M9 18h6M10 21h4M8.500 14.500a6 6 0 117 0c-.6.5-1 1.200-1 2v.5h-5v-.5c0-.8-.4-1.500-1-2z"/>', vice: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>', nastaveni: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>' };
const TITULY = { psani: 'Psaní', postavy: 'Postavy', osnova: 'Osnova', napady: 'Nápady', vztahy: 'Vztahy', linky: 'Dějové linky', znalosti: 'Kdo co ví', svet: 'Svět knihy', krivky: 'Křivky příběhu', hlas: 'Autorský otisk', studio: 'AI studio', rada: 'Redakční rada', kdyby: 'Co kdyby?', vydani: 'Vydání', nastaveni: 'Nastavení', vice: 'Více' };
const DOLE = ['psani', 'postavy', 'osnova', 'napady', 'vice'];
function kresliNav() {
  const b = kniha();
  NAV.innerHTML = `<div class="znacka">${e(b.title || 'Moje kniha')}</div><div class="ulozeni" id="ulozeni" role="status"></div>` + Object.keys(TITULY).map(k => `<button data-a="jdi" data-t="${k}" class="${k === 'vice' ? 'jenmob' : DOLE.includes(k) ? '' : 'jenpc'}"${T === k || (k === 'vice' && !DOLE.includes(T)) ? ' aria-current="page"' : ''}>${IK[k] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${IK[k]}</svg>` : ''}${TITULY[k]}</button>${k === 'psani' ? `<div class="kap">${b.chapters.map(c => `<button draggable="true" data-a="otevri-kap" data-id="${c.id}"${T === 'psani' && c === kap() ? ' aria-current="page"' : ''}>${e(nazev(b, c))}</button>`).join('')}<button data-a="nova-kap">+ Nová kapitola</button></div>` : ''}`).join('');
}
function vyska(t) { if (CSS.supports('field-sizing', 'content')) return; const y = scrollY; t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; scrollTo(0, y); }
function kresli() {
  document.documentElement.dataset.theme = Nast.data.theme; if (T !== 'psani') document.body.classList.remove('klid');
  if (rec) { const r = rec; rec = null; r.stop(); }
  const y = scrollY, otevrene = [...V.querySelectorAll('details')].map(d => [d.querySelector('summary').textContent.replace(/\s*\(\d+\)$/, ''), d.open]);
  const delka = (document.getElementById('delka') || {}).value;
  V.innerHTML = OBR[T]();
  if (V.dataset.t === T) V.querySelectorAll('details').forEach(d => { const o = otevrene.find(x => x[0] === d.querySelector('summary').textContent.replace(/\s*\(\d+\)$/, '')); if (o) d.open = o[1]; });
  if (delka && document.getElementById('delka')) document.getElementById('delka').value = delka;
  V.dataset.t = T;
  V.querySelectorAll('textarea').forEach(vyska);
  V.querySelectorAll('.chat').forEach(x => { x.scrollTop = x.scrollHeight; });
  kresliNav(); kresliUlozeni(); zamkni(); scrollTo(0, y);
}
function jdi(t) { if (t === 'nastaveni') nactiSnimky(); T = t; if (t !== 'postavy') postavaId = null; talkId = null; kresli(); scrollTo(0, 0); }

function skoc(uryvek, od) {
  const t = document.getElementById('text'), m = od == null ? najdi(t.value, uryvek) : [od, od + uryvek.length];
  if (!m) return hlas('Tohle místo už v textu není.');
  const z = document.createElement('div'), cs = getComputedStyle(t);
  z.style.cssText = `position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;width:${t.clientWidth}px;font:${cs.font};line-height:${cs.lineHeight}`;
  z.textContent = t.value.slice(0, m[0]); document.body.append(z); const h = z.offsetHeight; z.remove();
  t.focus({ preventScroll: true }); t.setSelectionRange(...m); vyber = m;
  scrollTo({ top: t.getBoundingClientRect().top + scrollY + h - innerHeight / 3, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
const posun = d => { const b = kniha(), i = b.chapters.indexOf(kap()); const [c] = b.chapters.splice(i, 1); b.chapters.splice(i + d, 0, c); chId = c.id; zmena(); kresli(); };
function novaKap(o = {}, za) { const b = kniha(), c = { ...novaKapitola(), ...o }; b.chapters.splice(za == null ? b.chapters.length : za + 1, 0, c); if (!c.title) c.title = `${b.chapters.indexOf(c) + 1}. kapitola`; chId = c.id; zmena(); jdi('psani'); }

const AKCE = {
  jdi: d => jdi(d.t),
  'navrh-ber': d => (prace ? hlas('AI ještě pracuje.') : prijmiNavrh(kap(), d.q)),
  'navrh-zahod': () => { const c = kap(); doKose('navrh', c.navrh, { kapitola: c.id }); c.navrh = null; zmena(); kresli(); },
  'navrh-porovnej': () => { const c = kap(); okno({ nadpis: 'Tvůj text a návrh', telo: `<p class="s"><del>Přeškrtnuté</del> je jen u tebe, <ins>podtržené</ins> jen v návrhu.</p><div class="rozdil">${rozdil(c.text, document.getElementById('nav-text').value)}</div>`, akce: [['', 'Zavřít', 't']] }); },
  'z-kose': d => zKose(d.id),
  natrvalo: async d => { if (!await potvrd('Smazat natrvalo?', 'Tohle už vrátit nepůjde.', 'Smazat natrvalo')) return; S.kos = S.kos.filter(x => x.id !== d.id); zmena(); kresli(); },
  vysyp: async () => { if (!await potvrd('Vysypat koš?', `Natrvalo zmizí všechno, co v něm je (${S.kos.length}).`, 'Vysypat')) return; const ids = S.kos.flatMap(x => x.typ === 'kapitola' ? [x.data.id] : x.typ === 'kniha' ? x.data.chapters.map(c => c.id) : []); S.kos = []; zmena(); await uloz(); for (const i of ids) await Uloziste.smaz('verze:' + i).catch(() => {}); kresli(); },
  'snimek-ted': async () => { await snimek('udělaný ručně'); await nactiSnimky(); hlas('Snímek je uložený.'); },
  'snimek-obnov': async d => { if (prace) return hlas('Nejdřív nech AI dokončit práci.'); const x = await DB.get(d.q); if (!x || !await potvrd('Vrátit se k tomuhle snímku?', `Celá aplikace bude vypadat jako ${cas(x.at)}. Současný stav se předtím uloží jako další snímek.`, 'Vrátit se')) return; await nahradStav(x.stav, 'před návratem ke snímku'); await nactiSnimky(); hlas('Jsi zpátky u snímku.'); },
  'smaz-klice': async () => { if (!await potvrd('Smazat přístupové údaje?', 'Zmizí z tohohle prohlížeče. Kdyby je mohl mít někdo jiný, zruš je i u poskytovatele.', 'Smazat')) return; for (const k of TAJNE) Nast.data[k] = ''; Nast.save(); kresli(); hlas('Přístupové údaje jsou smazané.'); },
  stop: () => prace && prace.ctl.abort(),
  'hlaska-akce': () => { const f = hlaska && hlaska.akce[1]; hlaska = null; kresliStav(); f && f(); },
  'nova-kap': () => novaKap(),
  'otevri-kap': d => { chId = d.id; jdi('psani'); },
  napis: () => napis(false), pripis: () => napis(true), kontrola: () => zkontroluj(),
  prepis: prepisVyber,
  async 'do-hlasu'() {
    const t = kap().text.slice(...vyber).trim(); if (!t) return hlas('Nejdřív v textu označ úsek, který zní jako ty.');
    const v = await okno({ nadpis: 'Kdo to napsal?', telo: `<p class="cit">${e(t.length > 200 ? t.slice(0, 200) + '…' : t)}</p><p class="s">AI se smí učit tvůj hlas jen z toho, co je opravdu tvoje. Jinak by se učila sama od sebe.</p>`, akce: [['ja', 'Napsala jsem to já', 'hl'], ['ai', 'AI, ale takhle bych to řekla'], ['', 'Zrušit', 't']] });
    if (v === 'ja') S.voice.samples.push({ id: uid(), q: 'Z knihy', text: t, typ: 'beletrie' }); else if (v === 'ai') S.voice.examples.push({ id: uid(), good: t, bad: '' }); else return;
    zmena(); hlas(v === 'ja' ? 'Přidáno mezi tvoje texty.' : 'Přidáno mezi schválené formulace.');
  },
  diktuj: (d, b) => diktuj(b, d.c),
  oprav: d => opravNalez(d.id),
  schvalne: d => { kap().findings.find(f => f.id === d.id).status = 'ok'; zmena(); kresli(); },
  hlidat: d => { kap().findings.find(f => f.id === d.id).status = 'open'; zmena(); kresli(); },
  skoc: d => skoc(kap().findings.find(f => f.id === d.id).quote),
  'skoc-text': d => skoc(d.q),
  verze: d => { const c = kap(), v = c.versions[+d.n].text; if (prace) return hlas('Nejdřív nech AI dokončit práci.'); verze(c, 'před vrácením'); c.text = v; zmena(); kresli(); hlas('Starší verze je zpátky.'); },
  'kap-nahoru': () => posun(-1), 'kap-dolu': () => posun(1),
  async 'smaz-kap'() { const b = kniha(), c = kap(); if (prace) return hlas('Nejdřív nech AI dokončit práci.'); if ((c.text.trim() || c.brief.trim()) && !await potvrd(`Smazat „${nazev(b, c)}“?`, 'Přesune se do koše i se staršími verzemi.', 'Smazat')) return; doKose('kapitola', c, { kde: b.chapters.indexOf(c), nitky: b.threads.filter(t => t.opened === c.id) }); b.chapters = b.chapters.filter(x => x !== c); if (!b.chapters.length) b.chapters.push(novaKapitola('1. kapitola')); b.threads = b.threads.filter(t => t.opened !== c.id); b.threads.forEach(t => { if (t.closed === c.id) t.closed = ''; }); chId = null; zmena(); kresli(); },
  async vetve() { const b = kniha(), c = kap(); if (!c.text.trim() && !c.brief.trim()) return hlas('Nejdřív něco napiš, ať je z čeho pokračovat.'); const r = await ai(PROMPTY.vetve(b, S.voice, c), { popis: 'Vymýšlím, kam to může jít', json: true, psat: true }); if (r) { c.branches = seznam(r.branches).filter(x => x && txt(x.brief)); zmena(); kresli(); } },
  'vezmi-vetev': d => { const b = kniha(), c = kap(), v = c.branches[+d.n]; novaKap({ title: txt(v.title), brief: txt(v.brief) }, b.chapters.indexOf(c)); },
  async posudek() { const b = kniha(), c = kap(); if (!c.text.trim()) return hlas('Kapitola je zatím prázdná.'); const r = await ai(PROMPTY.posudek(b, S.voice, c), { popis: 'Čtu kapitolu jako čtenářka a kritička', json: true }); if (r) { c.review = r; zmena(); kresli(); } },
  async 'posudek-knihy'() { const b = kniha(); if (!b.chapters.some(c => c.text.trim())) return hlas('Zatím není co číst.'); const r = await ai(PROMPTY.posudek(b, S.voice, null), { popis: 'Čtu celou knihu', json: true }); if (r) { b.review = r; zmena(); kresli(); } },
  async kostra() { const b = kniha(); if (!b.premise.trim()) return hlas('Nejdřív napiš, o čem to je.'); const r = await ai(PROMPTY.kostra(b, S.voice), { popis: 'Stavím kostru příběhu', json: true }); if (!r) return; for (const k of ['want', 'obstacle', 'stakes', 'theme', 'beat1', 'beat2', 'beat3', 'beat4']) if (!b[k].trim()) b[k] = txt(r[k]); zmena(); kresli(); },
  'nova-postava': () => { const c = novaPostava(); kniha().characters.push(c); T = 'postavy'; talkId = null; postavaId = c.id; zmena(); kresli(); scrollTo(0, 0); V.querySelector('.nadpis').focus(); },
  'chat-posli': () => posliChat(),
  'chat-rychle': d => posliChat(d.q),
  'chat-uloz': d => { const c = kniha().characters.find(x => x.id === postavaId); ulozNavrh(c, c.chat[+d.n]); },
  async 'chat-smaz'() { const c = kniha().characters.find(x => x.id === postavaId); if (prace) return hlas('Nejdřív nech AI dokončit práci.'); if (!await potvrd('Smazat rozhovor?', 'Co je uložené v kartě, v ní zůstane.', 'Smazat')) return; c.chat = []; zmena(); kresli(); },
  'nova-konverzace': () => { T = 'postavy'; postavaId = null; talkId = 'nova'; kresli(); scrollTo(0, 0); },
  konverzace: d => { talkId = d.id; kresli(); scrollTo(0, 0); },
  'talk-zpet': () => { talkId = null; fotky = []; kresli(); },
  'vyber-fotky': () => document.getElementById('fotky').click(),
  zacerni: d => zacerni(+d.n),
  'zacerni-horu': () => zacerniHoru(),
  'smaz-fotku': d => { fotky.splice(+d.n, 1); kresli(); },
  async 'precti-fotky'() {
    const anonym = document.getElementById('anonym').checked, b = kniha(), p = { ...PROMPTY.screenshoty({ strana: document.getElementById('strana').value, jmeno: document.getElementById('kdo').value.trim() }), images: fotky };
    const r = await ai(p, { popis: 'Čtu konverzaci ze screenshotů', json: true });
    if (!r) return;
    const text = seznam(r.messages).filter(m => m && txt(m.text)).map(m => `${txt(m.who).replace(/:/g, '') || 'Druhý člověk'}: ${txt(m.text)}`).join('\n');
    if (!text) return hlas('Na obrázcích se nenašly žádné zprávy. Zkus ostřejší nebo míň oříznuté screenshoty.', 8000);
    const t = { id: uid(), title: txt(r.title), text, story: txt(r.story), linked: {}, voiced: false, people: seznam(r.people).map(x => ({ name: txt(x.name), fictional_name: txt(x.fictional_name), speech: txt(x.speech), traits: txt(x.traits), relation: txt(x.relation) })) };
    if (anonym) for (const x of t.people) if (x.name && x.fictional_name && !stejneJmeno(x.name, x.fictional_name)) {
      const cele = x.name, kusy = [cele, ...cele.split(/\s+/).filter(k => k.length > 2)], nahrad = s => kusy.reduce((q, k) => q.replace(new RegExp(`(?<![\\p{L}])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'giu'), x.fictional_name), s);
      t.text = nahrad(t.text); t.title = nahrad(t.title); t.story = nahrad(t.story); for (const y of t.people) for (const k of ['speech', 'traits', 'relation']) y[k] = nahrad(y[k]); x.name = x.fictional_name;
    }
    b.talks.push(t); fotky = []; talkId = t.id; T = 'postavy'; zmena(); kresli(); scrollTo(0, 0);
  },
  'talk-hlas': () => { const t = kniha().talks.find(x => x.id === talkId); S.voice.samples.push({ id: uid(), q: `Moje zprávy: ${t.title || 'konverzace'}`, text: zpravyOd(t.text, 'Já') }); t.voiced = true; zmena(); kresli(); hlas('Tvoje zprávy jsou v ukázkách hlasu.'); },
  'talk-postava': d => {
    const b = kniha(), t = b.talks.find(x => x.id === talkId), p = t.people.find(x => stejneJmeno(x.name, d.q)) || {};
    let c = b.characters.find(x => x.id === document.getElementById('do-' + d.q).value);
    if (!c) { c = novaPostava({ name: p.fictional_name || '' }); b.characters.push(c); }
    const pridej = (k, v) => { if (v) c[k] = [c[k], v].filter(Boolean).join('\n'); };
    pridej('speech', p.speech); pridej('traits', p.traits); pridej('relations', p.relation); pridej('sample', zpravyOd(t.text, d.q).slice(0, 3000));
    t.linked = { ...t.linked, [d.q]: c.id }; talkId = null; postavaId = c.id; zmena(); kresli(); scrollTo(0, 0);
    hlas(c.name ? 'Karta je připravená. Projdi ji a doplň, co chybí.' : 'Vymysli postavě jméno a doplň, co chybí.', 7000);
  },
  'talk-kapitola': () => { const t = kniha().talks.find(x => x.id === talkId); if (!t.story.trim()) return hlas('Nejdřív napiš, o co mezi nimi jde.'); novaKap({ title: t.title, brief: t.story }); },
  async 'smaz-talk'() { const b = kniha(); if (!await potvrd('Smazat konverzaci?', 'Přepis půjde do koše. Postavy a ukázky hlasu, které z něj vznikly, zůstanou.', 'Smazat')) return; doKose('konverzace', b.talks.find(x => x.id === talkId)); b.talks = b.talks.filter(x => x.id !== talkId); talkId = null; zmena(); kresli(); },
  postava: d => { talkId = null; postavaId = d.id; kresli(); scrollTo(0, 0); },
  'postavy-zpet': () => { const b = kniha(); b.characters = b.characters.filter(c => c.name.trim() || c.chat.length || c.draft.trim() || POLE_POSTAVY.some(([k]) => c[k].trim())); postavaId = null; zmena(); kresli(); },
  async 'smaz-postavu'() { const b = kniha(), c = b.characters.find(x => x.id === postavaId); if (!await potvrd(`Smazat kartu „${c.name || 'Beze jména'}“?`, 'Karta půjde do koše. Z textu kapitol postava nezmizí, jen se přestane hlídat.', 'Smazat')) return; doKose('postava', c); b.characters = b.characters.filter(x => x !== c); postavaId = null; zmena(); kresli(); },
  prijmi: d => { const b = kniha(), { id, ...c } = b.suggested.find(x => x.id === d.id); b.suggested = b.suggested.filter(x => x.id !== id); const n = novaPostava(c); b.characters.push(n); svaz(b); postavaId = n.id; zmena(); kresli(); scrollTo(0, 0); },
  odmitni: d => { const b = kniha(); b.suggested = b.suggested.filter(x => x.id !== d.id); zmena(); kresli(); },
  nitka: (d, el) => { kniha().threads.find(t => t.id === d.id).closed = el.checked ? 'rucne' : ''; zmena(); kresli(); },
  'smaz-nitku': d => { const b = kniha(); b.threads = b.threads.filter(t => t.id !== d.id); zmena(); kresli(); },
  'smaz-vi': d => { kniha().known.splice(+d.n, 1); zmena(); kresli(); },
  vzorek: d => { const s = { id: uid(), q: d.q, text: '' }; S.voice.samples.push(s); zmena(); kresli(); V.querySelector(`[data-b="vz.${s.id}.text"]`).focus(); },
  'smaz-vzorek': async d => { const s = S.voice.samples.find(x => x.id === d.id); if (s.text.trim() && !await potvrd('Smazat ukázku?', 'AI z ní přestane vycházet.', 'Smazat')) return; if (s.text.trim()) doKose('ukazka', s); S.voice.samples = S.voice.samples.filter(x => x !== s); zmena(); kresli(); },
  async rozbor() { if (maHlas() < 100) return hlas('Na rozbor je potřeba aspoň 100 slov ukázek.'); const r = await ai(PROMPTY.rozborHlasu(S.voice), { popis: 'Poslouchám, jak mluvíš' }); if (r) { S.voice.profile = r; zmena(); kresli(); } },
  async zkouska() { const r = await ai(PROMPTY.zkouskaHlasu(S.voice, document.getElementById('tema').value), { popis: 'Zkouším psát jako ty', psat: true, json: true }); if (r && txt(r.a) && txt(r.b)) { zkouska = r; if (T === 'hlas') kresli(); } },
  docx: () => stahni(jmenoSouboru(kniha().title) + '.docx', docx(kniha())),
  txt: () => { const b = kniha(); stahni(jmenoSouboru(b.title) + '.txt', new Blob([b.title + '\n\n' + b.chapters.filter(c => c.text.trim()).map(c => nazev(b, c) + '\n\n' + c.text).join('\n\n\n')], { type: 'text/plain;charset=utf-8' })); },
  zaloha: () => stahni(`zaloha-knihy-${new Date().toISOString().slice(0, 10)}.json`, new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })),
  'zaloha-mala': () => stahni(`zaloha-knihy-bez-historie-${new Date().toISOString().slice(0, 10)}.json`, new Blob([JSON.stringify(proZalohu(S, true), null, 1)], { type: 'application/json' })),
  obnova: () => document.getElementById('soubor').click(),
  'gh-uloz': () => (Zaloha.zapnuta() ? zalohuj(false, true) : hlas('Vyplň repozitář ve tvaru jméno/repozitář a token.')),
  async 'gh-nacti'() { if (!Zaloha.zapnuta()) return hlas('Vyplň repozitář ve tvaru jméno/repozitář a token.'); if (prace) return hlas('Nejdřív nech AI dokončit práci.'); if (await potvrd('Načíst knihu z GitHubu?', 'Nahradí, co je teď v tomhle prohlížeči. Současný stav se předtím uloží do snímků.', 'Načíst')) await obnovZGitHubu(); },
  kniha: d => { if (prace) return hlas('Nejdřív nech AI dokončit práci.'); talkId = null; S.current = d.id; chId = null; zmena(); kresli(); },
  'nova-kniha': () => { if (prace) return hlas('Nejdřív nech AI dokončit práci.'); const b = novaKniha(`Kniha ${S.books.length + 1}`); S.books.push(b); S.current = b.id; chId = null; zmena(); jdi('osnova'); },
  async 'smaz-knihu'(d) { if (prace) return hlas('Nejdřív nech AI dokončit práci.'); const b = S.books.find(x => x.id === d.id); if (!await potvrd(`Smazat knihu „${b.title}“?`, 'Kniha se vším všudy půjde do koše.', 'Smazat')) return; doKose('kniha', b); S.books = S.books.filter(x => x !== b); if (S.current === b.id) S.current = S.books[0].id; chId = null; zmena(); kresli(); },
};

document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b && !b.disabled && b.tagName !== 'SELECT' && AKCE[b.dataset.a]) AKCE[b.dataset.a](b.dataset, b); });
document.addEventListener('input', ev => {
  const t = ev.target, c = t.dataset && t.dataset.b;
  if (!c) return;
  const [o, k, r] = cil(c);
  if (!o) return;
  if (c === 'ch.text') prubeznaVerze(o, t.value);
  // co autorka napíše sama, to další kontrola nepřepíše
  if (r === 'kp' && OSNOVA_POLE.includes(k)) { if (t.value.trim()) o.rucne[k] = true; else delete o.rucne[k]; }
  if (r === 'sc') { if (t.value.trim()) o.r[k] = true; else delete o.r[k]; }
  if (r === 're') o.rucne = true;
  if (r === 'cu') { const q = kniha().chapters.find(x => x.curve === o); if (t.value === '') delete q.curveR[k]; else q.curveR[k] = true; }
  if (r === 'fa') { o.rucne = true; if (k === 'ctenar') o.ctenarR = true; }
  if (r === 'po' && k === 'name') { if (t.dataset.puvodni == null) t.dataset.puvodni = o.name; prejmenuj(kniha(), o, t.value); return zmena(); }
  if (r === 'hl' && PROFIL.includes(k)) zalohaProfilu('ruční úprava', true);
  o[k] = t.type === 'checkbox' ? t.checked : r === 'cu' ? (t.value === '' ? '' : Math.max(0, Math.min(10, Math.round(+t.value) || 0))) : k === 'target' ? parseInt(t.value.replace(/\D/g, ''), 10) || 0 : [...TAJNE, 'ghRepo', 'serverUrl'].includes(k) ? t.value.trim() : t.value;
  if (t.tagName === 'TEXTAREA') vyska(t);
  if (c === 'ch.text') { document.getElementById('pocty').textContent = pocty(t.value); }
  if (r === 'na') { if (k === 'ghRepo') Nast.data.ghSha = ''; Nast.save(); if (k === 'provider' || k === 'theme' || k === 'pamatovat') kresli(); kresliUlozeni(); } else zmena();
  if (c === 'ch.title' || c === 'kn.title') kresliNav();
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.dataset.a === 'vyber-kap') { chId = t.value; kresli(); }
  if (/^po\..*\.name$/.test(t.dataset.b || '') && t.dataset.puvodni != null) { // dokončené přejmenování
    const b = kniha(), c = b.characters.find(x => x.id === postavaId), s = t.dataset.puvodni.trim(); delete t.dataset.puvodni;
    if (c && s && !stejneJmeno(s, c.name)) { if (!c.byvala.some(x => stejneJmeno(x, s))) c.byvala.push(s); svaz(b); zmena(); if (b.chapters.some(k => k.text.includes(s))) hlas(`Vztahy a historie zůstaly. V textu je pořád „${s}“, změníš ho přes Najít a nahradit.`, 9000); } else if (c) { svaz(b); zmena(); }
  }
  if (t.id === 'fotky' && t.files.length) {
    const vse = [...t.files], volno = 12 - fotky.length; let spatne = 0;
    for (const f of vse.slice(0, volno)) try { fotky.push(await zmensi(f)); } catch { spatne++; }
    kresli();
    if (spatne) hlas('Některé obrázky nejdou otevřít. Zkus je uložit jako JPG nebo PNG.', 7000); else if (vse.length > volno) hlas('Najednou jich může být nejvýš 12, zbytek nahraj zvlášť.', 7000);
  }
  if (t.id === 'soubor' && t.files[0]) {
    try { const n = doplnStav(JSON.parse(await t.files[0].text())); if (prace) return hlas('Nejdřív nech AI dokončit práci.'); if (!await potvrd('Nahrát zálohu?', 'Nahradí, co je teď v tomhle prohlížeči. Současný stav se předtím uloží do snímků v Nastavení.', 'Nahrát')) return; await nahradStav(n, 'před nahráním zálohy'); hlas('Záloha je nahraná. Předchozí stav najdeš ve snímcích.', 7000); } catch { hlas('Tenhle soubor není záloha z téhle aplikace.'); } finally { t.value = ''; }
  }
});
document.addEventListener('submit', ev => {
  const f = ev.target.dataset.f; if (!f) return; ev.preventDefault();
  if (f !== 'nitka' && f !== 'vi') return; // ostatní formuláře obsluhují jejich obrazovky
  const x = ev.target.x.value.trim(); if (!x) return;
  if (f === 'nitka') kniha().threads.push({ id: uid(), what: x, opened: '', closed: '' }); else kniha().known.push({ term: x, how: ev.target.y.value.trim() });
  zmena(); kresli();
});
document.addEventListener('selectionchange', () => { const t = document.getElementById('text'); if (t && document.activeElement === t) vyber = [t.selectionStart, t.selectionEnd]; });
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { denik(); if (UCET && Zaloha.zapnuta() && S.rev !== Nast.data.ghRev && zalohaStav !== 'konflikt') return zalohuj(); return uloz(); }
  if (bezUloziste || neaktivni) return;
  const v = await DB.get('vlastnik').catch(() => OKNO); if (v && v !== OKNO) ztratOkno();
});
addEventListener('pagehide', () => { denik(); uloz(); });
addEventListener('beforeunload', ev => { denik(); if (prace || chybaUlozeni) ev.preventDefault(); });

(async () => {
  await 0; // nejdřív se načte rozsireni.js
  Nast.load();
  try { await DB.open(); } catch { bezUloziste = true; }
  if (!bezUloziste) try {
    await zaberOkno(); const s = await Uloziste.nacti(); if (s) S = s; S.v = 2;
    if (s) { ulozeno = false; await uloz(); }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    denniSnimek().catch(() => {});
  } catch (x) { chybaUlozeni = true; console.error(x); }
  if (UCET) { // na novém zařízení nejdřív počkat na knihu z účtu
    if (!S.rev) { document.getElementById('v').innerHTML = '<p style="padding:2rem 1rem">Načítám tvou knihu…</p>'; await Promise.race([sladZalohu(), new Promise(r => setTimeout(r, 12000))]); kresli(); } else { kresli(); sladZalohu(); }
    return;
  }
  kresli();
  if (bezUloziste) hlas('Tohle je jen náhled, nic se neuloží. Pro psaní otevři aplikaci na její adrese.', 12000);
  await sladZalohu();
})();
async function sladZalohu() { // jiné zařízení mohlo psát
  await uPripoj; kresliUlozeni();
  if (Zaloha.zapnuta()) try {
    const sha = await Zaloha.vzdalene();
    // prohlížeč mohl místní data smazat: prázdná kniha nesmí přepsat tu uloženou
    if (sha && (sha !== Nast.data.ghSha || S.rev < Nast.data.ghRev)) { if (S.rev === Nast.data.ghRev || !S.rev) await obnovZGitHubu(); else { zalohaStav = 'konflikt'; kresliUlozeni(); resKonflikt(); } } else if (S.rev !== Nast.data.ghRev) zalohuj();
  } catch { /* offline: zkusí se to při další záloze */ if (UCET) { clearTimeout(zalohaCas); zalohaCas = setTimeout(sladZalohu, 30000); } }
}
