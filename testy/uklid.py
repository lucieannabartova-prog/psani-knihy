"""Zkoušky úklidu po smazaném textu a kapitole. Jen vymyšlená data. Spuštění z kořene repozitáře: python3 testy/uklid.py"""
import http.server,threading
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8127),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
fail=[]
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m); c or fail.append(m)
A='Eliška přišla do kavárny U Lípy.'; B='Potkala tam Marka. Marek mlčel.'; C='Venku pršelo.'
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=br.new_context(viewport={'width':390,'height':844}).new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e)))
    g.goto('http://127.0.0.1:8127/index.html'); g.wait_for_timeout(800); J=lambda s,*a:g.evaluate('async a=>{'+s+'}',*a)
    def priprav(druha='Úplně jiný děj.'):
        J("""S=doplnStav(novyStav());const b=kniha(),k=kap();k.text=a[0];b.chapters.push({...novaKapitola('Druhá'),text:a[1]});
        b.characters=[novaPostava({id:'e',name:'Eliška',from:k.id}),novaPostava({id:'m',name:'Marek',from:k.id}),novaPostava({id:'v',name:'Vlasta'})];
        b.world=[{id:'l',name:'Kavárna U Lípy',kind:'Místo',text:'x',status:'Nejistá informace',from:k.id},{id:'r',name:'Moje pravidlo',kind:'Jiné',text:'',status:'Potvrzený fakt',from:''}];
        b.suggested=[];b.psych=[{id:'p',kdo:'m',ch:k.id,oblast:'stav',text:'mlčenlivý',typ:'pozorovani',quote:'Marek mlčel',stav:'ano'}];chId=null;zapamatujTexty(true);ulozeno=false;await uloz();jdi('psani')""",['\n\n'.join([A,B,C]),druha])
    st=lambda:J("const b=kniha();return [b.characters.map(x=>x.name).join(),b.world.map(x=>x.name).join(),b.psych.length,S.kos.length]")
    priprav(); g.fill('#text','\n\n'.join([A,C])); g.keyboard.press('End'); g.wait_for_timeout(1500); ok(st()[0]=='Eliška,Marek,Vlasta','hned při psaní se nemaže'); g.wait_for_timeout(3000)
    ok(st()==['Eliška,Vlasta','Kavárna U Lípy,Moje pravidlo',0,1],'smazaný odstavec vezme postavu, která byla jen v něm '+str(st())); ok(g.evaluate("document.activeElement.id")=='text' and 'S textem zmizelo i: Marek' in g.inner_text('#stav'),'kurzor zůstal v textu a appka to řekne')
    g.click('#stav button'); ok(st()[0].count('Marek')==1 and st()[2]==1,'Vrátit ji vrátí i se závěry'); g.fill('#text',A); g.wait_for_timeout(4500); ok('Marek' in st()[0],'co vrátila sama, už se znovu nesmaže')
    priprav(); g.fill('#text','\n\n'.join([B,C])); g.wait_for_timeout(4500); ok(st()[:2]==['Marek,Vlasta','Moje pravidlo'],'zmizí i místo ze Světa knihy, její vlastní záznam zůstane'); g.fill('#text','\n\n'.join([B,C,A])); g.wait_for_timeout(4500); ok('Eliška' in st()[0] and 'Lípy' in st()[1] and st()[3]==0,'přesunutý odstavec: všechno se samo vrátí')
    priprav(); g.fill('#text',A+'\n\nBavila se s Markem.'); g.wait_for_timeout(4500); ok('Marek' in st()[0],'jiný pád jména se pozná')
    priprav('Marek se vrátil.'); g.fill('#text',''); g.wait_for_timeout(4500); ok(st()[:2]==['Marek,Vlasta','Moje pravidlo'] and J("return kniha().characters[0].from===kniha().chapters[1].id"),'kdo je i v jiné kapitole, zůstane')
    priprav(); g.click('[data-a=smaz-kap]'); t=g.inner_text('dialog'); ok(all(x in t for x in ['Eliška','Marek','Kavárna U Lípy']) and 'Vlasta' not in t,'mazání kapitoly předem ukáže, co zmizí'); g.screenshot(path='/tmp/k.png'); g.click('dialog button[value=ano]'); g.wait_for_timeout(200)
    ok(st()==['Vlasta','Moje pravidlo',0,1] and J("return kniha().chapters.length")==1,'a smaže to'); g.click('#stav button'); g.wait_for_timeout(100); ok(sorted(st()[0].split(','))==['Eliška','Marek','Vlasta'] and 'Lípy' in st()[1] and st()[2]==1 and J("return kniha().chapters.length")==2,'jedno Vrátit vrátí všechno')
    priprav(); J("kniha().characters.push(novaPostava({name:'Lípa'}));delete kniha().characters[1].from;kresli()"); g.click('[data-a=smaz-kap]'); ok(g.locator('dialog input:not(:checked)').count()==2,'starší postava bez původu se jen nabídne'); g.click('dialog button[value=""]'); ok(J("return kniha().chapters.length")==2,'Nechat být nic nesmaže')
    priprav(); J("const b=kniha(),k=kap();zapisKontrolu(b,k,{new_characters:[{name:'Tonda'}],world:[{name:'Zákaz mobilů',kind:'Jiné',text:'x',scene:1}]},otisk(k.text))"); ok(J("return kniha().suggested[0].from===kap().id"),'nová postava si pamatuje kapitolu'); J("const b=kniha();AKCE.prijmi({id:b.suggested[0].id})"); ok(J("return kniha().characters.at(-1).from===kniha().chapters[0].id"),'i po založení karty')
    J("const b=kniha(),k=b.chapters[0],w=b.world.at(-1);zapisKontrolu(b,k,{world_gone:[w.id,'r','l']},otisk(k.text))"); ok(st()[1]=='Kavárna U Lípy,Moje pravidlo','kontrola uklidí i to, co v textu nemělo jméno'); ok(J("return PROMPTY.kontrola(kniha(),S.voice,kniha().chapters[0]).user.includes('drive_zapsano')"),'a AI dostane seznam')
    priprav(); J("jdi('psani')"); g.fill('#text',A); g.evaluate("dispatchEvent(new Event('pagehide'))"); ok('Marek' not in st()[0],'uklidí i při rychlém zavření')
    ok(not errs,'bez chyb '+str(errs)[:300]); br.close()
print('FAIL:',fail)
