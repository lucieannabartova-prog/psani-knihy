// Paměť knihy: stálé identifikátory, scény, kdo co ví, psychologie postav, dopady změn, vyhledávání.

// ---------- postavy podle identifikátoru ----------
function kdoJe(b, jmeno) { // jméno, přezdívka, dřívější jméno, nakonec jednoznačné křestní
  const n = (jmeno || '').trim(); if (!n) return null;
  const cs = b.characters, dalsi = c => [...(c.nick || '').split(/[,;]/), ...(c.byvala || [])];
  const k = cs.find(c => stejneJmeno(c.name, n)) || cs.find(c => dalsi(c).some(x => stejneJmeno(x, n)));
  if (k) return k;
  const m = cs.filter(c => { const a = (c.name || '').toLowerCase().split(/\s+/), z = n.toLowerCase().split(/\s+/); return a[0] && a[0] === z[0] && (a.length === 1 || z.length === 1); });
  return m.length === 1 ? m[0] : null;
}
function svaz(b) { // doplní identifikátory tam, kde chybí; hotové nemění
  for (const ch of b.chapters) {
    for (const r of ch.rels) for (const [j, i] of [['from', 'fromId'], ['to', 'toId']]) if (!r[i]) { const c = kdoJe(b, r[j]); if (c) { r[i] = c.id; r[j] = c.name; } }
    for (const s of ch.states) if (!s.kdo) { const c = kdoJe(b, s.name); if (c) { s.kdo = c.id; s.name = c.name; } }
  }
}
function prejmenuj(b, c, nove) { // vztahy, stavy i historie jdou s postavou
  const stare = c.name.trim();
  c.name = nove;
  for (const ch of b.chapters) {
    for (const r of ch.rels) { if (r.fromId === c.id) r.from = nove; if (r.toId === c.id) r.to = nove; }
    for (const s of ch.states) if (s.kdo === c.id) s.name = nove;
  }
  return stare;
}
const jePostava = (s, c) => (s.kdo ? s.kdo === c.id : stejneJmeno(s.name, c.name));
const poradiKap = (b, id) => b.chapters.findIndex(c => c.id === id);

// ---------- scény se stálým identifikátorem ----------
const ODDEL = /\n[ \t]*\*{3}[ \t]*\n/;
const VNITRNI = [['thought', 'Co ji napadne hned'], ['memory', 'Vzpomínka'], ['assoc', 'Co jí to připomíná'], ['future', 'Co si představuje, že se stane'], ['talk', 'Rozhovor, který si zkouší v hlavě'], ['react', 'Co s ní ta představa udělá'], ['clash', 'Vnitřní rozpor'], ['turn', 'Co kvůli tomu udělá jinak']];
const novaScena = () => ({ id: uid(), ...Object.fromEntries(POLE_SCENY.map(([k]) => [k, ''])), inner: {}, r: {} });
function sceny(ch) { // údaje se drží své scény, i když se text přepíše, přesune nebo rozdělí
  const t = ch.text.trim() ? ch.text.split(ODDEL).map(x => x.trim()) : [];
  const zac = x => x.slice(0, 50), zasoba = [...ch.scenes, ...(ch.scenyStranou || [])], vzate = new Set(), out = Array(t.length);
  const ber = (i, m) => { out[i] = m; vzate.add(m); };
  const hledej = f => t.forEach((x, i) => { if (out[i]) return; const m = zasoba.find((q, n) => !vzate.has(q) && f(q, x, i, n)); if (m) ber(i, m); });
  hledej((q, x) => q.o === otisk(x)); hledej((q, x) => q.zac && q.zac === zac(x)); hledej((q, x, i, n) => n === i && n < ch.scenes.length);
  t.forEach((x, i) => { const m = out[i] || novaScena(); if (!m.id) m.id = uid(); m.inner = m.inner || {}; m.r = m.r || {}; m.o = otisk(x); m.zac = zac(x); out[i] = m; vzate.add(m); });
  ch.scenyStranou = zasoba.filter(q => !vzate.has(q) && q.id).slice(0, 20); ch.scenes = out;
  return t;
}

// ---------- kdo co ví ----------
const STAV_ZNAL = { vi: 'ví', predpoklada: 'předpokládá správně', myli: 'mýlí se', nevi: 'neví' };
function zna(b, f, idPostavy, doKap) { // poslední známý stav k dané kapitole včetně
  return ((f.lide || {})[idPostavy] || []).filter(z => !z.od || poradiKap(b, z.od) <= doKap).sort((a, z) => poradiKap(b, a.od) - poradiKap(b, z.od)).pop() || null;
}
const jmenoId = (b, id) => (b.characters.find(c => c.id === id) || {}).name || 'neznámý';
function znalostiBlok(b, ch) {
  const i = ch ? poradiKap(b, ch.id) - 1 : b.chapters.length - 1;
  const r = b.facts.filter(f => f.text.trim() && (!f.od || poradiKap(b, f.od) <= i)).map(f => {
    const l = b.characters.map(c => [c, zna(b, f, c.id, i)]).filter(x => x[1]).map(([c, z]) => `${c.name} ${STAV_ZNAL[z.stav]}${z.stav === 'myli' && z.jak ? ` (myslí si: ${z.jak})` : ''}`);
    const t = f.taji.filter(x => !x.od || poradiKap(b, x.od) <= i).map(x => `${jmenoId(b, x.kdo)} to tají před: ${x.pred.map(p => jmenoId(b, p)).join(', ')}`);
    return `- [${f.id}] ${f.text}. ${[...l, ...t].join('; ')}. Čtenář: ${f.ctenar && poradiKap(b, f.ctenar) <= i ? 'ví' : 'zatím neví'}.`;
  });
  return r.length ? `\n<kdo_co_vi>\nKdo tu není uvedený, o tom nejspíš neví. Postava nesmí jednat podle něčeho, co neví.\n${r.join('\n')}\n</kdo_co_vi>` : '';
}

// ---------- psychologie postav ----------
const OBLASTI = { povaha: 'Stálá vlastnost', stav: 'Jak na tom teď je', motivace: 'O co jí nebo mu teď jde', sebepojeti: 'Jak vidí sama sebe', sebeklam: 'Co si nalhává', vyklad: 'Jak si vykládá, co se stalo', ostatni: 'Jak ji vidí ostatní', predstava: 'Co si představuje a co to s ní dělá', rozpor: 'Vnitřní rozpor' };
const JAKJISTE = { fakt: 'potvrzený fakt', pozorovani: 'pozorování', interpretace: 'výklad', hypoteza: 'domněnka' };
function psychBlok(b, c, pred) {
  const ids = new Set(pred.map(x => x.id));
  const p = b.psych.filter(x => x.kdo === c.id && x.stav === 'ano' && (!x.ch || ids.has(x.ch))).slice(-10);
  return p.length ? `Co se o ní nebo o něm ukázalo:\n${p.map(x => `  - ${OBLASTI[x.oblast]}: ${x.text} (${JAKJISTE[x.typ]})`).join('\n')}\n` : '';
}

// ---------- zápis kontroly; ručně psané se nepřepisuje ----------
const OSNOVA_POLE = ['summary', 'goal', 'conflict', 'change', 'hook'];
const norma = x => (x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function zapisKontrolu(b, ch, r, h) {
  const i = poradiKap(b, ch.id), texty = sceny(ch), zdroj = n => ({ ch: ch.id, s: (ch.scenes[(+n || 0) - 1] || {}).id || '', h });
  const smaz = new Set(ch.smazane || []), nesmazane = x => !smaz.has(norma(x));
  if (ch.checked && ch.checked !== h && b.chapters.slice(i + 1).some(c => c.text.trim())) ch.dopadCeka = ch.dopadCeka || { od: ch.checked };
  ch.findings = [...ch.findings.filter(f => f.status === 'ok' || (f.odKap && f.status === 'open')), ...cistiNalezy(r.findings)];
  const o = r.outline || {}; ch.navrhOsnovy = {};
  for (const k of OSNOVA_POLE) { const v = txt(o[k]).trim(); if (!v || v === ch[k]) continue; if (ch.rucne[k] && ch[k].trim()) ch.navrhOsnovy[k] = v; else ch[k] = v; }
  for (const k of ['when', 'where']) if (!ch[k].trim()) ch[k] = txt(o[k]);
  ch.timeline = seznam(r.timeline).map(x => ({ when: txt(x.when), what: txt(x.what), flashback: x.flashback === true, z: zdroj(x.scene) })).filter(x => x.what && nesmazane(x.what));
  ch.explained = seznam(r.explained).map(x => ({ term: txt(x.term), how: txt(x.how), z: zdroj(x.scene) })).filter(x => x.term && nesmazane(x.term));
  ch.states = seznam(r.states).map(x => ({ name: txt(x.name), state: txt(x.state), z: zdroj(x.scene) })).filter(x => x.name && x.state);
  for (const w of seznam(r.threads_opened).map(txt)) if (w && nesmazane(w) && !b.threads.some(t => stejneJmeno(t.what, w))) b.threads.push({ id: uid(), what: w, opened: ch.id, closed: '', z: zdroj(0) });
  for (const t of b.threads) { if (t.closed === ch.id) t.closed = ''; if (seznam(r.threads_closed).includes(t.id) && t.closed !== 'rucne') t.closed = ch.id; }
  for (const c of seznam(r.new_characters)) { const n = txt(c.name).trim(); if (n && !kdoJe(b, n) && !b.suggested.some(x => stejneJmeno(x.name, n))) b.suggested.push({ id: uid(), name: n, role: txt(c.role), looks: txt(c.looks), traits: txt(c.traits), speech: txt(c.speech) }); }
  const kr = r.curve || {}; for (const k in KRIVKY) if (!ch.curveR[k] && Number.isFinite(+kr[k]) && kr[k] !== '' && kr[k] != null) ch.curve[k] = Math.max(0, Math.min(10, Math.round(+kr[k])));
  texty.forEach((_, n) => { const m = ch.scenes[n], a = seznam(r.scenes)[n] || {}; for (const [k] of POLE_SCENY) if (!m.r[k] && txt(a[k])) m[k] = txt(a[k]); });
  // vztahy
  const nove = seznam(r.relations).map(x => { const A = kdoJe(b, txt(x.from)), B = kdoJe(b, txt(x.to)); return { from: A ? A.name : txt(x.from).trim(), to: B ? B.name : txt(x.to).trim(), fromId: A ? A.id : '', toId: B ? B.id : '', kind: DRUHY_VZTAHU.find(d => stejneJmeno(d, txt(x.kind))) || 'Jiné', strength: Math.max(1, Math.min(5, Math.round(+x.strength) || 3)), feels: txt(x.feels), shows: txt(x.shows), hides: txt(x.hides), z: zdroj(x.scene) }; }).filter(x => x.from && x.to);
  const klic = x => `${x.fromId || x.from.toLowerCase()}>${x.toId || x.to.toLowerCase()}`, rucni = new Map(ch.rels.filter(x => x.rucne).map(x => [klic(x), x]));
  for (const x of nove) { const m = rucni.get(klic(x)); if (m && m.kind !== x.kind) ch.findings.push({ id: uid(), type: 'navaznost', severity: 'mene', nature: 'vkus', quote: '', problem: `Vztah ${x.from} → ${x.to} máš ručně zapsaný jako „${m.kind}“, z textu to vypadá spíš na „${x.kind}“. Tvůj zápis zůstal.`, fix: '', status: 'open' }); }
  ch.rels = [...rucni.values(), ...nove.filter(x => !rucni.has(klic(x)))];
  for (const w of seznam(r.world)) if (txt(w.name) && nesmazane(w.name) && !b.world.some(x => stejneJmeno(x.name, txt(w.name)))) b.world.push({ id: uid(), name: txt(w.name), kind: DRUHY_SVETA.find(d => stejneJmeno(d, txt(w.kind))) || 'Jiné', text: txt(w.text), status: 'Nejistá informace', from: ch.id, z: zdroj(w.scene) });
  // znalosti: záznamy AI z téhle kapitoly se nahradí, ruční zůstanou
  for (const f of b.facts) { for (const k in f.lide) f.lide[k] = f.lide[k].filter(x => x.rucne || x.od !== ch.id); f.taji = f.taji.filter(x => x.rucne || x.od !== ch.id); if (f.ctenar === ch.id && !f.ctenarR) f.ctenar = ''; }
  for (const x of seznam(r.knowledge)) {
    const t = txt(x.fact).trim(), c = kdoJe(b, txt(x.who)); let f = b.facts.find(q => q.id === txt(x.id)) || b.facts.find(q => norma(q.text) === norma(t));
    if (!f) { if (!t || !nesmazane(t)) continue; f = { id: uid(), text: t, od: ch.id, ctenar: '', lide: {}, taji: [], z: zdroj(x.scene) }; b.facts.push(f); }
    const stav = { vi: 'vi', predpoklada: 'predpoklada', myli_se: 'myli' }[txt(x.status)];
    if (c && stav) { const l = f.lide[c.id] = f.lide[c.id] || []; if (!l.some(q => q.rucne && q.od === ch.id)) l.push({ stav, od: ch.id, jak: txt(x.how), z: zdroj(x.scene) }); }
    const pred = seznam(x.hidden_from).map(n => (kdoJe(b, txt(n)) || {}).id).filter(Boolean);
    if (c && pred.length && !f.taji.some(q => q.kdo === c.id && q.rucne)) f.taji.push({ kdo: c.id, pred, od: ch.id });
    if (x.reader === true && !f.ctenar && !f.ctenarR) f.ctenar = ch.id;
  }
  b.facts = b.facts.filter(f => f.rucne || f.ctenar || f.taji.length || Object.values(f.lide).some(l => l.length));
  // psychologické závěry: jen s dohledatelným místem v textu a jen jako návrh
  b.psych = b.psych.filter(x => !(x.ch === ch.id && x.stav === 'ceka'));
  for (const x of seznam(r.psychology)) {
    const c = kdoJe(b, txt(x.name)), t = txt(x.claim).trim(), q = txt(x.quote);
    if (!c || !t || !OBLASTI[x.area] || !najdi(ch.text, q) || b.psych.some(y => y.kdo === c.id && norma(y.text) === norma(t))) continue;
    b.psych.push({ id: uid(), kdo: c.id, ch: ch.id, z: zdroj(x.scene), oblast: x.area, text: t, typ: JAKJISTE[x.certainty] && x.certainty !== 'fakt' ? x.certainty : 'hypoteza', quote: q, stav: 'ceka' });
  }
  svaz(b); ch.checked = h;
}

// ---------- co stojí na změněné kapitole ----------
function dopad(b, ch) {
  const zmenena = ch.checked && ch.text.trim() && ch.checked !== otisk(ch.text); if (!zmenena && !ch.dopadCeka) return null;
  const i = poradiKap(b, ch.id), jm = b.characters.filter(c => c.name.trim() && (ch.states.some(s => jePostava(s, c)) || ch.text.includes(c.name))).map(c => c.name);
  return {
    zmenena,
    vztahy: ch.rels.map(r => `${r.from} → ${r.to}: ${r.kind}${r.rucne ? ' (ručně)' : ''}`),
    znalosti: b.facts.filter(f => f.ctenar === ch.id || Object.values(f.lide).some(l => l.some(z => z.od === ch.id)) || f.taji.some(z => z.od === ch.id)).map(f => f.text),
    nitky: b.threads.filter(t => t.opened === ch.id || t.closed === ch.id).map(t => t.what),
    linky: b.lines.filter(l => ch.lines.includes(l.id)).map(l => l.name),
    psychika: b.psych.filter(p => p.ch === ch.id && p.stav === 'ano').map(p => `${jmenoId(b, p.kdo)}: ${p.text}`),
    dalsi: b.chapters.slice(i + 1).filter(c => c.text.trim() && (jm.some(n => c.text.includes(n)) || b.threads.some(t => t.opened === ch.id && t.closed === c.id))),
  };
}
function dopadHtml(b, ch) {
  const d = dopad(b, ch); if (!d) return '';
  const l = [['Vztahy', d.vztahy], ['Kdo co ví', d.znalosti], ['Nitky', d.nitky], ['Dějové linky', d.linky], ['Postavy', d.psychika], ['Další kapitoly', d.dalsi.map(c => nazev(b, c))]].filter(x => x[1].length);
  if (!l.length) return '';
  return `<details class="upoz"><summary>${d.zmenena ? 'Kapitola se změnila, stojí na ní další věci' : 'Další kapitoly ještě nejsou ověřené'}</summary><div class="in">${l.map(([n, x]) => `<p><b>${n}:</b> ${x.map(e).join('; ')}</p>`).join('')}<p class="s">${d.zmenena ? 'Nejdřív kapitolu zkontroluj, tím se zápisy opraví. ' : ''}Rukopis se nezmění, najdou se jen rozpory.</p>${d.dalsi.length ? `<div class="lista"><button class="b" data-ai data-a="dopad"${d.zmenena ? ' disabled data-malo' : ''}>Najít rozpory v dalších kapitolách</button><button class="b t" data-a="dopad-ne">Nic se nemění</button></div>` : ''}</div></details>`;
}
async function najdiDopad() {
  const b = kniha(), ch = kap(), d = dopad(b, ch); if (!d || !d.dalsi.length) return;
  const stary = (ch.versions.find(v => otisk(v.text) === (ch.dopadCeka || {}).od) || {}).text || '';
  const r = await ai(PROMPTY.dopad(b, S.voice, ch, stary, d.dalsi), { popis: 'Hledám rozpory v dalších kapitolách', json: true }); if (!r) return;
  let n = 0;
  for (const c of d.dalsi) c.findings = c.findings.filter(f => !(f.odKap === ch.id && f.status === 'open'));
  for (const x of seznam(r.findings)) { const c = d.dalsi[(+x.chapter || 0) - 1]; if (!c) continue; for (const f of cistiNalezy([{ ...x, type: 'navaznost' }])) { if (!f.quote || !najdi(c.text, f.quote)) continue; c.findings.unshift({ ...f, odKap: ch.id, problem: `${f.problem} (kvůli změně v kapitole „${nazev(b, ch)}“)` }); n++; } }
  ch.dopadCeka = null; zmena(); kresli(); hlas(n ? `Rozporů v dalších kapitolách: ${n}. Najdeš je u nich v Hlídači.` : 'V dalších kapitolách nic nesedícího není.', 8000);
}

// ---------- vyhledávání: text i zapsané skutečnosti ----------
const kmen = x => { const n = x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return n.length <= 4 ? n : n.slice(0, Math.max(4, Math.min(6, n.length - 2))); };
const CISLOVKY = ['prvni', 'druh', 'treti', 'ctvrt', 'pat', 'sest', 'sedm', 'osm', 'devat', 'desat'];
function serad(b, dotaz, dok, kolik) { // BM25 a k tomu jména postav a zmíněná kapitola
  const slovaQ = slova(dotaz).filter(x => x.length > 2 && !BEZNA.has(x.toLowerCase())), q = [...new Set(slovaQ.map(kmen))]; if (!q.length || !dok.length) return [];
  const jmena = new Set(b.characters.flatMap(c => slova(`${c.name} ${c.nick}`)).map(kmen));
  const m = dotaz.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), cis = (m.match(/(\d+)\.?\s*kapitol/) || [])[1], por = cis ? +cis - 1 : /kapitol/.test(m) ? CISLOVKY.findIndex(x => new RegExp(`\\b${x}\\w*\\s+kapitol`).test(m)) : -1;
  const tf = dok.map(d => { const t = new Map(); for (const w of slova(d.text).map(kmen)) t.set(w, (t.get(w) || 0) + 1); return t; }), del = dok.map(d => slova(d.text).length), prum = del.reduce((a, x) => a + x, 0) / dok.length || 1;
  const df = Object.fromEntries(q.map(w => [w, tf.filter(t => t.has(w)).length]));
  return dok.map((d, i) => { let s = 0; for (const w of q) { const f = tf[i].get(w) || 0; if (f) s += Math.log(1 + (dok.length - df[w] + 0.5) / (df[w] + 0.5)) * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * del[i] / prum)) * (jmena.has(w) ? 1.4 : 1); } if (por >= 0 && d.ch && poradiKap(b, d.ch.id) === por) s += 1.5; return { ...d, s }; }).filter(x => x.s > 0).sort((a, z) => z.s - a.s).slice(0, kolik);
}
function hledej(b, dotaz, kolik = 6) {
  const kusy = [];
  for (const c of b.chapters) sceny(c).forEach((t, n) => { let k = ''; const pis = () => { if (k.trim()) kusy.push({ ch: c, scena: n + 1, text: k.trim() }); k = ''; }; for (const o of t.split(/\n+/)) { if (k.length + o.length > 900 && k) pis(); k += o + '\n'; } pis(); });
  return serad(b, dotaz, kusy, kolik);
}
function zaznamy(b, dotaz, kolik = 10) { // zapsané skutečnosti i s původem
  const d = [], pis = (ch, druh, text) => text && d.push({ ch, druh, text });
  for (const c of b.chapters) { pis(c, zastaraly(c) ? 'shrnutí, zastaralé' : 'shrnutí', c.summary); for (const t of c.timeline) pis(c, 'časová osa', `${t.when}: ${t.what}`); for (const x of c.explained) pis(c, 'vysvětleno čtenáři', `${x.term}: ${x.how}`); for (const s of c.states) pis(c, 'stav postavy', `${s.name}: ${s.state}`); }
  for (const f of b.facts) pis(b.chapters.find(c => c.id === f.od), 'kdo co ví', `${f.text}. ${b.characters.map(c => [c.name, zna(b, f, c.id, 1e9)]).filter(x => x[1]).map(([n, z]) => `${n} ${STAV_ZNAL[z.stav]}`).join(', ')}`);
  for (const w of b.world) pis(b.chapters.find(c => c.id === w.from), `svět, ${w.status.toLowerCase()}`, `${w.name}: ${w.text}`);
  for (const p of b.psych.filter(x => x.stav === 'ano')) pis(b.chapters.find(c => c.id === p.ch), `postava, ${JAKJISTE[p.typ]}`, `${jmenoId(b, p.kdo)}: ${p.text}`);
  return serad(b, dotaz, d, kolik);
}
function nalezenoBlok(b, dotaz) {
  const u = hledej(b, dotaz), z = zaznamy(b, dotaz);
  return `${z.length ? `<zapsane_skutecnosti>\n${z.map(x => `- [${x.druh}${x.ch ? `, ${nazev(b, x.ch)}` : ''}] ${x.text}`).join('\n')}\n</zapsane_skutecnosti>\n` : ''}${u.length ? `<uryvky_z_rukopisu>\n${u.map(n => `[${nazev(b, n.ch)}, ${n.scena}. scéna] ${n.text}`).join('\n---\n')}\n</uryvky_z_rukopisu>\n` : ''}`;
}

// ---------- rozhovor: jen to, co postava v tu chvíli může vědět ----------
const momentKap = (b, c) => { const i = c.moment ? poradiKap(b, c.moment) : -1; return i >= 0 ? i : b.chapters.reduce((m, x, n) => (x.summary || x.text.trim() ? n : m), -1); };
function svetOcima(b, c) {
  const i = momentKap(b, c), kap = b.chapters.slice(0, i + 1);
  const jeTu = t => { const x = (t || '').toLowerCase(); return [c.name, ...(c.nick || '').split(/[,;]/), ...(c.byvala || [])].some(n => n.trim() && x.includes(n.trim().toLowerCase())); };
  const zazila = [];
  for (const k of kap) {
    sceny(k); const sc = k.scenes.filter(s => jeTu(s.pov) || jeTu(s.present)), vsude = k.scenes.length && sc.length === k.scenes.length;
    if (!sc.length && !jeTu(k.pov) && !k.states.some(s => jePostava(s, c))) continue;
    const ids = new Set(sc.map(s => s.id)), casy = k.timeline.filter(t => vsude || (t.z && ids.has(t.z.s))).map(t => `${t.when ? t.when + ': ' : ''}${t.what}`);
    zazila.push(`- ${nazev(b, k)}: ${vsude || (!k.scenes.length && jeTu(k.pov)) ? k.summary : casy.join('; ') || 'byla nebo byl u části děje'}${k.states.filter(s => jePostava(s, c)).map(s => ` Potom: ${s.state}`).join('')}`);
  }
  const vi = b.facts.map(f => [f, zna(b, f, c.id, i)]).filter(x => x[1] && x[1].stav !== 'nevi').map(([f, z]) => (z.stav === 'myli' ? `- Myslí si, ale mýlí se: ${z.jak || f.text}` : `- ${z.stav === 'vi' ? 'Ví' : 'Předpokládá'}: ${f.text}`));
  const taji = b.facts.flatMap(f => f.taji.filter(t => t.kdo === c.id && (!t.od || poradiKap(b, t.od) <= i)).map(t => `- Tají před ${t.pred.map(p => jmenoId(b, p)).join(', ')}: ${f.text}`));
  const vz = vztahyK(b, kap[kap.length - 1] || null, true).filter(() => kap.length), my = vz.filter(r => r.fromId === c.id), oni = vz.filter(r => r.toId === c.id);
  const zname = new Set([...my.map(r => r.toId), ...oni.map(r => r.fromId)]);
  return `<ja>\n## ${c.name}\n${POLE_POSTAVY.filter(([k]) => !['arc', 'seen', 'deceit'].includes(k)).map(([k, l]) => pole(l, c[k])).join('')}${c.deceit ? `Co si nalháváš a sama nebo sám nepřiznáš, dokud tě k tomu nikdo nedotlačí: ${c.deceit}\n` : ''}${psychBlok(b, c, kap)}</ja>
<koho_znam>\n${b.characters.filter(x => zname.has(x.id)).map(x => { const a = my.find(r => r.toId === x.id), z = oni.find(r => r.fromId === x.id); return `- ${x.name}${x.role ? `, ${x.role}` : ''}.${a ? ` Můj vztah: ${a.kind}. ${a.feels ? `Cítím: ${a.feels}. ` : ''}${a.hides ? `Tajím: ${a.hides}.` : ''}` : ''}${z && z.shows ? ` Dává najevo: ${z.shows}.` : ''}`; }).join('\n') || 'Zatím nikoho důležitého.'}\n</koho_znam>
<co_jsem_zazila_nebo_zazil>\n${zazila.join('\n') || 'Příběh pro mě teprve začíná.'}\n</co_jsem_zazila_nebo_zazil>
<co_vim>\n${[...vi, ...taji].join('\n') || 'Nic zvláštního.'}\n</co_vim>`;
}

// ---------- obrazovka Kdo co ví ----------
function znalostiHtml() {
  const b = kniha(), cs = b.characters.filter(c => c.name.trim()), n = b.chapters.length - 1, zn = { vi: 'ví', predpoklada: 'tuší', myli: 'mýlí se', nevi: 'neví' };
  const kapSel = (jm, hod, prvni) => `<select name="${jm}">${prvni ? `<option value="">${prvni}</option>` : ''}${b.chapters.map(c => `<option value="${c.id}"${c.id === hod ? ' selected' : ''}>${e(nazev(b, c))}</option>`).join('')}</select>`;
  return `<div class="sloup"><h1>Kdo co ví</h1><p>Důležité skutečnosti a tajemství. AI podle toho pozná, že postava jedná podle něčeho, co ještě vědět nemůže.</p>
<form class="lista" data-f="fakt"><input name="x" style="flex:1 1 12rem" placeholder="Marek dostal výpověď" aria-label="Nová skutečnost"><button class="b hl">Přidat</button></form>
${b.facts.length && cs.length ? `<div class="tab"><table><thead><tr><th scope="col">Skutečnost</th>${cs.map(c => `<th scope="col">${e(c.name)}</th>`).join('')}<th scope="col">Čtenář</th></tr></thead><tbody>${b.facts.map(f => `<tr><th scope="row">${e(f.text)}</th>${cs.map(c => { const z = zna(b, f, c.id, n); return `<td>${z ? zn[z.stav] : '<span class="s">neví</span>'}</td>`; }).join('')}<td>${f.ctenar ? 'ví' : '<span class="s">neví</span>'}</td></tr>`).join('')}</tbody></table></div>` : ''}
<ul class="radky">${b.facts.map(f => `<li><details><summary>${e(f.text || 'Bez popisu')}</summary><div class="in">${inp(`fa.${f.id}.text`, 'Skutečnost')}
${sel(`fa.${f.id}.ctenar`, 'Kdy se to dozví čtenář', [['', 'Zatím ne'], ...b.chapters.map(c => [c.id, nazev(b, c)])])}
${Object.entries(f.lide).flatMap(([id, l]) => l.map((z, i) => `<div class="lista mezi"><span class="roste"><b>${e(jmenoId(b, id))}</b> ${STAV_ZNAL[z.stav]}, od: ${e(z.od ? nazev(b, b.chapters.find(c => c.id === z.od) || b.chapters[0]) : 'začátku')}${z.jak ? `<br><span class="s">${z.stav === 'myli' ? 'Myslí si' : 'Jak'}: ${e(z.jak)}</span>` : ''}<br><span class="s">${z.rucne ? 'zapsala jsi' : 'našla AI'}</span></span><button class="b t" data-a="zn-smaz" data-id="${f.id}" data-k="${id}" data-n="${i}">Smazat</button></div>`)).join('')}
${f.taji.map((t, i) => `<div class="lista mezi"><span class="roste"><b>${e(jmenoId(b, t.kdo))}</b> to tají před: ${e(t.pred.map(p => jmenoId(b, p)).join(', '))}</span><button class="b t" data-a="taji-smaz" data-id="${f.id}" data-n="${i}">Smazat</button></div>`).join('')}
${cs.length ? `<form class="sek" data-f="zna" data-id="${f.id}"><div class="dva"><label class="p">Kdo<select name="kdo">${cs.map(c => `<option value="${c.id}">${e(c.name)}</option>`).join('')}</select></label><label class="p">Co<select name="stav">${Object.entries(STAV_ZNAL).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}<option value="taji">tají to před…</option></select></label><label class="p">Před kým<select name="pred"><option value="">Jen u tajení</option>${cs.map(c => `<option value="${c.id}">${e(c.name)}</option>`).join('')}</select></label><label class="p">Od kapitoly${kapSel('od', '', 'Od začátku')}</label></div><label class="p">Jak se to dozvěděl/a, nebo co si mylně myslí<input name="jak"></label><div><button class="b">Zapsat</button></div></form>` : '<p class="s">Nejdřív založ postavy.</p>'}
<div><button class="b t zle" data-a="fakt-smaz" data-id="${f.id}">Smazat skutečnost</button></div></div></details></li>`).join('')}</ul></div>`;
}

// ---------- karta postavy ----------
const SKUPINY = [['Základ', ['nick', 'role', 'age', 'job', 'looks'], 1], ['Povaha a přání', ['traits', 'want', 'need', 'values', 'fear', 'never', 'cross', 'stress'], 1], ['Vnitřní svět', ['self', 'deceit', 'seen', 'contra', 'insight']], ['Řeč a zvyky', ['speech', 'sample', 'habits']], ['Zázemí a vývoj', ['limits', 'relations', 'past', 'arc']]];
function psychHtml(b, c) {
  const p = b.psych.filter(x => x.kdo === c.id), ceka = p.filter(x => x.stav === 'ceka'), ano = p.filter(x => x.stav === 'ano'), kde = x => { const k = b.chapters.find(q => q.id === x.ch); return k ? `${nazev(b, k)}${k.checked && x.z && x.z.h !== otisk(k.text) ? ', text se od té doby změnil' : ''}` : ''; };
  const polozka = (x, akce) => `<div class="nalez"><h3>${OBLASTI[x.oblast]} <span class="s">${JAKJISTE[x.typ]}</span></h3><textarea data-b="ps.${x.id}.text" aria-label="${OBLASTI[x.oblast]}">${e(x.text)}</textarea>${x.quote ? `<button class="cit" data-a="ps-ukaz" data-id="${x.id}">${e(x.quote)}</button>` : ''}<p class="s">${e(kde(x))}</p><div class="lista">${akce}</div></div>`;
  return `${ceka.length ? `<section class="sek upoz"><h2>Co si AI z textu vyvodila</h2><p class="s">Dokud to neschválíš, nikde se s tím nepočítá.</p>${ceka.map(x => polozka(x, `<button class="b" data-a="ps-ano" data-id="${x.id}">Sedí</button><button class="b t" data-a="ps-ne" data-id="${x.id}">Nesedí</button>`)).join('')}</section>` : ''}
${ano.length ? `<details class="sek"><summary>Co o ní nebo o něm víme z textu (${ano.length})</summary><div class="in">${ano.map(x => polozka(x, `${sel(`ps.${x.id}.typ`, 'Jak je to jisté', Object.entries(JAKJISTE))}<button class="b t zle" data-a="ps-ne" data-id="${x.id}">Už nesedí</button>`)).join('')}</div></details>` : ''}`;
}
const vnitrniHtml = (cesta, o) => `<div class="dva">${VNITRNI.map(([k, l]) => `<label class="p">${l}<textarea data-b="${cesta}.${k}" style="min-height:3.2rem">${e(o[k])}</textarea></label>`).join('')}</div>`;
const vnitrniText = o => VNITRNI.filter(([k]) => (o[k] || '').trim()).map(([k, l]) => `${l}: ${o[k].trim()}`).join('\n');

Object.assign(PROMPTY, {
  dopad(b, voice, ch, stary, dalsi) {
    return {
      system: `Autorka přepsala starší kapitolu románu. Projdi kapitoly, které na ni navazují, a najdi místa, která kvůli změně přestala sedět. Hledej jen rozpory způsobené touhle změnou: co se stalo, kdo co ví, vztahy, čas, zranění, předměty. Představu nebo obavu postavy neber jako událost. Když nic nesedí jen proto, že je to napsané jinak, nehlas to.

Vrať jen JSON: {"findings":[{"chapter":1,"severity":"vazne|mene","nature":"chyba|doporuceni","quote":"doslovný úryvek z navazující kapitoly","problem":"co nesedí s novým zněním","fix":"nejmenší oprava"}]}
chapter je pořadí v seznamu navazujících kapitol. Prázdný seznam je v pořádku.${profilBlok(voice)}`,
      user: `${knihaBlok(b)}\n${postavyBlok(b, ch)}\n${stary ? `<puvodni_zneni>\n${stary}\n</puvodni_zneni>\n` : ''}<nove_zneni kapitola="${nazev(b, ch)}">\n${ch.text}\n</nove_zneni>\n${dalsi.map((c, i) => `<navazujici_kapitola poradi="${i + 1}" nazev="${nazev(b, c)}">\n${c.text}\n</navazujici_kapitola>`).join('\n')}`,
    };
  },
  vnitrek(b, voice, ch) {
    return {
      system: `Rozebereš vnitřní děj scén v kapitole. Zapisuj jen to, co v textu opravdu je nebo z něj jasně plyne, krátce, jednou větou. Co ve scéně není, nech prázdné. Scéna bez vnitřního děje je v pořádku a není to vada.

Vrať jen JSON, scény v pořadí, jak je odděluje řádek ***: {"scenes":[{${VNITRNI.map(([k, l]) => `"${k}":"${l}"`).join(',')}}]}${profilBlok(voice)}`,
      user: `${postavyBlok(b, ch)}\n<kapitola>\n${ch.text}\n</kapitola>`,
    };
  },
});
