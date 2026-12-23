"""Zkoušky ochrany rukopisu. Jen vymyšlená data, vlastní dočasný server, na web ani GitHub se nic neposílá.
Spuštění z kořene repozitáře: python3 testy/ochrana.py (potřebuje playwright, pillow a Chrome)"""
import subprocess,tempfile,os,shutil
from PIL import Image
D=tempfile.mkdtemp(); shutil.copy('index.html',D+'/index.html')
open(D+'/stara.html','wb').write(subprocess.check_output(['git','show','e9da6c5:index.html'])) # verze před ochranou, kvůli migraci
Image.new('RGB',(1170,2532),'#dde').save(D+'/s.png')
import json,base64,http.server,threading
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=D,**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8124),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
U='http://127.0.0.1:8124/'; fail=[]
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m); c or fail.append(m)
gh={'sha':'','data':None,'n':0}
def ghroute(r):
    h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}; q=r.request; J=lambda o,s=200:r.fulfill(status=s,headers=h,json=o)
    if q.method=='OPTIONS': return r.fulfill(status=204,headers=h)
    if q.method=='PUT':
        b=json.loads(q.post_data)
        if gh['sha'] and b.get('sha')!=gh['sha']: return J({},409)
        gh['n']+=1; gh['data']=base64.b64decode(b['content']).decode(); gh['sha']=f"s{gh['n']}"; return J({'content':{'sha':gh['sha']}},201)
    if q.url.endswith('/contents/'): return J([{'name':'kniha.json','sha':gh['sha']}] if gh['sha'] else {},200 if gh['sha'] else 404)
    if q.url.endswith('kniha.json'): return r.fulfill(status=200,headers=h,body=gh['data'])
    return J({'private':True})
rezim={'v':'useknout'}
def cl(r):
    h={'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'text/event-stream'}
    if r.request.method=='OPTIONS': return r.fulfill(status=204,headers=h)
    if rezim['v']=='viset': rezim['r']=r; return
    ev=[{"type":"message_start","message":{"usage":{"input_tokens":1}}},{"type":"content_block_delta","delta":{"type":"text_delta","text":"Půlka návrhu od"}}]
    if rezim['v']=='nesmysl': ev[1]['delta']['text']='Omlouvám se, tady je {"findings": [rozbité'; ev+=[{"type":"message_delta","delta":{"stop_reason":"end_turn"}}]
    r.fulfill(status=200,headers=h,body=''.join(f"data: {json.dumps(x)}\n\n" for x in ev))
def mk(br,**k):
    c=br.new_context(viewport={'width':390,'height':844},accept_downloads=True,**k); c.route('https://api.github.com/**',ghroute); c.route('https://api.anthropic.com/**',cl); return c
def novy(c,u=U):
    g=c.new_page(); g.errs=[]; g.on('pageerror',lambda e:g.errs.append(str(e))); g.on('dialog',lambda d:d.accept()); g.goto(u); g.wait_for_timeout(700); return g
T='[data-b="ch.text"]'
def cek(g,x):
    for _ in range(60):
        if g.evaluate(x): return True
        g.wait_for_timeout(100)
    return False
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    # 1 migrace
    c=mk(br); g=novy(c,U+'stara.html')
    g.evaluate("""(async()=>{const b=kniha(),k=b.chapters[0];b.title='Stará kniha';k.text='Text ze staré verze';k.versions=[{text:'Ještě starší',at:5,why:'x'}];b.characters.push(novaPostava({name:'Ema'}));S.voice.samples.push({id:'v1',q:'',text:'moje'});Nast.data.claudeKey='sk-ant-STARY';Nast.save();zmena();await uloz()})()"""); g.close()
    g=novy(c); ok(g.input_value(T)=='Text ze staré verze' and g.evaluate("kap().versions[0].text==='Ještě starší'&&kniha().characters[0].name==='Ema'"),'migrace: text, starší verze i postavy zůstaly')
    ok(g.evaluate("Nast.data.claudeKey==='sk-ant-STARY'&&Nast.data.pamatovat==='trvale'"),'migrace: uložený klíč nezmizel')
    ok(g.evaluate("Uloziste.vse('snimek:').then(x=>x.some(y=>y[1].proc.includes('aktualizací')&&y[1].stav.books[0].chapters[0].versions.length===1))"),'migrace: snímek před aktualizací')
    ok(g.evaluate("DB.get('stav').then(s=>!('versions' in s.books[0].chapters[0]))"),'verze leží zvlášť'); g.reload(); g.wait_for_timeout(700); ok(g.evaluate("kap().versions.length===1"),'verze po dalším otevření')
    # 2 rychlé zavření
    g.fill(T,'Psáno těsně před zavřením'); g.close(run_before_unload=False); g=novy(c); ok(g.input_value(T)=='Psáno těsně před zavřením','rychlé zavření hned po napsání')
    g.evaluate("(()=>{Uloziste.uloz=()=>new Promise(()=>{});const t=document.querySelector('[data-b=\"ch.text\"]');t.value='Uspáno';t.dispatchEvent(new Event('input',{bubbles:true}));Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))})()"); g.close(run_before_unload=False); g=novy(c); ok(g.input_value(T)=='Uspáno','uspání: databáze nestihla, zachránil deník'); ok(g.evaluate("localStorage.getItem('psani-knihy-denik')===null"),'deník se po uložení smaže')
    # průběžné verze
    n=g.evaluate('kap().versions.length'); g.evaluate("kap().versions[0].at=Date.now()-11*60000"); g.type(T,' a dál'); m=g.evaluate('kap().versions.length'); ok(m==n+1 and g.evaluate("kap().versions[0].auto===true"),f'průběžná verze při ručním psaní ({n}→{m}, ne za každé písmeno)')
    g.fill(T,'x'*900); g.fill(T,'zbytek'); ok(g.evaluate("kap().versions[0].text.length===900"),'velké smazání uloží verzi')
    g.evaluate("(()=>{Nast.data.maxVerzi=5;const c=kap();c.versions=[];verze(c,'důležitá');for(let i=0;i<9;i++){c.text='t'+i;verze(c,'a',true)}})()"); ok(g.evaluate("kap().versions.length===5&&kap().versions.some(v=>v.why==='důležitá')"),'limit maže nejdřív automatické'); g.evaluate("Nast.data.maxVerzi=50;kap().text='zbytek';zmena();kresli()")
    # stav ukládání
    ok(cek(g,"document.getElementById('ulozeni').textContent==='Uloženo v zařízení'"),'stav: uloženo'); g.evaluate("window._u=Uloziste.uloz;Uloziste.uloz=()=>Promise.reject(new Error('plno'));zmena()"); ok(cek(g,"document.getElementById('ulozeni').textContent==='Chyba ukládání'"),'stav: chyba ukládání'); ok(g.evaluate("!!localStorage.getItem('psani-knihy-denik')"),'při chybě drží deník'); g.evaluate("(()=>{Uloziste.uloz=window._u})()"); g.wait_for_timeout(5600); ok(g.inner_text('#ulozeni')=='Uloženo v zařízení','po chybě se samo dožene')
    # offline
    c.set_offline(True); g.fill(T,'Psáno bez internetu'); g.wait_for_timeout(900); c.set_offline(False); g.reload(); g.wait_for_timeout(700); ok(g.input_value(T)=='Psáno bez internetu','psaní bez internetu')
    # 3 dvě okna
    h=c.new_page(); h.errs=[]; h.on('pageerror',lambda e:h.errs.append(str(e))); h.on('dialog',lambda d:d.accept()); g.fill(T,'Z prvního okna'); h.goto(U); h.wait_for_selector('dialog[open]'); ok('jiném okně' in h.inner_text('dialog'),'druhé okno se zastaví'); h.click('dialog button[value=tady]'); ok(cek(h,"!document.getElementById('dlg').open"),'převzetí'); h.wait_for_timeout(300); ok(h.input_value(T)=='Z prvního okna','druhé má i to nejnovější z prvního'); ok(g.is_visible('dialog') and 'v jiném okně' in g.inner_text('dialog'),'první okno čeká')
    h.fill(T,'Z druhého okna'); h.wait_for_timeout(800); g.evaluate("(()=>{neaktivni=false;ulozeno=false;S.books[0].chapters[0].text='PŘEPIS';S.rev+=50;return uloz()})()"); h.wait_for_timeout(300); ok(h.evaluate("DB.get('stav').then(s=>s.books[0].chapters[0].text==='Z druhého okna')"),'staré okno nic nepřepíše, ani kdyby chtělo'); ok(h.evaluate("Uloziste.vse('snimek:').then(x=>x.some(y=>y[1].proc.includes('druhého okna')))"),'jeho úpravy jsou ve snímku'); g.close(); g=h
    # 4 přerušený návrh
    g.evaluate("Object.assign(Nast.data,{provider:'claude',claudeKey:'k',preCheck:false});Nast.save();kap().brief='něco';kresli()")
    g.click('[data-a=napis]'); g.wait_for_selector('[data-a=navrh-zahod]'); ok(g.input_value(T)=='Z druhého okna' and g.input_value('#nav-text')=='Půlka návrhu od' and 'Nedokončený' in g.inner_text('.navrh-ai'),'přerušený stream: rukopis netknutý, půlka bokem')
    g.wait_for_timeout(700); g.reload(); g.wait_for_timeout(700); ok(g.input_value('#nav-text')=='Půlka návrhu od','nedokončený návrh přežije zavření')
    g.evaluate("document.getElementById('nav-text').setSelectionRange(0,5)"); g.click('[data-a=navrh-ber][data-q=cast]'); ok(g.input_value(T)=='Z druhého okna\n\nPůlka','částečné přijetí'); g.click('[data-a=navrh-zahod]'); ok(g.evaluate("S.kos[0].typ==='navrh'&&!kap().navrh"),'zahozený návrh je v koši')
    rezim['v']='viset'; g.click('[data-a=napis]'); g.wait_for_selector('[data-a=stop]'); g.fill(T,'Píšu, zatímco AI pracuje'); g.click('[data-a=stop]'); g.wait_for_timeout(300); ok(g.input_value(T)=='Píšu, zatímco AI pracuje' and not g.evaluate('!!prace'),'zastavení AI a psaní při generování')
    rezim['v']='nesmysl'; g.click('[data-a=kontrola]'); ok(cek(g,"document.body.innerText.includes('v jiném tvaru')") and g.input_value(T)=='Píšu, zatímco AI pracuje','rozbitá odpověď AI nic nezmění')
    # 5 koš
    g.evaluate("""(()=>{const b=kniha();novaKap({title:'Smazat mě',text:'obsah',brief:'b'});b.threads.push({id:'n1',what:'Nitka',opened:kap().id,closed:''});verze(kap(),'x');zmena();kresli()})()""")
    g.click('[data-a=smaz-kap]'); g.click('dialog button[value=ano]'); g.wait_for_timeout(700); ok(g.evaluate("kniha().chapters.length===1&&S.kos[0].typ==='kapitola'&&!kniha().threads.length"),'kapitola v koši'); g.reload(); g.wait_for_timeout(700); g.evaluate("zKose(S.kos[0].id)"); ok(g.evaluate("kniha().chapters[1].text==='obsah'&&kniha().chapters[1].versions.length===1&&kniha().threads.length===1"),'vrácená i s verzemi a nitkami, i po novém otevření')
    ok(g.evaluate("""(()=>{const b=kniha();b.notes.push({id:'na',text:'nápad'});b.lines.push({id:'li',name:'linka'});b.chapters[0].lines=['li'];b.chapters[0].rels=[{from:'A',to:'B'}];
      doKose('postava',b.characters[0]);b.characters=[];AKCE['smaz-vztah']({id:b.chapters[0].id,n:0});smazLinkuZ=[b.chapters[0].id];b.chapters[0].lines=[];smaz('lines','li');smaz('notes','na');
      const n=S.kos.length;for(let i=0;i<4;i++)zKose(S.kos[0].id);return b.characters[0].name==='Ema'&&b.chapters[0].rels.length===1&&b.chapters[0].lines[0]==='li'&&b.notes.some(x=>x.id==='na')&&S.kos.length===n-4})()"""),'postava, vztah, linka i nápad z koše')
    g.evaluate("AKCE['nova-kniha']()"); g.evaluate("jdi('nastaveni')"); g.wait_for_timeout(400); g.click('[data-a=smaz-knihu] >> nth=0'); g.click('dialog button[value=ano]'); g.wait_for_timeout(200); ok(g.evaluate("S.books.length===1&&S.kos[0].typ==='kniha'"),'kniha v koši'); g.click('main summary:has-text("Smazané věci")'); g.click('[data-a=z-kose] >> nth=0'); ok(g.evaluate("S.books.some(b=>b.title==='Stará kniha'&&b.chapters.length===2)"),'kniha zpátky'); g.evaluate("S.current=S.books.find(b=>b.title==='Stará kniha').id;chId=null;zmena();kresli()"); g.screenshot(path=D+'/50.png',full_page=True)
    # 6 úplná záloha do čistého prohlížeče
    with g.expect_download() as d: g.click('[data-a=zaloha]')
    d.value.save_as(D+'/uplna.json'); z=open(D+'/uplna.json').read(); ok('"versions"' in z and '"kos"' in z and 'sk-ant' not in z and 'claudeKey' not in z,'úplná záloha má verze i koš a nemá klíče')
    with g.expect_download() as d: g.click('[data-a=zaloha-mala]')
    d.value.save_as(D+'/mala.json'); ok('"versions"' not in open(D+'/mala.json').read(),'úsporná bez verzí')
    c2=mk(br); q=novy(c2); q.fill(T,'Něco, co tu bylo předtím'); q.wait_for_timeout(700); q.evaluate("jdi('nastaveni')"); q.set_input_files('#soubor',D+'/uplna.json'); q.click('dialog button[value=ano]'); q.wait_for_timeout(900); q.reload(); q.wait_for_timeout(700)
    F="JSON.stringify(S.books.map(b=>[b.title,b.chapters.map(c=>[c.title,c.text,c.versions.map(v=>v.text)]),b.characters.map(x=>x.name)]))"
    ok(q.evaluate(F)==g.evaluate(F),'obnova v čistém prohlížeči je shodná včetně historie'); 
    q.evaluate("jdi('nastaveni')"); q.wait_for_timeout(300); q.click('summary:has-text("Snímky")'); q.click('li:has-text("před nahráním zálohy") [data-a=snimek-obnov]'); q.click('dialog button[value=ano]'); q.wait_for_timeout(700); ok(q.evaluate("kap().text==='Něco, co tu bylo předtím'"),'stav před obnovou jde vrátit'); c2.close()
    # 7 dvě zařízení
    GH="Object.assign(Nast.data,{ghRepo:'l/k',ghToken:'t'});Nast.save()"
    a=mk(br); A=novy(a); A.evaluate("(()=>{const b=kniha();b.title='Dvě';b.chapters[0].text='Odstavec jedna\\nOdstavec dva\\nOdstavec tři';b.chapters.push({...novaKapitola('Druhá'),text:'Druhá kapitola'});b.characters.push(novaPostava({id:'e',name:'Ema',traits:'tichá'}));zmena();"+GH+"})()"); A.evaluate("zalohuj(false,true)"); A.wait_for_timeout(600)
    b=mk(br); B=novy(b); B.evaluate(GH); B.evaluate("obnovZGitHubu()"); B.wait_for_timeout(600); ok(B.evaluate("kniha().title==='Dvě'"),'druhé zařízení načetlo'); ok(B.evaluate("stavUlozeni()[1].startsWith('Zálohováno')"),'stav: zálohováno')
    A.evaluate("(()=>{const b=kniha();b.chapters[0].text='Odstavec jedna A\\nOdstavec dva\\nOdstavec tři';b.characters[0].traits='hlučná A';zmena();return zalohuj(false,true)})()"); A.wait_for_timeout(500)
    B.evaluate("(()=>{const b=kniha();b.chapters[0].text='Odstavec jedna\\nOdstavec dva\\nOdstavec tři B';b.chapters[1].text='Druhá kapitola B';b.characters[0].traits='veselá B';b.notes.push({id:'nb',text:'nápad B'});zmena();zalohuj(false,true)})()"); B.wait_for_selector('dialog[open]'); tx=B.inner_text('dialog'); B.screenshot(path=D+'/51.png'); ok('dvou zařízeních' in tx and 'Ema' in tx and B.locator('dialog .zmena').count()==1,'konflikt ukáže jen to, co se opravdu kříží'); 
    B.click('#kb0'); B.click('dialog button[value=spojit]'); B.wait_for_timeout(1200); ok(B.evaluate("kniha().chapters[0].text==='Odstavec jedna A\\nOdstavec dva\\nOdstavec tři B'&&kniha().chapters[1].text==='Druhá kapitola B'&&kniha().characters[0].traits==='hlučná A'&&kniha().notes.length===1"),'spojeno: obě úpravy téže kapitoly, druhá kapitola i nápad')
    ok('Odstavec jedna A\\nOdstavec dva\\nOdstavec tři B' in gh['data'] and B.evaluate("stavUlozeni()[1].startsWith('Zálohováno')"),'spojený stav je na GitHubu'); ok(B.evaluate("Uloziste.vse('snimek:').then(x=>x.filter(y=>y[1].proc.includes('před spojením')).length===2)"),'oba původní stavy ve snímcích')
    A.reload(); A.wait_for_timeout(1200); ok(A.evaluate("kniha().chapters[1].text==='Druhá kapitola B'"),'první zařízení si spojení stáhlo')
    ok(A.evaluate("""(()=>{const k=[];const z={books:[{id:'b',chapters:[{id:'1',text:'x'},{id:'2',text:'y'},{id:'3',text:'z'}]}]},a=kopie(z),b=kopie(z);a.books[0].chapters.splice(1,1);b.books[0].chapters.reverse();b.books[0].chapters[1].text='y změněné';const r=spoj(z,a,b,[],k,null,'').books[0].chapters.map(c=>c.id+c.text);return JSON.stringify(r)==='["3z","2y změněné","1x"]'&&!k.length})()"""),'smazané tady, změněné tam: zůstane; pořadí se převezme')
    # 8 údaje a screenshoty
    s=mk(br); q=novy(s); q.evaluate("Nast.data.provider='claude';kresli();jdi('nastaveni')"); q.fill('[data-b="na.claudeKey"]','sk-ant-TAJNE'); ok('TAJNE' not in q.evaluate("JSON.stringify(localStorage)") and 'TAJNE' in q.evaluate("JSON.stringify(sessionStorage)"),'nový klíč jen pro relaci'); q.select_option('[data-b="na.pamatovat"]','trvale'); ok('TAJNE' in q.evaluate("JSON.stringify(localStorage)") and 'odemčenému' in q.inner_text('main'),'trvale až po volbě a s vysvětlením'); q.click('[data-a=smaz-klice]'); q.click('dialog button[value=ano]'); q.wait_for_timeout(100); ok('TAJNE' not in q.evaluate("JSON.stringify(localStorage)+JSON.stringify(sessionStorage)"),'smazání údajů')
    q.evaluate("AKCE['nova-konverzace']()"); q.set_input_files('#fotky',D+'/s.png'); q.wait_for_selector('[data-a=zacerni]'); q.click('[data-a=zacerni]'); q.wait_for_selector('#platno'); q.wait_for_timeout(200); bb=q.locator('#platno').bounding_box(); q.mouse.move(bb['x']+20,bb['y']+30); q.mouse.down(); q.mouse.move(bb['x']+200,bb['y']+120,steps=4); q.mouse.up(); q.screenshot(path=D+'/52.png'); q.click('dialog button[value=ok]'); q.wait_for_timeout(400)
    PX="(async(x,y)=>{const i=new Image();i.src='data:image/jpeg;base64,'+fotky[0];await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const t=c.getContext('2d');t.drawImage(i,0,0);return t.getImageData(x*i.width|0,y*i.height|0,1,1).data[0]})"
    ok(q.evaluate(PX+"(.3,.06)")<20 and q.evaluate(PX+"(.9,.9)")>150,'začerněná část je pryč i z odesílaného obrázku'); q.screenshot(path=D+'/53.png',full_page=True)
    ok(not (g.errs+A.errs+B.errs+q.errs),'bez chyb v konzoli '+str(g.errs+A.errs+B.errs+q.errs)[:300]); br.close()
print('FAIL:',fail)
