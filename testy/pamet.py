"""Zkoušky paměti knihy: přejmenování, ručně psané údaje, kdo co ví, dopady změn, rozhovor bez budoucnosti, profil v zadáních.
Jen vymyšlená data. Spuštění z kořene repozitáře: python3 testy/pamet.py"""
import json,subprocess,tempfile,shutil,http.server,threading
from playwright.sync_api import sync_playwright
D=tempfile.mkdtemp(); shutil.copy('index.html',D+'/index.html')
open(D+'/stara.html','wb').write(subprocess.check_output(['git','show','ca9f28d:index.html']))
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=D,**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8125),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
fail=[]
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m); c or fail.append(m)
odp={'x':{}}; reqs=[]
def cl(r):
    h={'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'text/event-stream'}
    if r.request.method=='OPTIONS': return r.fulfill(status=204,headers=h)
    reqs.append(json.loads(r.request.post_data)); a=json.dumps(odp['x'],ensure_ascii=False)
    ev=[{"type":"message_start","message":{"usage":{"input_tokens":1}}},{"type":"content_block_delta","delta":{"type":"text_delta","text":a}},{"type":"message_delta","delta":{"stop_reason":"end_turn"}}]
    r.fulfill(status=200,headers=h,body=''.join(f"data: {json.dumps(x)}\n\n" for x in ev))
T1='Klára vešla do kuchyně. Marek mlčel.\n\n***\n\nMarek seděl v autě a četl dopis. Věděl, že dostal výpověď.'
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome'); c=br.new_context(viewport={'width':390,'height':844}); c.route('https://api.anthropic.com/**',cl)
    g=c.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); g.on('dialog',lambda d:d.accept())
    J=lambda s:g.evaluate('()=>{'+s+'}'); cekej=lambda:g.wait_for_function if False else [g.wait_for_timeout(100) for _ in range(5)]
    def hotovo():
        g.wait_for_timeout(150)
        for _ in range(60):
            if not g.evaluate('!!prace'): break
            g.wait_for_timeout(100)
        g.wait_for_timeout(100)
    # převod dat z předchozí verze
    g.goto('http://127.0.0.1:8125/stara.html'); g.wait_for_timeout(900)
    g.evaluate("""async t=>{const b=kniha(),k=b.chapters[0];b.title='Zkouška';b.characters.push(novaPostava({id:'k',name:'Klára',never:'Nečetla by cizí dopisy'}),novaPostava({id:'m',name:'Marek',past:'MARKOVO TAJEMSTVÍ'}));k.text=t;k.summary='Moje ruční shrnutí';k.scenes=[{pov:'Klára',where:'',when:'',present:'Klára, Marek',purpose:'',mood:''},{pov:'Marek',where:'',when:'',present:'Marek',purpose:'',mood:''}];k.rels=[{from:'Klára',to:'Marek',kind:'Láska',strength:4,feels:'',shows:'',hides:'',rucne:true}];k.states=[{name:'Klára',state:'unavená'}];S.voice.tech={soukupova:2,hartl:0,tomforde:1};S.voice.samples=[{id:'a',q:'Koš (fikce, pracovní ukázka)',text:'PRÓZA'},{id:'b',q:'Vyprávěj',text:'ŘEČ'}];zmena();await uloz()}""",T1)
    g.goto('http://127.0.0.1:8125/index.html'); g.wait_for_timeout(900)
    ok(J("const k=kap(),r=k.rels[0];return r.fromId==='k'&&r.toId==='m'&&k.states[0].kdo==='k'&&k.rucne.summary===true&&k.text.includes('Marek seděl')"),'převod: vztahy a stavy dostaly identifikátory, shrnutí je chráněné')
    ok(J("const t=S.voice.tech;return t.proud===2&&t.dva===1&&!('soukupova' in t)&&S.voice.samples[0].typ==='beletrie'&&S.voice.samples[1].typ==='rec'"),'převod: techniky bez jmen autorů, druhy textů')
    # přejmenování
    J("jdi('postavy')"); g.click('[data-a=postava] >> nth=0'); g.fill('.nadpis','Eliška'); g.press('.nadpis','Tab'); g.wait_for_timeout(700)
    ok(J("const b=kniha(),k=b.chapters[0];return b.characters[0].name==='Eliška'&&k.rels[0].from==='Eliška'&&k.states[0].name==='Eliška'&&b.characters[0].byvala.includes('Klára')&&kdoJe(b,'Klára').id==='k'"),'přejmenování drží vztahy, stavy i staré jméno'); ok('co se s ní děje' in g.inner_text('main').lower(),'historie postavy zůstala vidět')
    # kontrola
    odp['x']={"findings":[],"outline":{"summary":"Shrnutí od AI","goal":"klid"},"timeline":[{"when":"ráno","what":"Eliška přišla","scene":1},{"when":"večer","what":"Marek čte dopis","scene":2}],"scenes":[{"mood":"ticho"},{"mood":"tíha"}],"relations":[{"from":"Klára","to":"Marek","kind":"Nedůvěra","strength":2,"scene":1},{"from":"Marek","to":"Eliška","kind":"Láska","strength":3,"hides":"výpověď","scene":2}],"states":[{"name":"Klára","state":"nejistá","scene":1},{"name":"Marek","state":"bez práce","scene":2}],"knowledge":[{"id":"","fact":"Marek dostal výpověď","who":"Marek","status":"vi","how":"z dopisu","hidden_from":["Klára"],"reader":True,"scene":2}],"psychology":[{"name":"Marek","area":"sebeklam","claim":"Myslí si, že to zvládne sám","certainty":"fakt","quote":"Marek seděl v autě","scene":2},{"name":"Marek","area":"povaha","claim":"Vymyšlené","certainty":"hypoteza","quote":"tohle v textu není","scene":1}],"curve":{"tension":6},"explained":[{"term":"Výpověď","how":"z dopisu"}]}
    J("Object.assign(Nast.data,{provider:'claude',claudeKey:'k'});kap().curve.tension=2;kap().curveR.tension=true;jdi('psani')"); g.click('[data-a=kontrola]'); hotovo()
    ok(J("const k=kap();return k.summary==='Moje ruční shrnutí'&&k.navrhOsnovy.summary==='Shrnutí od AI'&&k.goal==='klid'"),'ruční shrnutí zůstalo, AI ho jen navrhuje'); ok(J("return kap().curve.tension===2"),'ruční hodnota křivky zůstala')
    ok(J("const k=kap();return k.rels.length===2&&k.rels[0].kind==='Láska'&&k.findings.some(f=>f.problem.includes('ručně zapsaný'))"),'ruční vztah zůstal a hlídač upozornil na rozdíl')
    ok(J("const k=kap();return k.timeline[1].z.s===k.scenes[1].id&&k.timeline[1].z.h===otisk(k.text)"),'zjištění ví, z které scény a verze textu je')
    ok(J("const p=kniha().psych;return p.length===1&&p[0].stav==='ceka'&&p[0].typ!=='fakt'"),'závěr bez dohledatelné citace se nezapíše, AI nic neprohlásí za fakt'); ok(J("return !postavyBlok(kniha(),null).includes('zvládne sám')"),'neschválený závěr se nepoužívá')
    J("jdi('osnova')"); g.click('[data-a=osn-nech]'); J("jdi('postavy');postavaId='m';kresli()"); g.click('[data-a=ps-ano]'); ok(J("return postavyBlok(kniha(),null).includes('zvládne sám (domněnka)')"),'schválený závěr se používá i s mírou jistoty'); g.screenshot(path=D+'/a.png',full_page=True)
    # kdo co ví
    ok(J("const f=kniha().facts[0];return f.lide.m[0].stav==='vi'&&f.taji[0].pred[0]==='k'&&f.ctenar===kap().id"),'kdo co ví: Marek ví, tají to před Eliškou, čtenář ví')
    J("jdi('znalosti')"); g.click('main summary'); g.select_option('form[data-f=zna] [name=stav]','myli'); g.fill('form[data-f=zna] [name=jak]','že má dovolenou'); g.click('form[data-f=zna] button'); g.wait_for_timeout(100); ok('mýlí se' in g.inner_text('table') and g.evaluate('document.documentElement.scrollWidth<=innerWidth'),'ruční zápis omylu')
    g.fill('form[data-f=fakt] [name=x]','Druhá skutečnost'); g.click('form[data-f=fakt] button'); ok(J("const b=kniha();const r=b.facts.length===2&&!b.known.length;b.facts.shift();return r"),'přidání skutečnosti nezapíše nic jinam')
    J("jdi('vztahy')"); g.click('form[data-f=vztah] button'); ok(J("const b=kniha();return !b.known.length&&kap().rels.filter(r=>r.rucne).length===1"),'přidání vztahu nezapíše nic jinam'); J("kap().rels.find(r=>r.fromId==='k').kind='Láska'")
    J("jdi('psani')"); g.click('[data-a=kontrola]'); hotovo(); ok(J("const b=kniha(),f=b.facts[0];return b.facts.length===1&&f.lide.k[0].jak==='že má dovolenou'&&f.lide.m.length===1&&f.taji.length===1&&b.psych.length===1"),'opakovaná kontrola nic nezdvojí a ruční nechá')
    J("const b=kniha();AKCE['smaz-z-kap']({id:kap().id,q:'timeline',n:0})"); g.click('[data-a=kontrola]'); hotovo(); ok(J("return kap().timeline.length===1"),'co autorka smazala, další kontrola nevrátí')
    # scény
    ok(J("const k=kap(),a=k.scenes.map(s=>s.id);k.scenes[1].inner.memory='táta';k.text='Úplně nová scéna.\\n\\n***\\n\\n'+k.text;sceny(k);const b=k.scenes.map(s=>s.id);const r=b[1]===a[0]&&b[2]===a[1]&&k.scenes[2].inner.memory==='táta';k.text=k.text.split('\\n\\n***\\n\\n').slice(1).join('\\n\\n***\\n\\n');sceny(k);return r&&k.scenes[0].id===a[0]"),'scéna si drží údaje, i když před ni přibude jiná')
    # rozhovor bez budoucnosti a cizích tajemství
    J("const b=kniha();b.chapters.push({...novaKapitola('Druhá'),text:'Eliška našla dopis. Marek odjel do Brna.',summary:'BUDOUCÍ ODHALENÍ',states:[{name:'Eliška',kdo:'k',state:'v šoku'}],pov:'Eliška'});b.facts.push({id:'f2',text:'BUDOUCÍ FAKT',od:b.chapters[1].id,ctenar:'',lide:{k:[{stav:'vi',od:b.chapters[1].id,jak:''}]},taji:[]});b.characters[0].moment=b.chapters[0].id;zmena()")
    s=J("const b=kniha(),q=PROMPTY.rozhovor(b,{...b.characters[0],talk:[{kdo:'ja',text:'?'}]});return q.system+q.user")
    ok('BUDOUCÍ' not in s,'rozhovor: nic z budoucnosti'); ok('MARKOVO TAJEMSTVÍ' not in s and 'výpověď' not in s and 'čte dopis' not in s,'rozhovor: žádná cizí tajemství'); ok('že má dovolenou' in s and 'Láska' in s,'rozhovor: zná svůj omyl a svůj vztah')
    s=J("const b=kniha(),m=b.characters[1];m.moment=b.chapters[0].id;const q=PROMPTY.rozhovor(b,{...m,talk:[{kdo:'ja',text:'?'}]});return q.user"); ok('výpověď' in s and 'Tají před Eliška' in s,'rozhovor: Marek své tajemství zná')
    # změna starší kapitoly
    J("chId=null;const k=kap();const t=document.getElementById('text')||null;k.text=k.text.replace('Věděl, že dostal výpověď.','Dostal povýšení.');zmena();jdi('psani')"); x=g.inner_text('.okraj'); ok('stojí na ní další věci' in x and J("const d=dopad(kniha(),kap());return d.znalosti.length===1&&d.dalsi.length===1&&d.vztahy.length===2"),'změna ukáže, co na kapitole stojí')
    odp['x']={"outline":{"summary":"Povýšení"}}; g.click('[data-a=kontrola]'); hotovo(); ok(J("return !!kap().dopadCeka&&kniha().facts.every(f=>f.text!=='Marek dostal výpověď'||f.rucne)"),'po kontrole zbývá ověřit další kapitoly')
    odp['x']={"findings":[{"chapter":1,"severity":"vazne","nature":"chyba","quote":"Eliška našla dopis.","problem":"Dopis už není o výpovědi","fix":"x"},{"chapter":1,"quote":"není v textu","problem":"y"}]}; g.click('summary:has-text("nejsou ověřené")'); g.click('[data-a=dopad]'); hotovo(); q=reqs[-1]['messages'][0]['content']
    ok('dostal výpověď' in q and 'Dostal povýšení' in q,'porovnává se staré a nové znění'); ok(J("const f=kniha().chapters[1].findings;return f.length===1&&f[0].problem.includes('kvůli změně')&&!kap().dopadCeka&&kniha().chapters[1].text==='Eliška našla dopis. Marek odjel do Brna.'"),'rozpor je u druhé kapitoly, rukopis beze změny')
    # vyhledávání
    ok(J("const b=kniha();b.chapters[1].text='Babička pekla koláče.\\n\\n***\\n\\nMarek v Brně prodal auto a koupil kolo.';const r=hledej(b,'Kdo prodával auto?');return r[0].scena===2&&r[0].ch===b.chapters[1]"),'hledání najde scénu i v jiném tvaru slova'); ok(J("const b=kniha();return hledej(b,'co se děje ve druhé kapitole s Markem')[0].ch===b.chapters[1]&&zaznamy(b,'jaké má Marek tajemství a stav').length>0"),'hledání zná jména, číslo kapitoly a zapsané skutečnosti')
    # profil ve všech zadáních
    r=g.evaluate("""()=>{const v=S.voice,b=kniha(),k=kap(),c=b.characters[0];v.rules='PROFIL_JAZYK';v.drama='PROFIL_DRAMA';b.styl='ODCHYLKA';v.reakce=[{typ:'přepsala',navrh:'AIVERZE',vysledek:'JEJIVERZE'},{typ:'odmítla',navrh:'ODMITNUTO',vysledek:'z'}];k.brief='x';k.inner={future:'PLÁN_NITRA'};
      const f={type:'postava',quote:'a',problem:'b',fix:'c'},z=[{kdo:'ja',text:'x'}],P=PROMPTY;c.chat=z;
      const o={psani:P.psani(b,v,k,{delka:9}),zadani:P.zadani(b,v,k),kontrola:P.kontrola(b,v,k),oprava:P.oprava(b,v,k,f),prepis:P.prepis(b,v,k,'a','b'),vetve:P.vetve(b,v,k),posudek:P.posudek(b,v,k),postava:P.postavaChat(b,c),kostra:P.kostra(b,v),studio:P.studio(b,v,k,'psycholog',z,Nast.data),rada:P.radaHlas(b,k,'kritik'),kdyby:P.coKdyby(b,v,'q'),proc:P.procNe(b,v,k,'a'),vydani:P.vydani(b,v,'anotace'),dopad:P.dopad(b,v,k,'s',[b.chapters[1]]),vnitrek:P.vnitrek(b,v,k),zkouska:P.zkouskaHlasu(v,'t')};
      const bez=Object.keys(o).filter(n=>!(o[n].system.includes('PROFIL_JAZYK')&&o[n].system.includes('PROFIL_DRAMA')&&o[n].system.includes('ODCHYLKA')));const vse=JSON.stringify(o);return {bez,und:/undefined|\\[object/.test(vse),ps:o.psani.system+o.psani.user}}""")
    ok(r['bez']==[] and not r['und'],'profil je ve všech 17 zadáních '+str(r['bez'])); s=r['ps']; ok(s.index('<jak_prepsala')<s.index('<jeji_vlastni_proza>')<s.index('<jak_mluvi') and 'PRÓZA' in s and 'JEJIVERZE' in s and 'ODMITNUTO' in s and 'PLÁN_NITRA' in s,'druhy textů jsou oddělené, plán nitra jde do psaní'); ok('nejsou absolutní zákaz' in s,'hranice postavy nejsou zákaz')
    ok(g.evaluate("()=>{const b=novaKniha('Jiná');b.styl='';S.books.push(b);S.current=b.id;const v=!vrstvy(S.voice).includes('ODCHYLKA');S.current=S.books[0].id;return v}"),'dvě knihy, dva různé styly'); ok(all(x not in open(D+'/index.html',encoding='utf8').read() for x in ['Soukupov','Tomforde']),'v aplikaci nejsou jména autorů')
    g.evaluate("()=>{ulozeno=false;return uloz()}"); g.reload(); g.wait_for_timeout(900); ok(J("return kniha().facts.length>0&&kniha().psych.length===1&&kap().rels[0].fromId==='k'"),'po novém otevření všechno drží')
    for t in ['psani','postavy','osnova','vztahy','znalosti','svet','hlas','nastaveni']:
        J(f"jdi('{t}')"); g.wait_for_timeout(60); ok(g.evaluate('document.documentElement.scrollWidth<=innerWidth'),'na šířku telefonu: '+t)
    J("jdi('postavy');postavaId='m';kresli()"); g.screenshot(path=D+'/b.png',full_page=True); J("jdi('znalosti')"); g.screenshot(path=D+'/c.png'); g.set_viewport_size({'width':430,'height':932}); J("jdi('psani')"); g.screenshot(path=D+'/d.png'); ok(g.evaluate('document.documentElement.scrollWidth<=innerWidth'),'430 px')
    ok(not errs,'bez chyb v konzoli '+str(errs)[:300]); br.close()
print('FAIL:',fail); print(D)
