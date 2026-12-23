"""Zkoušky podoby pro Claude: AI přes účet, uložení knihy v účtu, dvě zařízení, ztráta místních dat. Účet je napodobený, data vymyšlená.
Spuštění z kořene repozitáře: python3 sestav.py && python3 testy/ucet.py"""
import json,http.server,threading
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='ucet',**k)
    def end_headers(s): s.send_header('Content-Security-Policy',"default-src 'none';script-src 'unsafe-inline' 'unsafe-eval';style-src 'unsafe-inline';font-src data:;img-src data: blob:"); super().end_headers()
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8126),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
fail=[]; cloud={}; vypadek={'po':None,'cist':False}; ai=[]; odp={'x':'Text od Claude.'}
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m); c or fail.append(m)
def db(op,path,data=None):
    if op=='get': return {'cache':vypadek['cist'],'data':None if vypadek['cist'] else cloud.get(path)}
    if op=='set':
        if vypadek['po'] is not None:
            if vypadek['po']<=0: return {'err':'unavailable'}
            vypadek['po']-=1
        assert len(json.dumps(data))<262144; cloud[path]=data
    if op=='del': cloud.pop(path,None)
    return {}
def sample(inp,o): ai.append((inp,o)); return odp['x'] if isinstance(odp['x'],dict) else {'text':odp['x']}
INIT="""(()=>{const c=(...a)=>__db(...a).then(r=>{if(r.err)throw {code:r.err,message:''};return r});
const doc=p=>({get:async()=>{const r=await c('get',p);return {exists:!!r.data,data:()=>r.data,metadata:{fromCache:r.cache}}},set:d=>c('set',p,d),delete:()=>c('del',p),acquire:async()=>({acquired:true})});
const s=async(i,o)=>{const r=await __ai(i,{tier:o.modelTier,cache:o.cache,img:(o.images||[]).length});if(r.code)throw r;if(o.onText){o.onText({text:r.text.slice(0,4),delta:''});o.onText({text:r.text,delta:''})}return {text:r.text,truncated:!!r.useknuto}};
s.limits=async()=>({maxPromptBytes:262144,images:{maxCount:12}});
const m={sample:s,downloads:{save:async f=>{(window.__soub=window.__soub||[]).push(f.filename)}},user:{id:async()=>'u1'},db:{collection:p=>({doc:i=>doc(p+'/'+i)})}};
window.claude={use:async n=>window.__bez?null:m[n]||null}})()"""
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def zar():
        c=br.new_context(viewport={'width':390,'height':844}); c.expose_function('__db',db); c.expose_function('__ai',sample); c.add_init_script(INIT)
        g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); g.goto('http://127.0.0.1:8126/index.html'); g.wait_for_selector('#text'); g.wait_for_timeout(300); return c,g
    J=lambda g,s:g.evaluate('async()=>{'+s+'}')
    hl=lambda:cloud.get('data/users/u1/hlavni')
    c1,a=zar()
    ok(not cloud,'prázdná kniha se do účtu nezapisuje'); ok(J(a,"return Nast.data.provider")=='ucet','AI jede z účtu bez nastavování')
    J(a,"Nast.data.preCheck=false;Nast.data.autoCheck=false"); a.fill('[data-b="ch.brief"]','Klára přijde pozdě.'); a.click('[data-a=napsat]' if a.query_selector('[data-a=napsat]') else 'button:has-text("Napsat kapitolu")'); a.wait_for_timeout(900)
    ok(J(a,"return kap().text")=='Text od Claude.','kapitola se napíše jedním klepnutím, bez kopírování'); ok(ai[-1][1]['tier']=='complex' and ai[-1][1]['cache'] is False and 'Klára přijde pozdě.' in ai[-1][0],'psaní jde silnějšímu modelu')
    odp['x']='{"findings":[],"outline":{"summary":"Shrnutí"}}'; J(a,"await zkontroluj()"); ok(J(a,"return kap().summary")=='Shrnutí' and ai[-1][1]['tier']=='default','kontrola a zápis do osnovy')
    for kod,t in [('refused','odmítla'),('not_granted','svolení'),('rate_limited','požadavků')]:
        odp['x']={'code':kod}; J(a,"await zkontroluj()"); ok(t in a.inner_text('#stav'),'chyba srozumitelně: '+kod)
    J(a,"const q=kap().text;kap().text='ž'.repeat(140000);const r=await ai({system:'s',user:kap().text},{popis:'x'});kap().text=q;return r"); ok('moc dlouhé' in a.inner_text('#stav'),'příliš dlouhý text se neodešle')
    odp['x']='ok'; J(a,"await ai({system:'s',user:'u',images:[btoa('x')]},{popis:'x'})"); ok(ai[-1][1]['img']==1,'screenshoty se posílají')
    a.wait_for_timeout(9000); ok(hl() and a.inner_text('#ulozeni')=='Uloženo ve tvém účtu','kniha se sama uloží do účtu')
    c2,b=zar(); ok(J(b,"return kap().text+kap().summary")=='Text od Claude.Shrnutí','druhé zařízení si knihu načte samo'); ok(J(b,"return S.rev===Nast.data.ghRev"),'a nic zbytečně nepřepisuje')
    J(b,"kap().title='Nový název';zmena();await zalohuj()"); J(a,"kap().brief='Změna z telefonu';zmena();zalohuj()"); a.wait_for_selector('dialog[open]'); ok('na dvou zařízeních' in a.inner_text('dialog') and 'GitHub' not in a.inner_text('dialog'),'souběh dvou zařízení se pozná'); a.click('dialog button:has-text("Spojit")'); a.wait_for_timeout(900)
    ok(J(a,"return kap().title+kap().brief")=='Nový názevZměna z telefonu' and J(a,"return S.rev===Nast.data.ghRev"),'a obě úpravy zůstanou')
    # přerušené uložení
    g0=hl()['gen']; vypadek['po']=0; J(a,"kap().text='Po výpadku';zmena();await zalohuj()"); ok(hl()['gen']==g0 and 'zatím ne' in a.inner_text('#ulozeni'),'přerušené uložení nechá v účtu předchozí celou knihu'); vypadek['po']=None
    J(a,"await zalohuj()"); ok(hl()['gen']!=g0,'další pokus projde')
    # velká kniha
    J(a,"const r=()=>Math.random().toString(36).slice(2);kap().text=Array.from({length:60000},r).join(' ');zmena();await zalohuj()"); ok(hl()['dilu']>1,f"velká kniha se rozdělí ({hl()['dilu']} dílů)"); d=J(a,"return kap().text"); J(a,"kap().text='Krátké';zmena();await zalohuj();kap().text='Kratší';zmena();await zalohuj()")
    a.wait_for_timeout(300); d=hl(); ok(len([k for k in cloud if '/dil-' in k])==d['dilu']+d['pred']['dilu'],'staré díly se uklízejí, předchozí znění zůstává')
    # prohlížeč smazal místní data, nastavení zůstalo
    g1=hl()['gen']; J(a,"const t=DB.db.transaction('kv','readwrite');t.objectStore('kv').clear();await new Promise(r=>t.oncomplete=r);ulozeno=true;try{localStorage.removeItem('psani-knihy-denik')}catch{}"); a.reload(); a.wait_for_selector('#text'); a.wait_for_timeout(500); ok(J(a,"return kap().text")=='Kratší','po smazání dat prohlížeče se kniha vrátí z účtu')
    # nejistá odpověď účtu nesmí vést k zápisu
    vypadek['cist']=True; g2=hl()['gen']; c3,n=zar() if False else (None,None)
    J(a,"kap().text='Bez sítě';zmena();await zalohuj()"); ok(hl()['gen']==g2 and J(a,"return (await DB.get('stav')).books[0].chapters[0].text")=='Bez sítě','bez odpovědi účtu se do něj nepíše, text zůstane v zařízení'); vypadek['cist']=False
    J(a,"await zalohuj()"); ok(hl()['gen']!=g2,'po obnovení spojení se to dožene')
    J(a,"jdi('nastaveni')"); t=a.inner_text('main'); ok('GitHub' not in t and 'API' not in t and 'Claude z mého účtu' in t,'nastavení bez klíčů a GitHubu'); a.click('[data-a=zaloha]'); a.wait_for_timeout(100); ok(J(a,"return window.__soub[0]").startswith('zaloha-knihy'),'záloha jde stáhnout'); a.screenshot(path='/tmp/u1.png')
    for t in ['psani','postavy','osnova','vydani','nastaveni']: J(a,f"jdi('{t}')"); ok(a.evaluate('document.documentElement.scrollWidth<=innerWidth'),'šířka telefonu: '+t)
    J(a,"jdi('vydani')"); ok(not a.query_selector('[data-a=pdf]'),'nefunkční PDF se nenabízí'); J(a,"jdi('psani')"); a.screenshot(path='/tmp/u2.png')
    ok(not errs,'bez chyb v konzoli '+str(errs)[:400]); br.close()
print('FAIL:',fail)
