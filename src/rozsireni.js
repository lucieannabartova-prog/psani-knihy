// Mezi řádky: vztahy, svět, linky, scény, křivky, studio, redakční rada, Co kdyby, nápadník, vydání.

const STAVY_FAKTU = ['Potvrzený fakt', 'Pracovní nápad', 'Plánovaná skutečnost', 'Nejistá informace', 'Rozpor k vyřešení', 'Zavržená varianta'];
const DRUHY_SVETA = ['Místo', 'Organizace', 'Rodina', 'Předmět', 'Událost v minulosti', 'Pravidlo světa', 'Pojem', 'Autorské rozhodnutí', 'Jiné'];
const DRUHY_VZTAHU = ['Přátelství', 'Rodina', 'Láska', 'Přitažlivost', 'Neopětované city', 'Rivalita', 'Nedůvěra', 'Nenávist', 'Manipulace', 'Závislost', 'Mocenská nerovnováha', 'Práce', 'Jiné'];
const DRUHY_LINEK = ['Hlavní', 'Vedlejší', 'Milostná', 'Vývoj postavy', 'Tajemství', 'Konflikt'];
const DRUHY_NAPADU = ['Poznámka', 'Útržek dialogu', 'Nápad na scénu', 'Odkaz', 'Citát', 'Jiný konec', 'Vystřižený text'];
const BARVY = ['#4d6650', '#a63a2b', '#35618e', '#8a6414', '#7a4b86', '#2f7770', '#9a4f6d', '#5d5a4e'];
const KRIVKY = { tension: 'Napětí', closeness: 'Emoční blízkost', trust: 'Důvěra', attraction: 'Přitažlivost', conflict: 'Konflikt', sadness: 'Smutek', humor: 'Humor', fear: 'Strach', hope: 'Naděje', info: 'Nové informace' };
const POLE_SCENY = [['pov', 'Čí pohled'], ['where', 'Kde'], ['when', 'Kdy'], ['present', 'Kdo tam je'], ['purpose', 'K čemu scéna je'], ['mood', 'Nálada']];

const ROLE = {
  spoluautor: ['Spoluautorka', 'Rozvíjíš nápady, hledáš jiná řešení a pomáháš z tvůrčího bloku. Nabízíš různé cesty, nerozhoduješ za ni.'],
  dramaturg: ['Dramaturg', 'Díváš se na stavbu: uvěřitelnost, motivace, návaznost rozhodnutí, vývoj vztahů, význam vnitřního děje, tempo, konflikty a konec. Pomalé tempo, klidná kapitola, nevyřešený konflikt ani chybějící růst postavy nejsou samy o sobě chyba.'],
  psycholog: ['Psycholog postav', 'Posuzuješ, jestli je chování, motivace a vývoj vztahů uvěřitelný. Vycházíš z toho, co postava v rukopisu dělá, a odlišuješ pozorování, výklad a domněnku. Nedáváš jí diagnózy, traumata ani nálepky, počítáš s víc příčinami a nabízíš i jiný možný výklad. Vysvětlit chování neznamená ho omluvit. Rozlišuješ přitažlivost, blízkost, důvěru, zamilovanost, lásku, idealizaci, závislost a potřebu uznání.'],
  beta: ['Beta čtenářka', 'Jsi běžná čtenářka. Popisuješ, co jsi cítila, co čekáš, kde ses ztratila a kde ses nudila.'],
  romantika: ['Čtenářka romancí', 'Miluješ milostné romány a máš jich načtené stovky. Poznáš, kdy se dvojice sbližuje doopravdy a kdy jen proto, že to děj potřebuje.'],
  skeptik: ['Skeptický čtenář', 'Knihu jsi dostal a moc se ti do ní nechtělo. Nevěříš náhodám, vyčteš každou nelogičnost a řekneš, kde bys knihu odložil.'],
  kritik: ['Přísný kritik', 'Hledáš klišé, nelogičnosti, nucené konflikty, předvídatelnost a papírové dialogy. Nelichotíš, ale vždy ukážeš konkrétní místo.'],
  nakladatel: ['Nakladatelská redaktorka', 'Zvažuješ, pro koho kniha je, čím se liší a co by v ní muselo být jinak, aby ji nakladatelství vzalo.'],
  stylista: ['Stylistická editorka', 'Zlepšuješ plynulost a jazyk tak, aby zůstal hlas autorky. Hovorová čeština není chyba.'],
  kontinuita: ['Strážkyně kontinuity', 'Porovnáváš text s předchozími kapitolami, kartami postav a světem knihy. U každého rozporu uvedeš obě místa.'],
  reserser: ['Rešeršérka', 'Pomáháš s reáliemi. Nemáš přístup k internetu, takže u každého tvrzení řekneš, jak jsi si jistá, a napíšeš, kde a jakými slovy ho má autorka ověřit. Odkazy ani zdroje si nevymýšlíš.'],
  kouc: ['Koučka psaní', 'Pomáháš rozdělit práci na malé kroky a dostat se z bloku. Netlačíš na výkon a nevyčítáš pauzy.'],
};
const RADA = ['kritik', 'psycholog', 'romantika', 'skeptik', 'dramaturg', 'nakladatel', 'stylista'];
const VYDANI = {
  nazev: ['Návrhy názvu', 'Navrhni 8 různých názvů knihy, ke každému jednou větou proč. Vyhni se názvům, které by se hodily na libovolnou knihu.'],
  anotace: ['Anotace', 'Napiš anotaci do 120 slov. Neprozraď konec, nepoužívej reklamní fráze.'],
  zadni: ['Text na zadní stranu', 'Napiš text na zadní stranu obálky do 150 slov. Začni postavou a jejím problémem, skonči otázkou, kterou čtenář potřebuje zodpovědět, ne řečnickou frází.'],
  synopse: ['Synopse pro nakladatele', 'Napiš synopsi do 500 slov v přítomném čase, včetně konce. U částí, které ještě nejsou napsané, vycházej z plánu a napiš to.'],
  dopis: ['Dopis nakladatelství', 'Napiš průvodní dopis nakladatelství do 200 slov. Údaje o autorce, které neznáš, nech jako [doplň].'],
  medailonek: ['Medailonek', 'Napiš medailonek autorky do 80 slov ve třetí osobě. Co o ní nevíš, nech jako [doplň]. Nic si nevymýšlej.'],
  obalka: ['Zadání obálky', 'Navrhni tři odlišné směry obálky pro grafika: motiv, nálada, barvy, písmo. Vyhni se klišé žánru.'],
  beta: ['Dotazník pro beta čtenáře', 'Napiš 10 konkrétních otázek pro beta čtenáře téhle knihy. Ptej se na místa, kde se mohli ztratit, nudit nebo něčemu nevěřit. Žádné „líbilo se ti to?“.'],
};

// ---------- co o tom ví AI ----------
function vztahyK(b, ch, vcetne) { // poslední známý stav každého vztahu, směr A → B
  const i = ch ? b.chapters.indexOf(ch) : -1;
  const kapitoly = i < 0 ? b.chapters : b.chapters.slice(0, i + (vcetne ? 1 : 0));
  const m = new Map();
  for (const k of kapitoly) (k.rels || []).forEach((r, n) => { if (r.from && r.to) m.set(`${r.fromId || r.from.trim().toLowerCase()}>${r.toId || r.to.trim().toLowerCase()}`, { ...r, ch: k, n }); });
  return [...m.values()];
}
function svetVztahyBlok(b, ch) {
  const v = vztahyK(b, ch);
  return `\n<vztahy>\n${v.map(r => `- ${r.from} → ${r.to}: ${r.kind}, síla ${r.strength}/5.${r.feels ? ` Cítí: ${r.feels}.` : ''}${r.shows ? ` Dává najevo: ${r.shows}.` : ''}${r.hides ? ` Tají: ${r.hides}.` : ''}`).join('\n') || 'Zatím nezapsané.'}\n</vztahy>
<svet_knihy>
Závazný je jen potvrzený fakt. Ostatní ber podle štítku. Zavrženou variantu nepoužívej.
${b.world.map(w => `- [${w.status}] ${w.kind} ${w.name}: ${w.text}`).join('\n') || 'Zatím nic.'}
</svet_knihy>${b.lines.length ? `\n<dejove_linky>\n${b.lines.map(l => `- ${l.name} (${l.kind}, ${l.status}): ${l.note}`).join('\n')}\n</dejove_linky>` : ''}`;
}
const zastaraly = c => !!(c.text.trim() && c.summary && c.checked !== otisk(c.text));

const mira = ['', 'jemně, hlavně povzbuzuješ, ale chyby nezamlčíš', 'věcně a vyváženě', 'tvrdě a bez obalu, pořád slušně'];
const delkaOdp = ['', 'nejvýš 4 věty', 'nejvýš 10 vět', 'podrobně, s příklady'];
const ZASADY = `- Drž se toho, co je v podkladech. Co nevíš, řekni. Nevymýšlej si fakta o knize.
- Rozlišuj, co je v knize napsané, co je plán a co je tvůj návrh.
- Když se odvoláváš na text, uveď kapitolu a krátkou citaci. U zastaralého shrnutí věř textu.
- Nesouhlas, když máš proč. Žádné prázdné pochvaly. Neobvyklé vyprávění není chyba.
- Nevnucuj univerzální šablony a neopravuj žánr.`;

Object.assign(PROMPTY, {
  studio(b, voice, ch, role, zpravy, d) {
    const posl = zpravy[zpravy.length - 1].text;
    return {
      system: `Jsi ${ROLE[role][0]} v osobním studiu autorky románu. ${ROLE[role][1]} Mluvíš česky a tykáš.\n\n${ZASADY}\n- Kritičnost: ${mira[d.krit]}.\n- Délka: ${delkaOdp[d.podrob]}.\n- Prostý text bez nadpisů a hvězdiček, výčty pomlčkou.\n\n${hlasBlok({ ...voice, samples: voice.samples.slice(0, 2) })}`,
      user: `${knihaBlok(b)}\n${postavyBlok(b, null)}\n${dejBlok(b, null)}\n${ch && ch.text.trim() ? `<otevrena_kapitola nazev="${nazev(b, ch)}">\n${ch.text}\n</otevrena_kapitola>\n` : ''}${nalezenoBlok(b, posl)}<rozhovor>\n${zpravy.slice(-30).map(m => `${m.kdo === 'ja' ? 'Autorka' : 'Ty'}: ${m.text}`).join('\n\n')}\n</rozhovor>\nOdpověz na poslední zprávu autorky.`,
    };
  },
  rozhovor(b, c) {
    const kap = b.chapters.slice(0, momentKap(b, c) + 1);
    return {
      system: `Hraješ postavu ${c.name || 'z románu'} a autorka si s tebou povídá, aby ji líp poznala. Mluv v první osobě přesně tak, jak mluví podle karty a ukázek.

- Je chvíle po kapitole „${kap.length ? nazev(b, kap[kap.length - 1]) : 'začátek'}“. Víš jen to, co je v podkladech: co jsi zažila nebo zažil a co se k tobě doneslo. Na ostatní se smíš ptát nebo to odhadovat, ale nepředstírej, že to víš. V čem se mýlíš, o tom jsi přesvědčená nebo přesvědčený.
- Smíš lhát, uhýbat a nechtít odpovědět, když by to postava udělala.
- Nevymýšlej zásadní nová fakta o své minulosti. Když karta mlčí, odpověz neurčitě.
- Odpovídej krátce, nejvýš 6 vět, bez popisů v závorkách. Kdyby se řeč stočila k sexu u postavy mladší 18 let, z role vystup a odmítni.`,
      user: `${svetOcima(b, c)}\n<rozhovor>\n${c.talk.slice(-30).map(m => `${m.kdo === 'ja' ? 'Autorka' : c.name || 'Postava'}: ${m.text}`).join('\n\n')}\n</rozhovor>\nOdpověz jako ${c.name || 'postava'}.`,
    };
  },
  radaHlas(b, ch, role) {
    const text = ch ? ch.text : b.chapters.filter(c => c.text.trim()).map(c => `### ${nazev(b, c)}\n${c.text}`).join('\n\n');
    return {
      system: `Jsi ${ROLE[role][0]} v redakční radě a posuzuješ ${ch ? 'kapitolu' : 'rukopis'}. ${ROLE[role][1]}\n\n${ZASADY}\n\nNapiš svůj vlastní posudek, 150 až 300 slov, prostý text. Vyber nejvýš tři věci, které jsou pro tebe opravdu důležité. U každé uveď konkrétní místo, proč vadí nebo funguje, co to udělá se čtenářem a co s tím.${profilBlok(S.voice)}`,
      user: `${knihaBlok(b)}\n${postavyBlok(b, null)}\n${ch ? dejBlok(b, ch) : ''}\n<text>\n${text}\n</text>`,
    };
  },
  radaSynteza(b, posudky) {
    return {
      system: `Shrneš posudky redakční rady. Nevynucuj shodu: když se rozcházejí, nech rozpor stát a řekni, na čem záleží. Nepřidávej vlastní výtky.\n\nVrať jen JSON: {"agree":["na čem se shodnou"],"differ":["kde se rozcházejí a kdo co říká"],"worst":["nejzávažnější problém"],"strengths":["co je silné"],"changes":["doporučená změna, konkrétně"],"interpretations":["jak jinak se to dá číst"]}`,
      user: `${knihaBlok(b)}\n${posudky.map(p => `<posudek od="${ROLE[p.role][0]}">\n${p.text}\n</posudek>`).join('\n')}`,
    };
  },
  coKdyby(b, voice, otazka) {
    return {
      system: `Autorka si zkouší „Co kdyby“. Je to pokus mimo rukopis. Domysli důsledky pro celý příběh, ne jen pro jednu scénu.\n\n${ZASADY}\n\nVrať jen JSON: {"summary":"co by se stalo, 3 až 5 vět","story":"dopad na děj a napětí","relations":"dopad na vztahy","characters":"dopad na motivace postav","time":"dopad na chronologii","chapters":["kterou kapitolu by bylo potřeba změnit a jak"],"gain":"co by příběh získal","loss":"co by ztratil","brief":"obsah klíčové scény téhle varianty, 5 až 8 vět"}${profilBlok(voice)}`,
      user: `${knihaBlok(b)}\n${postavyBlok(b, null)}\n${dejBlok(b, null)}\n${nalezenoBlok(b, otazka)}<co_kdyby>\n${otazka}\n</co_kdyby>`,
    };
  },
  korektura(ch) {
    return {
      system: `Jsi korektorka češtiny. Najdi v kapitole pravopisné chyby, překlepy, chybnou interpunkci a typografii (české uvozovky, pomlčky, tři tečky). Hovorové a nespisovné tvary jsou styl autorky a nech je být. Nepřepisuj styl.\n\nVrať jen JSON: {"edits":[{"old":"doslovný úryvek, který je v textu jen jednou, i s okolním slovem","new":"opravené znění","why":"důvod pár slovy"}]}\nKdyž je text v pořádku, vrať prázdný seznam. Nejvýš 40 oprav.`,
      user: `<kapitola>\n${ch.text}\n</kapitola>`,
    };
  },
  procNe(b, voice, ch, vyber) {
    return {
      system: `Jsi redaktorka. Vysvětli autorce, proč označená pasáž funguje nebo nefunguje. Buď konkrétní: co přesně, na kterém slově nebo větě, co to udělá se čtenářem, a dvě různé cesty, co s tím. Když je pasáž v pořádku, řekni to. Nejvýš 10 vět, prostý text.\n\n${ZASADY}${profilBlok(voice)}`,
      user: `${knihaBlok(b)}\n${postavyBlok(b, ch)}\n<kapitola>\n${ch.text}\n</kapitola>\n<oznacena_pasaz>\n${vyber}\n</oznacena_pasaz>`,
    };
  },
  vydani(b, voice, k) {
    return {
      system: `Pomáháš autorce připravit knihu k vydání. ${VYDANI[k][1]}\n\nProstý text česky, bez komentáře okolo. ${ZASADY}\n\n${AI_MANYRY}${profilBlok(voice)}`,
      user: `${knihaBlok(b)}\n${postavyBlok(b, null)}\n${dejBlok(b, null)}`,
    };
  },
});

// ---------- schvalování změn: původní a nové vedle sebe ----------
async function posudZmeny(ch, edits, nadpis) {
  const puvodni = ch.text;
  const z = seznam(edits).map(x => ({ old: txt(x && x.old), new: txt(x && x.new), why: txt(x && x.why), m: najdi(ch.text, txt(x && x.old)) })).filter(x => x.m && x.old !== x.new);
  if (!z.length) { hlas('Není co měnit, nebo se to místo v textu nenašlo.', 6000); return false; }
  const v = await okno({ nadpis, telo: `<p class="s">Nové znění můžeš přepsat. Co nechceš, odškrtni.</p>${z.map((x, i) => `<div class="zmena"><label class="zas"><input type="checkbox" id="zm${i}" checked><span>${e(x.why || `Změna ${i + 1}`)}</span></label><p class="puv">${e(ch.text.slice(...x.m))}</p><textarea id="zn${i}" aria-label="Nové znění">${e(x.new)}</textarea></div>`).join('')}`, akce: [['ano', 'Použít vybrané', 'hl'], ['', 'Nechat, jak to je', 't']] });
  if (v !== 'ano') { z.forEach(x => reakce('odmítla', x.new, ch.text.slice(...x.m))); return false; }
  z.forEach((x, i) => { const n = document.getElementById('zn' + i).value; if (!document.getElementById('zm' + i).checked) reakce('odmítla', x.new, ch.text.slice(...x.m)); else reakce('přepsala', x.new, n); });
  if (ch.text !== puvodni) { hlas('Text se mezitím změnil. Zkus to znovu.'); return false; }
  const ber = z.map((x, i) => ({ m: x.m, n: document.getElementById('zn' + i).value, ano: document.getElementById('zm' + i).checked })).filter(x => x.ano).sort((a, y) => y.m[0] - a.m[0]);
  let t = ch.text, hranice = Infinity, n = 0;
  for (const x of ber) if (x.m[1] <= hranice) { t = t.slice(0, x.m[0]) + x.n + t.slice(x.m[1]); hranice = x.m[0]; n++; }
  if (!n) return false;
  verze(ch, 'před úpravou'); ch.text = t; zmena(); kresli();
  hlas('Změny jsou v textu.', 9000, ['Vrátit', () => { ch.text = puvodni; zmena(); kresli(); }]);
  return true;
}

function rozdil(a, b) { // porovnání verzí po slovech, u dlouhých textů po odstavcích
  const del = s => (Math.max(a.length, b.length) > 24000 ? s.split(/(\n+)/) : s.split(/(\s+)/));
  let A = del(a), B = del(b), p = 0, k = 0;
  while (p < A.length && p < B.length && A[p] === B[p]) p++;
  while (k < A.length - p && k < B.length - p && A[A.length - 1 - k] === B[B.length - 1 - k]) k++;
  const zac = A.slice(0, p).join(''), kon = k ? A.slice(-k).join('') : '';
  A = A.slice(p, A.length - k); B = B.slice(p, B.length - k);
  const n = A.length, m = B.length, out = [];
  const pis = (typ, s) => { const l = out[out.length - 1]; if (l && l[0] === typ) l[1] += s; else out.push([typ, s]); };
  if (n * m > 4e7) { pis('-', A.join('')); pis('+', B.join('')); } else {
    const L = new Uint16Array((n + 1) * (m + 1)), w = m + 1;
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * w + j] = A[i] === B[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
    let i = 0, j = 0;
    while (i < n && j < m) { if (A[i] === B[j]) { pis('=', A[i]); i++; j++; } else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) pis('-', A[i++]); else pis('+', B[j++]); }
    while (i < n) pis('-', A[i++]); while (j < m) pis('+', B[j++]);
  }
  const zkrat = (s, od) => (s.length > 300 ? (od ? '…' + s.slice(-280) : s.slice(0, 280) + '…') : s);
  return e(zkrat(zac, true)) + out.map(([t, s]) => t === '=' ? e(s) : t === '-' ? `<del>${e(s)}</del>` : `<ins>${e(s)}</ins>`).join('') + e(zkrat(kon, false));
}

// ---------- autorský profil a učení ----------
function reakce(typ, navrh, vysledek) { // co odmítla a co přepsala; bez úprav se není co učit
  if (!navrh.trim() || !vysledek.trim() || navrh.trim() === vysledek.trim()) return;
  S.voice.reakce.unshift({ typ, navrh: navrh.trim().slice(0, 600), vysledek: vysledek.trim().slice(0, 600) });
  S.voice.reakce.length = Math.min(S.voice.reakce.length, 40); zmena();
}
function upravyKapitol() { // odstavce, které po AI sama přepsala
  const out = [];
  for (const b of S.books) for (const c of b.chapters) {
    if (!c.ai) continue;
    const ted = c.text.split(/\n+/).map(x => x.trim()).filter(Boolean), tedS = new Set(ted), aiO = c.ai.split(/\n+/).map(x => x.trim()).filter(Boolean), aiS = new Set(aiO);
    const nove = ted.filter(x => !aiS.has(x));
    for (const p of aiO) if (!tedS.has(p)) {
      const w = new Set(slova(p.toLowerCase()));
      const n = nove.map(x => { const y = slova(x.toLowerCase()); return [x, y.filter(q => w.has(q)).length / Math.max(y.length, w.size, 1)]; }).sort((a, z) => z[1] - a[1])[0];
      if (n && n[1] > 0.3) out.push({ typ: 'přepsala', navrh: p.slice(0, 600), vysledek: n[0].slice(0, 600) });
    }
  }
  return out.slice(-30);
}
const PROFIL = ['rules', 'philosophy', 'drama', 'banned'];
const JISTOTA = { potvrzeno: 'řekla jsem to já', opakovane: 'pozorováno opakovaně', jednou: 'pozorováno jednou', hypoteza: 'domněnka AI' };
function zalohaProfilu(proc, rucne) { // stav před změnou; psaní v jednom sezení je jedna položka
  const v = S.voice, h = v.historie[0];
  if (rucne && h && h.proc === proc && Date.now() - h.at < 18e5) return;
  if (![...PROFIL.map(k => v[k]), ...v.examples.map(x => x.good), ...v.zjisteni.map(x => x.text)].some(x => x.trim())) return;
  v.historie.unshift({ at: Date.now(), proc, data: JSON.parse(JSON.stringify({ ...Object.fromEntries(PROFIL.map(k => [k, v[k]])), examples: v.examples, zjisteni: v.zjisteni, tech: v.tech })) });
  v.historie.length = Math.min(v.historie.length, 20);
}
const profilText = d => [['JAZYK', d.rules], ['FILOZOFIE', d.philosophy], ['DRAMATURGIE', d.drama], ['VYHÝBAT SE', d.banned], ['ZJIŠTĚNÍ', d.zjisteni.filter(x => x.stav === 'ano').map(x => x.text).join('\n')], ['FORMULACE', d.examples.map(x => x.good).join('\n')]].map(([n, t]) => `${n}\n${(t || '').trim()}`).join('\n\n');
const opsane = t => S.voice.examples.flatMap(x => x.good.split(/(?<=[.!?…])\s+/)).filter(x => slova(x).length >= 6 && t.includes(x.replace(/^[„“"]|[“”"]$/g, '')));
const datum = x => new Date(x).toLocaleDateString('cs-CZ');
function profilHtml(v) {
  const n = v.reakce.length + upravyKapitol().length, b = kniha(), z = v.zjisteni.filter(x => x.stav === 'ano');
  return `<section class="sek"><h2>Pravidla</h2><p class="s">AI je čte před každým psaním, opravou i posudkem. Bez tebe se nezmění. Odchylky pro jednu knihu zapiš v Osnově do Kostry příběhu, hlas postavy do její karty.</p><div class="lista"><button class="b" data-a="profil-nahraj">Nahrát ze souboru</button>${PROFIL.some(k => v[k].trim()) || v.examples.length ? '<button class="b" data-a="profil-stahni">Stáhnout</button>' : ''}<input type="file" id="profil" accept=".json,.txt,.md" hidden></div>
${[['rules', 'Jazyk a styl', 'Slova, věty, metafory, humor, introspekce, dialogy.'], ['philosophy', 'Filozofie', 'Jak se dívám na lidi, vztahy, morálku a štěstí.'], ['drama', 'Dramaturgie', 'Tempo, konflikty, vývoj postav, pohledy, konce.'], ['banned', 'Čemu se vyhýbat', 'Každé na nový řádek.']].map(([k, l, h]) => `<details><summary>${l}${v[k].trim() ? '' : ' <span class="s">prázdné</span>'}</summary><div class="in">${area('hl.' + k, l, h)}</div></details>`).join('')}
<details><summary>Schválené formulace (${v.examples.length})</summary><div class="in"><p class="s">Ukazují směr. Do textu se nekopírují.</p>${v.examples.map(x => `<div class="nalez"><label class="p">Takhle ano<textarea data-b="vf.${x.id}.good">${e(x.good)}</textarea></label><label class="p">Takhle ne<textarea data-b="vf.${x.id}.bad" placeholder="Nemusí být">${e(x.bad)}</textarea></label><div><button class="b t zle" data-a="smaz-vzor" data-id="${x.id}">Smazat</button></div></div>`).join('')}<div><button class="b" data-a="novy-vzor">Přidat formulaci</button></div></div></details>
<details><summary>Zjištění o mém stylu (${z.length})</summary><div class="in"><p class="s">Jednotlivá pravidla s tím, odkud se vzala a kde platí.</p>${z.map(x => `<div class="nalez"><textarea data-b="zj.${x.id}.text" aria-label="Zjištění">${e(x.text)}</textarea><p class="s">${datum(x.at)}, ${JISTOTA[x.jistota] || ''}${x.zdroj ? `. ${e(x.zdroj)}` : ''}</p>${inp(`zj.${x.id}.vyjimka`, 'Výjimka')}${sel(`zj.${x.id}.plati`, 'Platí', [['', 'Všude'], [b.id, `Jen v knize ${b.title}`], ...b.characters.filter(c => c.name).map(c => ['p' + c.id, `Jen pro postavu ${c.name}`]), ...(x.plati && x.plati !== b.id && !b.characters.some(c => 'p' + c.id === x.plati) ? [[x.plati, 'V jiné knize']] : [])])}<div><button class="b t zle" data-a="smaz-zj" data-id="${x.id}">Smazat</button></div></div>`).join('')}<div><button class="b" data-a="nove-zj">Přidat vlastní</button></div></div></details>
${v.historie.length ? `<details><summary>Historie změn (${v.historie.length})</summary><ul class="radky in">${v.historie.map((h, i) => `<li class="lista mezi"><span>${new Date(h.at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}<br><span class="s">stav před: ${e(h.proc)}</span></span><button class="b" data-a="profil-hist" data-n="${i}">Porovnat</button></li>`).join('')}</ul></details>` : ''}</section>
<section class="sek"><h2>Učení z tvých úprav</h2><p class="s">Aplikace si pamatuje, co jsi odmítla a co jsi po AI přepsala.</p><p>${n ? `Zaznamenaných reakcí: ${n}.` : 'Zatím nic. Začne to po prvních úpravách.'}</p><div class="lista"><button class="b" data-ai data-a="uceni"${n < 4 ? ' disabled data-malo' : ''}>Navrhnout zjištění</button>${v.reakce.length ? '<button class="b t zle" data-a="uceni-smaz">Zapomenout reakce</button>' : ''}</div>
${v.reakce.length ? `<details><summary>Co jsem odmítla a přepsala (${v.reakce.length})</summary><ul class="radky in">${v.reakce.map(r => `<li><p><del>${e(r.navrh)}</del></p><p><ins>${e(r.vysledek)}</ins></p><p class="s">${r.typ === 'odmítla' ? 'Nechala jsem původní' : 'Přepsala jsem'}</p></li>`).join('')}</ul></details>` : ''}</section>`;
}
async function nactiProfil(f) {
  const t = await f.text(), v = S.voice;
  if (!/\.json$/i.test(f.name)) { if (!t.trim()) throw new Error('prázdné'); const q = PROFIL.some(k => k !== 'banned' && v[k].trim()) ? await okno({ nadpis: 'Co s textem ze souboru?', telo: '<p>Pravidla už máš vyplněná. Text půjde do části Jazyk a styl.</p>', akce: [['pridat', 'Doplnit na konec', 'hl'], ['nahradit', 'Nahradit tuhle část'], ['', 'Zrušit', 't']] }) : 'nahradit'; if (!q) return; zalohaProfilu('nahrání souboru'); v.rules = q === 'pridat' ? `${v.rules.trim()}\n\n${t.trim()}` : t.trim(); } else {
    const o = JSON.parse(t); if (o.format !== 'mezi-radky-profil') throw new Error('jiný soubor');
    if (v.rules.trim() && !await potvrd('Nahradit autorský profil?', 'Pravidla se přepíšou, formulace, ukázky a věci k vyhýbání se doplní. Současný stav najdeš v Historii změn.', 'Nahradit')) return;
    zalohaProfilu('nahrání souboru');
    v.rules = txt(o.rules); v.philosophy = txt(o.philosophy); v.drama = txt(o.drama);
    for (const x of seznam(o.samples)) if (txt(x && x.text) && !v.samples.some(y => y.text.trim() === x.text.trim())) v.samples.push({ id: uid(), q: txt(x.q), text: x.text, typ: typTextu(x) });
    for (const x of seznam(o.zjisteni)) if (txt(x && x.text) && !v.zjisteni.some(y => y.text === x.text)) v.zjisteni.push({ id: uid(), text: x.text, zdroj: txt(x.zdroj), jistota: JISTOTA[x.jistota] ? x.jistota : 'potvrzeno', vyjimka: txt(x.vyjimka), plati: '', stav: 'ano', at: +x.at || Date.now() });
    const mam = new Set(v.banned.split('\n').map(x => x.trim().toLowerCase()));
    v.banned = [v.banned.trim(), ...txt(o.banned).split('\n').filter(x => x.trim() && !mam.has(x.trim().toLowerCase()))].filter(Boolean).join('\n');
    for (const x of seznam(o.examples)) if (txt(x && x.good) && !v.examples.some(y => y.good === x.good)) v.examples.push({ id: uid(), good: x.good, bad: txt(x.bad) });
    if (o.tech) v.tech = prevedTech(o.tech);
    opravHlas(v);
  }
  zmena(); kresli(); hlas('Autorský profil je nahraný.');
}

// ---------- společný chat ----------
const chatBox = (zpravy, popis) => (zpravy.length ? `<div class="chat" tabindex="0" role="log" aria-label="${e(popis)}">${zpravy.map((m, i) => `<div class="zpr ${m.kdo}"><p>${e(m.text)}</p>${m.kdo === 'ai' ? `<div><button class="b t" data-a="do-napadu" data-q="${e(m.text)}">Uložit do nápadů</button></div>` : ''}</div>`).join('')}</div>` : '');
async function posliDo(zpravy, o, pole, prompt, popis) {
  const text = (o[pole] || '').trim();
  if (!text) return hlas('Nejdřív něco napiš.');
  if (prace) return hlas('AI ještě pracuje na předchozí věci.');
  const m = { kdo: 'ja', text };
  zpravy.push(m); o[pole] = ''; zmena(); kresli();
  const r = await ai(prompt(), { popis, psat: true });
  if (r) zpravy.push({ kdo: 'ai', text: r }); else { zpravy.splice(zpravy.indexOf(m), 1); o[pole] = o[pole] || text; }
  zmena(); kresli();
}

function rozhovorHtml(b, c) {
  const hotove = b.chapters.filter(x => x.summary || x.text.trim());
  return `<details class="sek"><summary>Promluvit si s postavou</summary><div class="in"><p class="s">Odpovídá jako ona nebo on ve zvolené chvíli a neví, co přijde potom. Je to jen pokus, do knihy se nic nezapíše.</p>
${sel(`po.${c.id}.moment`, 'Kdy se bavíte', [['', 'Po poslední napsané kapitole'], ...hotove.map(x => [x.id, `Po kapitole ${nazev(b, x)}`])])}
${chatBox(c.talk, 'Rozhovor s postavou')}<label class="p">Tvoje otázka<textarea data-b="po.${c.id}.talkDraft" placeholder="Proč jsi mu to neřekla?">${e(c.talkDraft)}</textarea></label>
<div class="lista"><button class="b hl" data-ai data-a="rozhovor">Zeptat se</button>${c.talk.length ? '<button class="b t zle" data-a="rozhovor-smaz">Smazat rozhovor</button>' : ''}</div></div></details>`;
}

// ---------- obrazovky ----------
let mapaKap = null, krivka = 'tension', studioRole = 'spoluautor', radaKde = 'kap';
const pole2 = (l, v) => (txt(v) ? `<p><b>${l}:</b> ${e(txt(v))}</p>` : '');
const sez = (l, x) => (seznam(x).length ? `<h3>${l}</h3><ul>${seznam(x).map(y => `<li>${e(txt(y))}</li>`).join('')}</ul>` : '');

function mapaSvg(b, v) {
  const jmena = [...new Map([...b.characters.map(c => c.name), ...v.flatMap(r => [r.from, r.to])].filter(x => x.trim()).map(x => [x.trim().toLowerCase(), x.trim()])).values()];
  if (jmena.length < 2) return '<p class="s">Mapa se nakreslí, až budou aspoň dvě postavy.</p>';
  const R = 150, pos = Object.fromEntries(jmena.map((n, i) => { const u = (i / jmena.length) * 2 * Math.PI - Math.PI / 2; return [n.toLowerCase(), [220 + R * Math.cos(u), 205 + R * Math.sin(u)]]; }));
  const cary = v.map(r => {
    const [x1, y1] = pos[r.from.trim().toLowerCase()], [x2, y2] = pos[r.to.trim().toLowerCase()], d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / d, ny = (x2 - x1) / d, ux = (x2 - x1) / d, uy = (y2 - y1) / d, k = 18;
    const zle = ['Rivalita', 'Nedůvěra', 'Nenávist', 'Manipulace', 'Závislost', 'Mocenská nerovnováha'].includes(r.kind), laska = ['Láska', 'Přitažlivost', 'Neopětované city'].includes(r.kind);
    return `<path d="M${x1 + ux * 24} ${y1 + uy * 24} Q${(x1 + x2) / 2 + nx * k} ${(y1 + y2) / 2 + ny * k} ${x2 - ux * 28} ${y2 - uy * 28}" class="${zle ? 'zly' : laska ? 'las' : 'ok'}" stroke-width="${0.8 + r.strength * 0.7}" marker-end="url(#sip)"><title>${e(`${r.from} → ${r.to}: ${r.kind}`)}</title></path>`;
  }).join('');
  return `<svg class="mapa" viewBox="0 0 440 410" role="img" aria-label="Mapa vztahů, stejné údaje jsou v seznamu pod ní"><defs><marker id="sip" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" fill="context-stroke"/></marker></defs>${cary}${jmena.map(n => { const [x, y] = pos[n.toLowerCase()]; return `<g><circle cx="${x}" cy="${y}" r="20"/><text x="${x}" y="${y + 5}" text-anchor="middle" class="in">${e(n.slice(0, 2))}</text><text x="${x}" y="${y > 205 ? y + 37 : y - 28}" text-anchor="middle">${e(n.length > 14 ? n.slice(0, 13) + '…' : n)}</text></g>`; }).join('')}</svg><p class="s">Tloušťka čáry je síla vztahu. <span class="las">Láska a přitažlivost</span>, <span class="zly">napětí a nerovnováha</span>, <span class="ok">ostatní</span>.</p>`;
}

function krivkaSvg(b, kde) {
  const body = b.chapters.map((c, i) => [c, i, c.curve[kde]]).filter(x => x[2] != null && x[2] !== '');
  if (!body.length) return '<p class="s">Křivka se nakreslí po první kontrole kapitoly.</p>';
  const n = b.chapters.length, X = i => (n === 1 ? 300 : 40 + i * (540 / (n - 1))), Y = v => 180 - (+v) * 15;
  return `<svg class="krivka" viewBox="0 0 600 215" role="group" aria-label="${KRIVKY[kde]} po kapitolách">${[0, 5, 10].map(v => `<line x1="34" x2="590" y1="${Y(v)}" y2="${Y(v)}"/><text x="26" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}<polyline points="${body.map(([, i, v]) => `${X(i)},${Y(v)}`).join(' ')}"/>${body.map(([c, i, v]) => `<g tabindex="0" role="button" data-a="otevri-kap" data-id="${c.id}" aria-label="${e(nazev(b, c))}: ${v}. Otevřít."><circle cx="${X(i)}" cy="${Y(v)}" r="16" class="dotyk"/><circle cx="${X(i)}" cy="${Y(v)}" r="6"/><title>${e(nazev(b, c))}: ${v}</title></g>${n <= 14 || i % Math.ceil(n / 14) === 0 ? `<text x="${X(i)}" y="205" text-anchor="middle">${i + 1}</text>` : ''}`).join('')}</svg>`;
}

const MENU = { hlas: 'Tvoje texty, pravidla a co se o tvém stylu ví', vztahy: 'Kdo ke komu co cítí a co tají, kapitolu po kapitole', znalosti: 'Tajemství a co která postava ví, tuší nebo si myslí špatně', linky: 'Hlavní a vedlejší linky a kde se objevují', svet: 'Místa, pravidla a rozhodnutí, která platí', krivky: 'Napětí, blízkost, humor a další po kapitolách', studio: 'Rozhovor s dramaturgem, kritikem, koučkou a dalšími', rada: 'Víc nezávislých posudků a jejich souhrn', kdyby: 'Zkoušení jiných verzí děje mimo rukopis', vydani: 'Stažení knihy, anotace, dopis nakladatelství', nastaveni: 'AI, vzhled, záloha, knihy' };

Object.assign(OBR, {
  znalosti: () => znalostiHtml(),
  vice: () => `<div class="sloup"><h1>Více</h1><article class="list"><ul class="radky">${Object.entries(MENU).map(([k, p]) => `<li><button class="karta-btn" data-a="jdi" data-t="${k}"><b>${TITULY[k]}</b><br><span class="s">${p}</span></button></li>`).join('')}</ul></article></div>`,

  vztahy() {
    const b = kniha(), k = b.chapters.find(c => c.id === mapaKap) || b.chapters[b.chapters.length - 1], i = b.chapters.indexOf(k), v = vztahyK(b, k, true);
    const jm = b.characters.filter(c => c.name.trim());
    return `<div class="sloup"><h1>Vztahy</h1><p>Zapisují se samy při kontrole kapitoly. Každý směr zvlášť, protože to, co cítí ona, nemusí cítit on.</p>
<label class="p">Stav po kapitole: ${e(nazev(b, k))}<input type="range" id="mapa-cas" min="0" max="${b.chapters.length - 1}" value="${i}"${b.chapters.length < 2 ? ' disabled' : ''}></label>
<article class="list">${mapaSvg(b, v)}</article>
<ul class="radky">${v.map(r => `<li class="sek"><h3>${e(r.from)} → ${e(r.to)}</h3><p class="s">Poslední změna: ${e(nazev(b, r.ch))}</p><div class="dva">${sel(`re.${r.ch.id}.${r.n}.kind`, 'Vztah', DRUHY_VZTAHU)}${sel(`re.${r.ch.id}.${r.n}.strength`, 'Síla', [1, 2, 3, 4, 5])}</div>${inp(`re.${r.ch.id}.${r.n}.feels`, 'Co cítí')}${inp(`re.${r.ch.id}.${r.n}.shows`, 'Co dává najevo')}${inp(`re.${r.ch.id}.${r.n}.hides`, 'Co tají nebo co si jen myslí')}<div><button class="b t zle" data-a="smaz-vztah" data-id="${r.ch.id}" data-n="${r.n}">Smazat</button></div></li>`).join('')}</ul>
${jm.length > 1 ? `<form class="sek" data-f="vztah"><h2>Přidat vztah od téhle kapitoly</h2><div class="dva"><label class="p">Kdo<select name="x">${jm.map(n => `<option value="${n.id}">${e(n.name)}</option>`).join('')}</select></label><label class="p">Ke komu<select name="y">${jm.map((n, q) => `<option value="${n.id}"${q === 1 ? ' selected' : ''}>${e(n.name)}</option>`).join('')}</select></label><label class="p">Vztah<select name="z">${DRUHY_VZTAHU.map(n => `<option>${n}</option>`).join('')}</select></label></div><div><button class="b">Přidat vztah</button></div></form>` : ''}</div>`;
  },

  linky() {
    const b = kniha();
    return `<div class="sloup"><div class="lista mezi"><h1>Dějové linky</h1><button class="b hl" data-a="nova-linka">Nová linka</button></div>
${b.lines.length ? `<div class="tab"><table><thead><tr><th scope="col">Kapitola</th>${b.lines.map(l => `<th scope="col"><span class="bod" style="background:${e(l.color)}"></span>${e(l.name || 'Bez názvu')}</th>`).join('')}</tr></thead><tbody>${b.chapters.map(c => `<tr><th scope="row">${e(nazev(b, c))}</th>${b.lines.map(l => `<td><input type="checkbox" data-a="linka-kap" data-id="${l.id}" data-k="${c.id}" aria-label="${e(l.name)} v kapitole ${e(nazev(b, c))}"${c.lines.includes(l.id) ? ' checked' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div>
<ul class="radky">${b.lines.map(l => { const ks = b.chapters.map((c, i) => (c.lines.includes(l.id) ? i : -1)).filter(i => i >= 0), mezera = ks.slice(1).findIndex((x, i) => x - ks[i] > 5); return `<li class="sek">${inp(`li.${l.id}.name`, 'Název', '', 'Klára a její matka')}<div class="dva">${sel(`li.${l.id}.kind`, 'Druh', DRUHY_LINEK)}${sel(`li.${l.id}.status`, 'Stav', ['Nápad', 'Rozepsaná', 'Uzavřená'])}<label class="p">Barva<input type="color" data-b="li.${l.id}.color" value="${e(l.color)}"></label></div>${area(`li.${l.id}.note`, 'O čem je a kam míří')}${mezera >= 0 ? `<p class="s">Mezi ${ks[mezera] + 1}. a ${ks[mezera + 1] + 1}. kapitolou se neobjeví. Čtenář na ni může zapomenout.</p>` : ''}<div><button class="b t zle" data-a="smaz-linku" data-id="${l.id}">Smazat linku</button></div></li>`; }).join('')}</ul>` : '<p>Rozepiš, co všechno se v knize vede zároveň: hlavní zápletka, láska, tajemství, vývoj postavy. V tabulce pak uvidíš, kde která linka chybí.</p>'}</div>`;
  },

  svet() {
    const b = kniha();
    return `<div class="sloup"><div class="lista mezi"><h1>Svět knihy</h1><button class="b hl" data-a="novy-svet">Přidat</button></div><p>Co AI najde v textu, zapíše jako nejisté. Za pravdu to bere, až to potvrdíš.</p>
<article class="list"><ul class="radky">${b.world.map(w => `<li><details${w.name ? '' : ' open'}><summary><span>${e(w.name || 'Nový záznam')} <span class="s">${e(w.kind)}, ${e(w.status.toLowerCase())}</span></span></summary><div class="in">${inp(`sv.${w.id}.name`, 'Název')}<div class="dva">${sel(`sv.${w.id}.kind`, 'Druh', DRUHY_SVETA)}${sel(`sv.${w.id}.status`, 'Jak moc to platí', STAVY_FAKTU)}</div>${area(`sv.${w.id}.text`, 'Popis')}${w.from && b.chapters.some(c => c.id === w.from) ? `<p class="s">Z kapitoly ${e(nazev(b, b.chapters.find(c => c.id === w.from)))}</p>` : ''}<div class="lista">${w.status !== 'Potvrzený fakt' ? `<button class="b" data-a="potvrd-svet" data-id="${w.id}">Potvrdit</button>` : ''}<button class="b t zle" data-a="smaz-svet" data-id="${w.id}">Smazat</button></div></div></details></li>`).join('') || '<li class="s">Zatím tu nic není.</li>'}</ul></article></div>`;
  },

  krivky() {
    const b = kniha();
    return `<div class="sloup"><h1>Křivky příběhu</h1><p>Odhad AI, ne měření. Čísla od 0 do 10 můžeš přepsat. Klepnutím na bod otevřeš kapitolu.</p>
<label class="p">Co ukázat<select id="krivka">${Object.entries(KRIVKY).map(([k, l]) => `<option value="${k}"${k === krivka ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<article class="list">${krivkaSvg(b, krivka)}</article>
<ul class="radky">${b.chapters.map((c, i) => `<li class="lista mezi"><label class="roste" for="cu${i}">${i + 1}. ${e(nazev(b, c))}</label><input id="cu${i}" style="width:5rem;flex:none" type="number" min="0" max="10" inputmode="numeric" data-b="cu.${c.id}.${krivka}" value="${e(c.curve[krivka] ?? '')}"></li>`).join('')}</ul></div>`;
  },

  studio() {
    const b = kniha(), z = b.studio[studioRole] || [];
    return `<div class="sloup"><h1>AI studio</h1><label class="p">S kým se chceš poradit<select id="role">${Object.entries(ROLE).map(([k, r]) => `<option value="${k}"${k === studioRole ? ' selected' : ''}>${r[0]}</option>`).join('')}</select></label>
<div class="dva">${sel('na.krit', 'Kritičnost', [[1, 'Jemně'], [2, 'Věcně'], [3, 'Tvrdě']])}${sel('na.podrob', 'Délka odpovědí', [[1, 'Krátce'], [2, 'Středně'], [3, 'Podrobně']])}</div>
${studioRole === 'reserser' ? '<p class="upoz">Aplikace nemá přístup k internetu. Rešeršérka řekne, co ověřit a kde, ale zdroje si dohledej.</p>' : ''}
${chatBox(z, 'Rozhovor ve studiu') || '<p class="s">Zná karty postav, osnovu, svět knihy a k otázce si dohledá úryvky z rukopisu.</p>'}
<label class="p">Tvoje zpráva<textarea data-b="kn.studioDraft" placeholder="Je ta hádka ve třetí kapitole uvěřitelná?">${e(b.studioDraft)}</textarea></label>
${zas('na.studioKap', `Přiložit celou kapitolu ${e(nazev(b, kap()))}`, 'Je to ta, kterou máš otevřenou v Psaní.')}
<div class="lista"><button class="b hl" data-ai data-a="studio">Poslat</button>${mik('kn.studioDraft')}${z.length ? '<button class="b t zle" data-a="studio-smaz">Smazat rozhovor</button>' : ''}</div></div>`;
  },

  rada() {
    const b = kniha(), r = b.board;
    return `<div class="sloup"><h1>Redakční rada</h1><p>Každý napíše posudek sám za sebe, bez toho, aby viděl ostatní. Pak se to shrne, včetně toho, kde se neshodnou. Jsou to role, které hraje AI, skutečné čtenáře nenahradí.</p>
<fieldset><legend>Kdo zasedne</legend>${RADA.map(k => `<label class="zas"><input type="checkbox" name="rada" value="${k}"${['kritik', 'psycholog', 'romantika', 'dramaturg'].includes(k) ? ' checked' : ''}><span>${ROLE[k][0]}</span></label>`).join('')}</fieldset>
<label class="p">Co posoudí<select id="rada-kde"><option value="kap"${radaKde === 'kap' ? ' selected' : ''}>Kapitolu ${e(nazev(b, kap()))}</option><option value="kniha"${radaKde === 'kniha' ? ' selected' : ''}>Celou knihu</option></select></label>
<div><button class="b hl" data-ai data-a="rada">Svolat radu</button></div>
${r ? `<section class="sek"><h2>${e(r.title)}</h2>${r.synteza ? `${sez('Shodnou se', r.synteza.agree)}${sez('Neshodnou se', r.synteza.differ)}${sez('Nejzávažnější', r.synteza.worst)}${sez('Silné stránky', r.synteza.strengths)}${sez('Co změnit', r.synteza.changes)}${sez('Jak jinak to číst', r.synteza.interpretations)}` : '<p class="s">Souhrn chybí, rada nedoběhla do konce.</p>'}${r.posudky.map(p => `<details><summary>${ROLE[p.role][0]}</summary><p class="in" style="white-space:pre-wrap">${e(p.text)}</p></details>`).join('')}</section>` : ''}</div>`;
  },

  kdyby() {
    const b = kniha();
    return `<div class="sloup"><h1>Co kdyby?</h1><p>Vyzkoušej jinou verzi děje. Rukopis zůstane, jak je, dokud si variantu sama nevezmeš.</p>
<label class="p">Co kdyby…<textarea data-b="kn.whatDraft" placeholder="…mu to tajemství neřekla?">${e(b.whatDraft)}</textarea></label><div><button class="b hl" data-ai data-a="kdyby">Domyslet důsledky</button></div>
${b.whatifs.map(w => `<details class="sek"${w.stav === 'nova' ? ' open' : ''}><summary><span class="${w.stav === 'ne' ? 'hotovo' : ''}">${e(w.q)}</span></summary><div class="in"><p>${e(txt(w.r.summary))}</p>${pole2('Získá', w.r.gain)}${pole2('Ztratí', w.r.loss)}${pole2('Děj', w.r.story)}${pole2('Vztahy', w.r.relations)}${pole2('Postavy', w.r.characters)}${pole2('Chronologie', w.r.time)}${sez('Co by se muselo změnit', w.r.chapters)}<div class="lista"><button class="b" data-a="kdyby-kap" data-id="${w.id}">Udělat z toho kapitolu</button><button class="b" data-a="kdyby-stav" data-id="${w.id}" data-q="${w.stav === 'ano' ? 'nova' : 'ano'}">${w.stav === 'ano' ? 'Uložená' : 'Uložit na později'}</button><button class="b t" data-a="kdyby-stav" data-id="${w.id}" data-q="${w.stav === 'ne' ? 'nova' : 'ne'}">${w.stav === 'ne' ? 'Vrátit mezi živé' : 'Zamítnout'}</button><button class="b t zle" data-a="kdyby-smaz" data-id="${w.id}">Smazat</button></div></div></details>`).join('')}</div>`;
  },

  napady() {
    const b = kniha();
    const vaz = [['', 'K ničemu zvlášť'], ...b.characters.filter(c => c.name).map(c => ['p' + c.id, c.name]), ...b.chapters.map(c => ['k' + c.id, nazev(b, c)]), ...b.lines.filter(l => l.name).map(l => ['l' + l.id, l.name]), ...b.world.filter(w => w.name).map(w => ['s' + w.id, w.name])];
    return `<div class="sloup"><h1>Nápadník</h1><article class="list"><label class="p">Nový nápad<textarea data-b="kn.noteDraft" placeholder="Zapiš to, než to zapomeneš">${e(b.noteDraft)}</textarea></label><div class="lista"><button class="b hl" data-a="napad">Uložit nápad</button>${mik('kn.noteDraft')}</div></article>
<ul class="radky">${b.notes.map(n => `<li class="sek"><label class="p"><span class="s">${new Date(n.at).toLocaleDateString('cs-CZ')}</span><textarea data-b="nt.${n.id}.text" aria-label="Nápad">${e(n.text)}</textarea></label><div class="dva">${sel(`nt.${n.id}.kind`, 'Druh', DRUHY_NAPADU)}${sel(`nt.${n.id}.link`, 'Patří k', vaz)}</div><div class="lista"><button class="b" data-a="napad-kap" data-id="${n.id}">Udělat z toho kapitolu</button><button class="b t zle" data-a="smaz-napad" data-id="${n.id}">Smazat</button></div></li>`).join('')}</ul></div>`;
  },

  vydani() {
    const b = kniha();
    return `<div class="sloup"><h1>Vydání</h1><section class="sek"><h2>Stáhnout rukopis</h2><div class="lista"><button class="b" data-a="docx">Word</button><button class="b" data-a="epub">EPUB do čtečky</button>${UCET ? '' : '<button class="b" data-a="pdf">PDF</button>'}<button class="b" data-a="md">Markdown</button><button class="b" data-a="txt">Prostý text</button></div><p class="s">${UCET ? 'PDF uděláš z Wordu.' : 'PDF se uloží přes tisk.'} Celý projekt i s postavami a poznámkami stáhneš v Nastavení jako zálohu.</p></section>
<section class="sek"><h2>Nahrát rozepsaný rukopis</h2><p class="s">Word, Markdown nebo prostý text. Založí se z něj nová kniha, kapitoly se poznají podle nadpisů.</p><div><button class="b" data-a="import">Vybrat soubor</button><input type="file" id="rukopis" accept=".docx,.txt,.md" hidden></div></section>
<section class="sek"><h2>Texty k vydání</h2>${Object.entries(VYDANI).map(([k, v]) => `<details${b.pub[k] ? '' : ''}><summary>${v[0]}</summary><div class="in">${b.pub[k] ? area(`pu.${k}`, v[0]) : ''}<div><button class="b" data-ai data-a="vydani" data-q="${k}">${b.pub[k] ? 'Napsat znovu' : 'Navrhnout'}</button></div></div></details>`).join('')}</section></div>`;
  },
});

// ---------- přidání do Psaní ----------
function psaniNavic(b, ch) {
  const sc = sceny(ch);
  return `${ch.notes.length ? `<div class="sek"><h2>Poznámky k textu</h2>${ch.notes.map((n, i) => `<div class="nalez"><button class="cit" data-a="skoc-text" data-q="${e(n.quote)}">${e(n.quote.length > 120 ? n.quote.slice(0, 120) + '…' : n.quote)}</button><p>${e(n.text)}</p><div><button class="b t" data-a="smaz-pozn" data-n="${i}">Vyřízeno</button></div></div>`).join('')}</div>` : ''}
${sc.length ? `<details class="sek"><summary>Scény (${sc.length})</summary><div class="in"><p class="s">Scény odděluje řádek ***. Údaje doplní kontrola. Co přepíšeš, zůstane tvoje.</p><div><button class="b" data-ai data-a="vnitrek">Rozebrat vnitřní děj</button></div>${sc.map((t, i) => `<div class="nalez"><h3>${i + 1}. scéna</h3><button class="cit" data-a="skoc-text" data-q="${e(t.split('\n')[0].slice(0, 80))}">${e(t.split('\n')[0].slice(0, 80))}</button>${POLE_SCENY.map(([k, l]) => inp(`sc.${ch.id}.${i}.${k}`, l)).join('')}<details><summary>Vnitřní děj scény ${i + 1}</summary><div class="in">${vnitrniHtml(`vs.${ch.id}.${i}`, ch.scenes[i].inner)}</div></details><div class="lista"><button class="b" data-a="scena" data-n="${i}" data-q="-1"${i ? '' : ' disabled'}>Dřív</button><button class="b" data-a="scena" data-n="${i}" data-q="1"${i < sc.length - 1 ? '' : ' disabled'}>Později</button></div></div>`).join('')}</div></details>` : ''}
<details class="sek"><summary>Najít a nahradit</summary><div class="in"><label class="p">Najít<input id="najit"></label><label class="p">Nahradit za<input id="nahradit"></label><div class="lista"><button class="b" data-a="najdi-dalsi">Najít další</button><button class="b" data-a="nahrad" data-q="kap">Nahradit v kapitole</button><button class="b" data-a="nahrad" data-q="kniha">Nahradit v celé knize</button></div></div></details>`;
}

// ---------- import a export ----------
const xmlE = s => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const odst = c => c.text.split(/\n+/).filter(l => l.trim()).map(l => l.trim() === '***' ? '<p class="predel">***</p>' : `<p>${xmlE(l.trim())}</p>`).join('\n');
function epub(b) {
  const k = b.chapters.filter(c => c.text.trim()), H = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const str = (t, telo, ns = '') => `${H}<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml"${ns} xml:lang="cs" lang="cs"><head><title>${xmlE(t)}</title><style>body{line-height:1.5}p{margin:0;text-indent:1.3em}h1{margin:2em 0 1em}.predel{text-align:center;text-indent:0;margin:1em 0}</style></head><body>${telo}</body></html>`;
  return new Blob(zip([
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', `${H}<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`],
    ['OEBPS/content.opf', `${H}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="cs"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">mezi-radky-${b.id}</dc:identifier><dc:title>${xmlE(b.title || 'Kniha')}</dc:title><dc:language>cs</dc:language>${b.author ? `<dc:creator>${xmlE(b.author)}</dc:creator>` : ''}<meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${k.map((_, i) => `<item id="k${i}" href="k${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${k.map((_, i) => `<itemref idref="k${i}"/>`).join('')}</spine></package>`],
    ['OEBPS/nav.xhtml', str('Obsah', `<nav epub:type="toc"><h1>Obsah</h1><ol>${k.map((c, i) => `<li><a href="k${i}.xhtml">${xmlE(nazev(b, c))}</a></li>`).join('')}</ol></nav>`, ' xmlns:epub="http://www.idpf.org/2007/ops"')],
    ...k.map((c, i) => [`OEBPS/k${i}.xhtml`, str(nazev(b, c), `<h1>${xmlE(nazev(b, c))}</h1>\n${odst(c)}`)]),
  ]), { type: 'application/epub+zip' });
}
async function rozbal(buf, jmeno) { // jeden soubor ze ZIPu
  const d = new DataView(buf), u = new Uint8Array(buf);
  let i = u.length - 22; while (i >= 0 && d.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new Error('zip');
  let p = d.getUint32(i + 16, true);
  for (let n = d.getUint16(i + 10, true); n--;) {
    const nl = d.getUint16(p + 28, true), jm = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    if (jm === jmeno) {
      const o = d.getUint32(p + 42, true), z = o + 30 + d.getUint16(o + 26, true) + d.getUint16(o + 28, true), data = u.subarray(z, z + d.getUint32(p + 20, true));
      if (d.getUint16(p + 10, true) === 0) return new TextDecoder().decode(data);
      return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  throw new Error('zip');
}
async function nactiRukopis(f) {
  let t;
  if (/\.docx$/i.test(f.name)) {
    const x = new DOMParser().parseFromString(await rozbal(await f.arrayBuffer(), 'word/document.xml'), 'application/xml');
    t = [...x.getElementsByTagName('w:p')].map(p => { const s = p.getElementsByTagName('w:pStyle')[0], tx = [...p.getElementsByTagName('*')].map(n => (n.nodeName === 'w:t' ? n.textContent : n.nodeName === 'w:br' ? '\n' : '')).join(''); return (s && /^(heading|nadpis)/i.test(s.getAttribute('w:val')) && tx.trim() ? '# ' : '') + tx; }).join('\n');
  } else t = (await f.text()).replace(/\r\n?/g, '\n');
  const kaps = []; let c = null;
  for (const l of t.split('\n')) {
    const m = l.match(/^#{1,3}\s+(.+)$/) || l.match(/^\s*((?:\d+\.\s*kapitola|kapitola\s+\S+)(?:\s*[:.–-]?\s*.{0,60})?)\s*$/i);
    if (m) { c = novaKapitola(m[1].trim()); kaps.push(c); continue; }
    if (!c) { if (!l.trim()) continue; c = novaKapitola('Začátek'); kaps.push(c); }
    c.text += l + '\n';
  }
  kaps.forEach(k => { k.text = k.text.trim().replace(/\n{3,}/g, '\n\n'); });
  if (!kaps.some(k => k.text)) throw new Error('prázdné');
  const b = novaKniha(f.name.replace(/\.[^.]+$/, '')); b.chapters = kaps; return b;
}

// ---------- akce ----------
let smazLinkuZ = [];
const smaz = (kde, id) => { const b = kniha(), typ = Object.keys(KDE_KOSE).find(k => KDE_KOSE[k] === kde), x = b[kde].find(q => q.id === id); if (x && typ) doKose(typ, x, typ === 'linka' ? { kapitoly: smazLinkuZ } : {}); b[kde] = b[kde].filter(x => x.id !== id); zmena(); kresli(); };
Object.assign(AKCE, {
  'smaz-vztah': d => { const c = kniha().chapters.find(x => x.id === d.id), r = c.rels[+d.n]; doKose('vztah', { ...r, name: `${r.from} → ${r.to}` }, { kapitola: c.id }); c.rels.splice(+d.n, 1); zmena(); kresli(); },
  'nova-linka': () => { const b = kniha(); b.lines.push({ id: uid(), name: '', kind: b.lines.length ? 'Vedlejší' : 'Hlavní', status: 'Nápad', note: '', color: BARVY[b.lines.length % BARVY.length] }); zmena(); kresli(); },
  'linka-kap': (d, el) => { const c = kniha().chapters.find(x => x.id === d.k); c.lines = el.checked ? [...c.lines, d.id] : c.lines.filter(x => x !== d.id); zmena(); kresli(); },
  'smaz-linku': async d => { if (!await potvrd('Smazat dějovou linku?', 'Text kapitol se nezmění.', 'Smazat')) return; smazLinkuZ = kniha().chapters.filter(c => c.lines.includes(d.id)).map(c => c.id); kniha().chapters.forEach(c => { c.lines = c.lines.filter(x => x !== d.id); }); smaz('lines', d.id); },
  'novy-svet': () => { kniha().world.unshift({ id: uid(), name: '', kind: 'Místo', text: '', status: 'Pracovní nápad', from: '' }); zmena(); kresli(); },
  'potvrd-svet': d => { kniha().world.find(w => w.id === d.id).status = 'Potvrzený fakt'; zmena(); kresli(); },
  'smaz-svet': d => smaz('world', d.id),
  studio: () => { const b = kniha(), z = (b.studio[studioRole] = b.studio[studioRole] || []), role = studioRole; return posliDo(z, b, 'studioDraft', () => PROMPTY.studio(b, S.voice, Nast.data.studioKap ? kap() : null, role, z, Nast.data), `Odpovídá: ${ROLE[role][0]}`); },
  'studio-smaz': async () => { if (!prace && await potvrd('Smazat rozhovor?', 'Co sis uložila do nápadů, zůstane.', 'Smazat')) { kniha().studio[studioRole] = []; zmena(); kresli(); } },
  rozhovor: () => { const b = kniha(), c = b.characters.find(x => x.id === postavaId); return posliDo(c.talk, c, 'talkDraft', () => PROMPTY.rozhovor(b, c), `Odpovídá: ${c.name || 'postava'}`); },
  'rozhovor-smaz': async () => { if (!prace && await potvrd('Smazat rozhovor?', 'Karta postavy se nezmění.', 'Smazat')) { kniha().characters.find(x => x.id === postavaId).talk = []; zmena(); kresli(); } },
  async rada() {
    const b = kniha(), ch = radaKde === 'kap' ? kap() : null, role = [...document.querySelectorAll('[name=rada]:checked')].map(x => x.value);
    if (!sKlicem()) return hlas('Rada potřebuje klíč k AI, přes schránku by to bylo osm kopírování. Bez klíče použij posudek kapitoly v Psaní.', 9000);
    if (role.length < 2) return hlas('Vyber aspoň dva členy rady.');
    if (ch ? !ch.text.trim() : !b.chapters.some(c => c.text.trim())) return hlas('Zatím není co posoudit.');
    if (!await potvrd('Svolat radu?', `Pošle se ${role.length + 1} dotazů na AI${ch ? '' : ' a v každém kromě posledního celá kniha'}.`, 'Svolat')) return;
    const posudky = [];
    for (const r of role) { const t = await ai(PROMPTY.radaHlas(b, ch, r), { popis: `Čte: ${ROLE[r][0]}` }); if (!t) break; posudky.push({ role: r, text: t }); }
    if (!posudky.length) return;
    b.board = { title: ch ? nazev(b, ch) : 'Celá kniha', posudky, synteza: null };
    if (posudky.length === role.length) b.board.synteza = await ai(PROMPTY.radaSynteza(b, posudky), { popis: 'Shrnuju posudky', json: true });
    zmena(); kresli();
  },
  async kdyby() { const b = kniha(), q = b.whatDraft.trim(); if (!q) return hlas('Napiš, co by bylo jinak.'); const r = await ai(PROMPTY.coKdyby(b, S.voice, q), { popis: 'Domýšlím důsledky', json: true, psat: true }); if (!r) return; b.whatifs.unshift({ id: uid(), q, r, stav: 'nova' }); b.whatDraft = ''; zmena(); kresli(); },
  'kdyby-kap': d => { const w = kniha().whatifs.find(x => x.id === d.id); w.stav = 'ano'; novaKap({ title: w.q.slice(0, 60), brief: txt(w.r.brief) || txt(w.r.summary) }); },
  'kdyby-stav': d => { kniha().whatifs.find(x => x.id === d.id).stav = d.q; zmena(); kresli(); },
  'kdyby-smaz': d => smaz('whatifs', d.id),
  napad: () => { const b = kniha(); if (!b.noteDraft.trim()) return hlas('Nejdřív něco napiš.'); b.notes.unshift({ id: uid(), text: b.noteDraft.trim(), kind: 'Poznámka', link: '', at: Date.now() }); b.noteDraft = ''; zmena(); kresli(); },
  'do-napadu': d => { kniha().notes.unshift({ id: uid(), text: d.q, kind: 'Poznámka', link: postavaId ? 'p' + postavaId : '', at: Date.now() }); zmena(); hlas('Uloženo do nápadníku.'); },
  'napad-kap': d => novaKap({ brief: kniha().notes.find(n => n.id === d.id).text }),
  'smaz-napad': async d => { if (await potvrd('Smazat nápad?', 'Najdeš ho v koši v Nastavení.', 'Smazat')) smaz('notes', d.id); },
  'profil-nahraj': () => document.getElementById('profil').click(),
  'profil-stahni': () => { const v = S.voice; stahni('autorsky-profil.json', new Blob([JSON.stringify({ format: 'mezi-radky-profil', rules: v.rules, philosophy: v.philosophy, drama: v.drama, banned: v.banned, samples: v.samples.map(({ q, text, typ }) => ({ q, text, typ })), zjisteni: v.zjisteni.filter(x => x.stav === 'ano' && !x.plati).map(({ id, stav, plati, ...x }) => x), examples: v.examples.map(({ good, bad }) => ({ good, bad })), tech: v.tech }, null, 1)], { type: 'application/json' })); },
  'vyber-verzi': d => {
    const z = zkouska; zkouska = null;
    if (d.q) { const dr = z[d.q === 'a' ? 'b' : 'a']; zalohaProfilu('výběr verze'); S.voice.examples.push({ id: uid(), good: z[d.q], bad: '' }); reakce('odmítla', dr, z[d.q]); hlas('Uloženo. Vybraná verze je mezi schválenými formulacemi.'); } else hlas('Dobře, ani jedna se neuloží. Přidej víc vlastních textů, ty pomůžou nejvíc.', 6000);
    zmena(); kresli();
  },
  'profil-hist': async d => {
    const v = S.voice, h = v.historie[+d.n];
    if (await okno({ nadpis: 'Co se od té doby změnilo', telo: `<p class="s"><del>Přeškrtnuté</del> platilo tehdy, <ins>podtržené</ins> platí teď.</p><div class="rozdil">${rozdil(profilText(h.data), profilText(v))}</div>`, akce: [['vratit', 'Vrátit tehdejší profil'], ['', 'Zavřít', 't']] }) !== 'vratit') return;
    const data = JSON.parse(JSON.stringify(h.data)); zalohaProfilu('návrat ke starší verzi'); Object.assign(v, data); opravHlas(v); zmena(); kresli(); hlas('Starší profil je zpátky.');
  },
  'nove-zj': () => { S.voice.zjisteni.push({ id: uid(), text: '', zdroj: '', jistota: 'potvrzeno', vyjimka: '', plati: '', stav: 'ano', at: Date.now() }); zmena(); kresli(); },
  'smaz-zj': d => { zalohaProfilu('smazání zjištění'); S.voice.zjisteni = S.voice.zjisteni.filter(x => x.id !== d.id); zmena(); kresli(); },
  'novy-vzor': () => { S.voice.examples.push({ id: uid(), good: '', bad: '' }); zmena(); kresli(); },
  'smaz-vzor': d => { zalohaProfilu('smazání formulace'); S.voice.examples = S.voice.examples.filter(x => x.id !== d.id); zmena(); kresli(); },
  'uceni-smaz': async () => { if (await potvrd('Zapomenout reakce?', 'Autorský profil zůstane, jak je.', 'Zapomenout')) { S.voice.reakce = []; zmena(); kresli(); } },
  async uceni() {
    const v = S.voice, r = await ai(PROMPTY.uceni(v, [...v.reakce, ...upravyKapitol()]), { popis: 'Hledám, co se v tvých úpravách opakuje', json: true });
    if (!r) return;
    const z = seznam(r.changes).filter(x => x && txt(x.text).trim()), KAM = { profil: 'Zjištění', vyhybat: 'Čemu se vyhýbat', vzor: 'Schválená formulace' };
    if (!z.length) return hlas('Nic se zatím neopakuje dost na to, aby z toho bylo pravidlo.', 7000);
    if (await okno({ nadpis: 'Návrh na doplnění profilu', telo: '<p class="s">Co nezaškrtneš, to AI znovu nenavrhne.</p>' + z.map((x, i) => `<div class="zmena"><label class="zas"><input type="checkbox" id="uc${i}"><span>${KAM[x.where] || KAM.profil}, ${JISTOTA[x.certainty] || JISTOTA.hypoteza}<br><span class="s">${e(txt(x.why))}</span></span></label><textarea id="ut${i}" aria-label="Znění">${e(txt(x.text))}</textarea></div>`).join(''), akce: [['ano', 'Schválit zaškrtnuté', 'hl'], ['', 'Nic neměnit', 't']] }) !== 'ano') return;
    zalohaProfilu('schválení zjištění');
    z.forEach((x, i) => { const t = document.getElementById('ut' + i).value.trim(), ano = document.getElementById('uc' + i).checked; if (!t) return; if (!ano) { v.zjisteni.push({ id: uid(), text: t, stav: 'ne', at: Date.now(), zdroj: '', jistota: 'hypoteza', vyjimka: '', plati: '' }); return; } if (x.where === 'vyhybat') v.banned = `${v.banned.trim()}\n${t}`.trim(); else if (x.where === 'vzor') v.examples.push({ id: uid(), good: t, bad: '', puvod: 'ja' }); else v.zjisteni.push({ id: uid(), text: t, zdroj: txt(x.why), jistota: JISTOTA[x.certainty] ? x.certainty : 'hypoteza', vyjimka: txt(x.except), plati: '', stav: 'ano', at: Date.now() }); });
    zmena(); kresli(); hlas('Profil je doplněný.');
  },
  vnitrek: async () => { const b = kniha(), ch = kap(), r = await ai(PROMPTY.vnitrek(b, S.voice, ch), { popis: 'Čtu vnitřní děj scén', json: true }); if (!r) return; const t = sceny(ch); t.forEach((_, i) => { const x = seznam(r.scenes)[i] || {}, m = ch.scenes[i].inner; for (const [k] of VNITRNI) if (!(m[k] || '').trim()) m[k] = txt(x[k]); }); zmena(); kresli(); hlas('Hotovo. Rozbor je u jednotlivých scén.'); },
  dopad: () => najdiDopad(),
  'dopad-ne': () => { kap().dopadCeka = null; zmena(); kresli(); },
  'osn-ber': d => { const c = kniha().chapters.find(x => x.id === d.id); c[d.q] = c.navrhOsnovy[d.q]; delete c.navrhOsnovy[d.q]; delete c.rucne[d.q]; zmena(); kresli(); },
  'osn-nech': d => { const c = kniha().chapters.find(x => x.id === d.id); delete c.navrhOsnovy[d.q]; zmena(); kresli(); },
  'ps-ano': d => { kniha().psych.find(x => x.id === d.id).stav = 'ano'; zmena(); kresli(); },
  'ps-ne': d => { kniha().psych.find(x => x.id === d.id).stav = 'ne'; zmena(); kresli(); },
  'ps-ukaz': d => { const p = kniha().psych.find(x => x.id === d.id); if (!kniha().chapters.some(c => c.id === p.ch)) return hlas('Ta kapitola už v knize není.'); chId = p.ch; jdi('psani'); skoc(p.quote); },
  'zn-smaz': d => { kniha().facts.find(f => f.id === d.id).lide[d.k].splice(+d.n, 1); zmena(); kresli(); },
  'taji-smaz': d => { kniha().facts.find(f => f.id === d.id).taji.splice(+d.n, 1); zmena(); kresli(); },
  'fakt-smaz': d => { const b = kniha(), f = b.facts.find(x => x.id === d.id); for (const c of b.chapters) c.smazane = [...c.smazane, norma(f.text)].slice(-60); smaz('facts', d.id); },
  'smaz-pozn': d => { const c = kap(); doKose('pozn', c.notes[+d.n], { kapitola: c.id }); c.notes.splice(+d.n, 1); zmena(); kresli(); },
  async poznamka() { const ch = kap(), q = ch.text.slice(...vyber).trim(); if (!q) return hlas('Nejdřív v textu označ místo, ke kterému poznámka patří.'); if (await okno({ nadpis: 'Poznámka k označenému', telo: '<label class="p">Poznámka<textarea id="pozn"></textarea></label>', akce: [['ok', 'Uložit poznámku', 'hl'], ['', 'Zrušit', 't']] }) !== 'ok') return; const t = document.getElementById('pozn').value.trim(); if (t) { ch.notes.push({ quote: q, text: t }); zmena(); kresli(); } },
  async korektura() { const ch = kap(); if (!ch.text.trim()) return hlas('Kapitola je zatím prázdná.'); const r = await ai(PROMPTY.korektura(ch), { popis: 'Dělám korekturu', json: true }); if (r) { if (!seznam(r.edits).length) hlas('Korektorka nenašla žádnou chybu.'); else await posudZmeny(ch, r.edits, 'Korektura'); } },
  scena: d => { const ch = kap(), t = sceny(ch), i = +d.n, j = i + +d.q; if (prace) return hlas('Nejdřív nech AI dokončit práci.'); verze(ch, 'před přesunem scény'); [t[i], t[j]] = [t[j], t[i]]; [ch.scenes[i], ch.scenes[j]] = [ch.scenes[j], ch.scenes[i]]; ch.text = t.join('\n\n***\n\n'); zmena(); kresli(); },
  'najdi-dalsi': () => { const q = document.getElementById('najit').value, t = document.getElementById('text').value; if (!q) return hlas('Napiš, co hledáš.'); const l = t.toLowerCase(); let i = l.indexOf(q.toLowerCase(), vyber[1]); if (i < 0) i = l.indexOf(q.toLowerCase()); if (i < 0) return hlas('V téhle kapitole to není.'); skoc(t.slice(i, i + q.length), i); },
  async nahrad(d) {
    const b = kniha(), q = document.getElementById('najit').value, z = document.getElementById('nahradit').value; if (!q) return hlas('Napiš, co hledáš.'); if (prace) return hlas('Nejdřív nech AI dokončit práci.');
    const kde = (d.q === 'kniha' ? b.chapters : [kap()]).filter(c => c.text.includes(q)), n = kde.reduce((s, c) => s + c.text.split(q).length - 1, 0);
    if (!n) return hlas('Přesně tohle v textu není.');
    if (!await potvrd('Nahradit?', `„${q}“ se nahradí za „${z}“. Výskytů: ${n}, kapitol: ${kde.length}.`, 'Nahradit')) return;
    kde.forEach(c => { verze(c, 'před nahrazením'); c.text = c.text.split(q).join(z); }); zmena(); kresli(); hlas(`Nahrazeno: ${n}×.`);
  },
  klid: () => { document.body.classList.toggle('klid'); if (document.body.classList.contains('klid')) { const t = document.getElementById('text'); if (t) t.focus(); } },
  panel: d => { document.body.classList.toggle('bez-' + d.q); },
  porovnej: async d => { const ch = kap(), v = ch.versions[+d.n]; const o = await okno({ nadpis: 'Co se změnilo', telo: `<p class="s"><del>Přeškrtnuté</del> bylo ve starší verzi, <ins>podtržené</ins> je v té dnešní.</p><div class="rozdil">${rozdil(v.text, ch.text)}</div>`, akce: [['vratit', 'Vrátit starší verzi'], ['', 'Zavřít', 't']] }); if (o === 'vratit') AKCE.verze(d); },
  'smaz-z-kap': d => { const c = kniha().chapters.find(x => x.id === d.id), [x] = c[d.q].splice(+d.n, 1); c.smazane = [...c.smazane, norma(x.what || x.term)].slice(-60); zmena(); kresli(); },
  foto: () => document.getElementById('foto').click(),
  'smaz-foto': () => { kniha().characters.find(x => x.id === postavaId).photo = ''; zmena(); kresli(); },
  epub: () => (kniha().chapters.some(c => c.text.trim()) ? stahni(jmenoSouboru(kniha().title) + '.epub', epub(kniha())) : hlas('Zatím není co stáhnout.')),
  md: () => { const b = kniha(); stahni(jmenoSouboru(b.title) + '.md', new Blob([`# ${b.title}\n\n` + b.chapters.filter(c => c.text.trim()).map(c => `## ${nazev(b, c)}\n\n${c.text.split(/\n+/).join('\n\n').replace(/^\*\*\*$/gm, '\\*\\*\\*')}`).join('\n\n')], { type: 'text/markdown;charset=utf-8' })); },
  pdf: () => { const b = kniha(), t = document.getElementById('tisk'); t.innerHTML = `<h1 class="tit">${e(b.title)}</h1>` + b.chapters.filter(c => c.text.trim()).map(c => `<h1>${e(nazev(b, c))}</h1>${odst(c)}`).join(''); window.print(); },
  import: () => document.getElementById('rukopis').click(),
  async vydani(d) { const b = kniha(); if (b.pub[d.q] && !await potvrd('Napsat znovu?', 'Současné znění se nahradí.', 'Napsat znovu')) return; const r = await ai(PROMPTY.vydani(b, S.voice, d.q), { popis: `Připravuju: ${VYDANI[d.q][0]}`, psat: true }); if (r) { b.pub[d.q] = r; zmena(); kresli(); } },
});

document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.id === 'krivka') { krivka = t.value; kresli(); }
  if (t.id === 'role') { studioRole = t.value; kresli(); }
  if (t.id === 'profil' && t.files[0]) { try { await nactiProfil(t.files[0]); } catch { hlas('Tenhle soubor není autorský profil.'); } finally { t.value = ''; } }
  if (t.id === 'rada-kde') radaKde = t.value;
  if (t.dataset.b && t.dataset.b.startsWith('cu.')) kresli();
  if (/^(re|li|sv)\./.test(t.dataset.b || '') && t.tagName === 'SELECT') kresli();
  if (t.id === 'foto' && t.files[0]) { const c = kniha().characters.find(x => x.id === postavaId); try { c.photo = await zmensi(t.files[0], 480); zmena(); kresli(); } catch { hlas('Tenhle obrázek nejde otevřít. Zkus JPG nebo PNG.'); } }
  if (t.id === 'rukopis' && t.files[0]) { try { const b = await nactiRukopis(t.files[0]); if (prace) return hlas('Nejdřív nech AI dokončit práci.'); S.books.push(b); S.current = b.id; chId = null; zmena(); jdi('osnova'); hlas(`Rukopis je nahraný jako nová kniha. Kapitol: ${b.chapters.length}.`, 7000); } catch { hlas('Ze souboru se nepodařilo přečíst žádný text. Zkus .docx, .txt nebo .md.', 7000); } finally { t.value = ''; } }
});
document.addEventListener('input', ev => { if (ev.target.id === 'mapa-cas') { mapaKap = kniha().chapters[+ev.target.value].id; kresli(); document.getElementById('mapa-cas').focus(); } });
document.addEventListener('submit', ev => {
  if (ev.target.dataset.f === 'fakt') { const x = ev.target.x.value.trim(); if (x) { kniha().facts.unshift({ id: uid(), text: x, od: '', ctenar: '', lide: {}, taji: [], rucne: true }); zmena(); kresli(); } return; }
  if (ev.target.dataset.f === 'zna') {
    const q = ev.target, f = kniha().facts.find(x => x.id === q.dataset.id); f.rucne = true;
    if (q.stav.value === 'taji') { if (!q.pred.value || q.pred.value === q.kdo.value) return hlas('Vyber, před kým to tají.'); f.taji.push({ kdo: q.kdo.value, pred: [q.pred.value], od: q.od.value, rucne: true }); } else { const l = f.lide[q.kdo.value] = (f.lide[q.kdo.value] || []).filter(z => z.od !== q.od.value); l.push({ stav: q.stav.value, od: q.od.value, jak: q.jak.value.trim(), rucne: true }); }
    zmena(); kresli(); return;
  }
  if (ev.target.dataset.f !== 'vztah') return;
  const b = kniha(), f = ev.target, k = b.chapters.find(c => c.id === mapaKap) || b.chapters[b.chapters.length - 1];
  if (f.x.value === f.y.value) return hlas('Vyber dvě různé postavy.');
  const X = b.characters.find(c => c.id === f.x.value), Y = b.characters.find(c => c.id === f.y.value);
  k.rels = k.rels.filter(r => !(r.fromId === X.id && r.toId === Y.id));
  k.rels.push({ from: X.name, to: Y.name, fromId: X.id, toId: Y.id, kind: f.z.value, strength: 3, feels: '', shows: '', hides: '', rucne: true }); zmena(); kresli();
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !DLG.open) document.body.classList.remove('klid'); if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('g[data-a]')) { ev.preventDefault(); ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
// přetahování kapitol myší v levém panelu
let tahnu = null;
document.addEventListener('dragstart', ev => { const b = ev.target.closest && ev.target.closest('nav .kap [data-id]'); if (b) { tahnu = b.dataset.id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ''); } });
document.addEventListener('dragover', ev => { if (tahnu && ev.target.closest('nav .kap [data-id]')) ev.preventDefault(); });
document.addEventListener('dragend', () => { tahnu = null; });
document.addEventListener('drop', ev => { const n = tahnu && ev.target.closest('nav .kap [data-id]'); if (!n) return; ev.preventDefault(); const b = kniha(), c = b.chapters.find(x => x.id === tahnu), i = b.chapters.findIndex(x => x.id === n.dataset.id); tahnu = null; if (b.chapters[i] === c) return; b.chapters = b.chapters.filter(x => x !== c); b.chapters.splice(i, 0, c); zmena(); kresli(); });

if (!UCET && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
