// Tanıtım videosu kaydı (Playwright). Ayrıntı: README.md
// Kullanım: SIFRE=12345678 node kayit.js <cikti-dizini> <yatay|dikey>   (HIZLI=1: kayıtsız hızlı deneme + ekran görüntüleri)
// Site public/ klasöründen yerelde sunulur; /api/agac canlı verinin kopyası (cikti/veri.json), diğer uçlar örnek verilerle taklit edilir.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const OUT=path.resolve(process.argv[2]), DIK=process.argv[3]==='dikey', HIZLI=!!process.env.HIZLI, ETIKET=DIK?'dikey':'yatay';
const veri=JSON.parse(fs.readFileSync(OUT+'/veri.json')), Z=JSON.parse(fs.readFileSync(OUT+'/zaman.json')), SURE=Z.sure;
const PUBLIC=path.resolve(__dirname,'../../public'), KOK='http://soyevrenim.yerel';
const TUR={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.webmanifest':'application/manifest+json'};
const YID='p12222123';   // videoda "ben" olarak seçilen kişi (Yüksel)
(async()=>{const b=await chromium.launch();
const vsz=DIK?{width:630,height:1120}:{width:1280,height:720};
const ctx=await b.newContext({viewport:vsz,isMobile:DIK,hasTouch:DIK,colorScheme:'dark',...(HIZLI?{}:{recordVideo:{dir:OUT+'/kayit-'+ETIKET,size:vsz}})});
await ctx.addInitScript(()=>{ try{ if(!sessionStorage.getItem('__ilk')){ sessionStorage.setItem('__ilk','1'); localStorage.setItem('kok_session',JSON.stringify({jeton:'demo',rol:'aile',kisi:null})); } }catch(e){} });
const p=await ctx.newPage(); const T0=Date.now(); const OFS=[]; let sb=0,sn=-1;
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const RK=Z.rakam; const SIFRE=process.env.SIFRE||''; const ROFS=[];
const anahtar=async k=>{ await p.evaluate(([k,c,n])=>{ const d=document.createElement('div'); d.id='__rk'; const m=innerWidth<700;
  d.style.cssText='position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:rgba(5,7,12,.72);backdrop-filter:blur(6px);opacity:0;transition:opacity .6s;font-family:"Google Sans Flex",system-ui';
  d.innerHTML='<div style="text-align:center;padding:'+(m?'34px 40px':'34px 60px')+';border-radius:28px;background:linear-gradient(160deg,#1d2335,#0c0f18);border:2px solid #facc15;box-shadow:0 0 60px rgba(250,204,21,.35)"><div style="font-size:'+(m?30:28)+'px;color:#facc15;font-weight:600;letter-spacing:.5px">🔑 Aile şifresi · '+(k+1)+'. rakam</div><div style="font-size:'+(m?190:170)+'px;font-weight:800;color:#fff;line-height:1.05;margin:6px 0">'+c+'</div><div style="font-size:'+(m?26:24)+'px;color:#cbd5e1">Not edin · '+(k+1)+' / '+n+'</div></div>';
  document.body.appendChild(d); requestAnimationFrame(()=>d.style.opacity=1); },[k,SIFRE[k],SIFRE.length]); };
const sahne=async i=>{ if(sn>=0){ const k=RK.sahne.indexOf(sn);
  if(k>=0 && !HIZLI){ const b1=sb+RK.orj[sn]*1000+500-Date.now(); if(b1>0) await p.waitForTimeout(b1); ROFS[k]=(Date.now()-T0)/1000+0.4; await anahtar(k); await p.waitForTimeout(RK.r[k]*1000+900);
    await p.evaluate(()=>{const d=document.getElementById('__rk'); d.style.opacity=0; setTimeout(()=>d.remove(),650);}); await p.waitForTimeout(700); }
  else { const kalan=sb+(HIZLI?1500:SURE[sn]*1000)-Date.now(); if(kalan>0) await p.waitForTimeout(kalan); }
  if(HIZLI) await p.screenshot({path:OUT+'/h/'+ETIKET+'-'+sn+'.png'});} sn=i; sb=Date.now(); OFS[i]=(sb-T0)/1000; };
let say=0; const simdi=()=>new Date().toISOString();
await p.route(KOK+'/**',r=>{ const u=new URL(r.request().url()); let f=path.join(PUBLIC,decodeURIComponent(u.pathname)); if(!f.startsWith(PUBLIC)) return r.fulfill({status:403});
  if(u.pathname==='/') f=path.join(PUBLIC,'index.html'); if(!fs.existsSync(f)||fs.statSync(f).isDirectory()) return r.fulfill({status:404,body:''});
  r.fulfill({body:fs.readFileSync(f),contentType:TUR[path.extname(f)]||'application/octet-stream'}); });
await p.route('**/api/**',r=>r.fulfill({json:{ok:false}}));
await p.route('**/api/giris*',r=>r.fulfill({json:{ok:true,rol:'aile',kisi:YID,jeton:'demo'}}));
await p.route('**/api/meydan*',r=>{const a=new URL(r.request().url()).searchParams.get('adim');
  if(a==='etkinlik-liste') return r.fulfill({json:{ok:true,etkinlikler:[{id:1,baslik:'Bayram buluşması',tarih:'2027-03-21',saat:'14:00',yer:'Köy evi',aciklama:'Bütün aile davetli, çocukları da getirin.',olusturan_ad:'Fahri',katilim:[{kisi:'p1222233',ad:'Fahri',durum:'evet'},{kisi:YID,ad:'Yüksel',durum:'evet'},{kisi:'x',ad:'Ayşe',durum:'belki'}]}]}});
  if(a==='soru-liste') return r.fulfill({json:{ok:true,bana:[],benden:[],son:[{id:1,soran_ad:'Yüksel',kime_ad:'Fahri',metin:'Baba, köydeki eski evimizi kim yaptırmıştı?',yanit:'Deden Kadir yaptırmıştı, 1950’lerde.',yanitlayan_ad:'Fahri',zaman:simdi()}]}});
  r.fulfill({json:{ok:true}});});
await p.route('**/api/sohbet*',r=>{const a=new URL(r.request().url()).searchParams.get('adim');
  if(a==='oku') return r.fulfill({json:{ok:true,mesajlar:[
    {id:1,yazan_id:'p1222233',yazan_ad:'Fahri',mesaj:'Bayramda herkesi köyde bekliyoruz.',zaman:new Date(Date.now()-864e5).toISOString()},
    {id:2,yazan_id:'x',yazan_ad:'Ayşe',mesaj:'Dedemizin eski fotoğraflarını ağaca ekledim, bakın 🙂',zaman:new Date(Date.now()-36e5).toISOString()},
    {id:3,yazan_id:YID,yazan_ad:'Yüksel',mesaj:'Çok güzel olmuş, eline sağlık!',zaman:simdi()}]}});
  if(a==='yeni') return r.fulfill({json:{ok:true,sayi:0,sonId:3,yazanlar:[]}});
  if(a==='tanis-liste') return r.fulfill({json:{ok:true,gelen:[],giden:[],tanistik:[]}});
  r.fulfill({json:{ok:true}});});
await p.route('**/api/asistan*',r=>r.fulfill({json:{ok:true,yanit:'Dedeniz Kadir’in babası **Ömer**’dir. Ömer, Hamit’in oğludur. Bu hat, Mehmet Yazıcı ve Abdurrahman üzerinden Molla Memiş’e, yani 1600’lü yıllara kadar uzanır.',gorsel:{kisi:'p12222'},oneriler:[]}}));
await p.route('**/api/agac*',r=>{const u=new URL(r.request().url());
  if(u.searchParams.get('adim')==='nabiz'){ say++; const akis=[{id:1,olusma:new Date(Date.now()-3600e3).toISOString(),kim:'Ayşe',tur:'foto',mesaj:"Fatih Kaya'ya profil fotoğrafı eklendi",ids:['n4']}];
    if(say>2) akis.push({id:2,olusma:simdi(),kim:'Ayşe',tur:'ani',mesaj:"Kadir'e yeni bir anı eklendi",ids:['p122223']});
    return r.fulfill({json:{ok:true,guncelleme:'2026-01-01T00:00:00Z',cevrimici:{kisiler:['n4','p121511','p1222233'],misafir:1},akis:akis.filter(a=>a.id>Number(u.searchParams.get('son')||0))}});}
  if(r.request().method()!=='GET') return r.fulfill({json:{ok:false}});
  r.fulfill({json:{ok:true,veri,guncelleme:'2026-01-01T00:00:00Z'}});});
await p.route('**/index.html',r=>{let h=fs.readFileSync(PUBLIC+'/index.html','utf8');
 h=h.replace('(() => {\n"use strict";','(() => {\n"use strict"; setTimeout(()=>{window.__T={get nodes(){return nodes},openPanel,dispName,yaziUygula,yolBul,odakAc,odakKapat,selectNode,merkezeAl:typeof merkezeAl==="function"?merkezeAl:null,yolTemizle};},0);');
 r.fulfill({body:h,contentType:'text/html'});});
const W=ms=>p.waitForTimeout(HIZLI?Math.min(ms,500):ms);
const tik=async s=>{ const e=await p.$(s); if(e){ try{ await e.click({timeout:3000}); }catch(x){ await p.evaluate(s=>document.querySelector(s)?.click(),s);} } else errs.push('yok:'+s); };
const yaz=async(t,alt='')=>p.evaluate(([t,alt])=>{let d=document.getElementById('__cap'); const k=innerWidth<700;
  if(!d){d=document.createElement('div');d.id='__cap';d.style.cssText='position:fixed;left:50%;top:'+(k?'70px':'18px')+';transform:translateX(-50%);z-index:2147483646;pointer-events:none;padding:12px 26px;border-radius:22px;background:rgba(10,12,20,.88);color:#fff;font:600 '+(k?24:26)+'px "Google Sans Flex",system-ui;max-width:92vw;width:max-content;box-shadow:0 8px 30px rgba(0,0,0,.45);border:1.5px solid rgba(250,204,21,.6);transition:opacity .4s;text-align:center;line-height:1.25';document.body.appendChild(d);}
  d.innerHTML=t?(t+(alt?'<div style="font-weight:400;font-size:.68em;opacity:.85;margin-top:4px">'+alt+'</div>':'')):'';d.style.opacity=t?1:0;},[t,alt]);
const perde=async(baslik,alt,ms)=>{await p.evaluate(([b,a])=>{let d=document.createElement('div');d.id='__perde';const k=innerWidth<700;d.style.cssText='position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:radial-gradient(circle at 50% 40%,#1b2133,#07090f);color:#fff;font-family:"Google Sans Flex",system-ui;transition:opacity .8s;text-align:center;padding:24px';
  d.innerHTML='<div><img src="/logo-koyu.svg" alt="" style="width:'+(k?'88vw':'760px')+';height:auto;display:block;margin:0 auto"><div style="font-size:'+(k?28:30)+'px;opacity:.9;margin-top:26px;color:#facc15;line-height:1.4">'+a+'</div></div>';document.body.appendChild(d);},[baslik,alt]);
  await W(ms); await p.evaluate(()=>{const d=document.getElementById('__perde');d.style.opacity=0;setTimeout(()=>d.remove(),900);}); await W(900);};
const kisi=ad=>p.evaluate(ad=>{const T=window.__T;return (T.nodes.find(n=>n.id===ad)||{}).id},ad);
const kapat=async()=>{ await p.keyboard.press('Escape'); await W(300); await p.evaluate(()=>{ document.querySelectorAll('.davetPen,#gorevKart,#tunelTur,#ilkAdim').forEach(e=>e.remove());
  const gor=e=>e&&e.offsetParent!==null; ['analysisClose','rehberKapat'].forEach(i=>{const b=document.getElementById(i); if(gor(b)) b.click();});
  [...document.querySelectorAll('button')].filter(b=>gor(b)&&/^\s*[×✕]\s*Kapat\s*$/.test(b.textContent)).forEach(b=>b.click());
  const cp=document.getElementById('chatPanel'); if(cp&&getComputedStyle(cp).display!=='none') document.getElementById('chatBtn')?.click(); }); };

fs.mkdirSync(OUT+'/h',{recursive:true});
const yazS=i=>yaz(Z.sahneler[i].baslik,Z.sahneler[i].alt);
await p.goto(KOK+'/index.html');
// 0 açılış
await sahne(0); await perde('',Z.sahneler[0].alt,(HIZLI?800:SURE[0]*1000));
// 1 kim olduğunu seç
await sahne(1); await yazS(1); await W(1500);
await p.click('#whoInput'); await p.type('#whoInput','Yüksel',{delay:HIZLI?10:150}); await W(800);
await p.locator('#whoResults > *').first().click(); await W(2000);
// 2 tanıtım
await p.evaluate(()=>{const b=document.getElementById('rehberKapat'); if(b&&b.offsetParent) b.click();}); await W(600);
await sahne(2); await yazS(2); await W(1500);
for(let i=0;i<3;i++){ if(await p.$('#ilkAdim [data-ileri]')){await p.click('#ilkAdim [data-ileri]');await W(2200);} }
await kapat();
// 3 gezinme
await sahne(3); await yazS(3); await W(800);
await tik('#zinBtn'); await W(800); await tik('#zinBtn'); await W(1000); await tik('#zoutBtn'); await W(800); await tik('#zoutBtn'); await W(800);
await tik('#duzBtn'); await W(2500); await tik('#duzBtn'); await W(1000); await tik('#fitBtn');
// 4 kişi kartı
await kapat(); await sahne(4); await yazS(4); await W(500);
await p.evaluate(()=>{const T=window.__T; T.openPanel(T.nodes.find(n=>n.id==='p122223'));}); await W(6000);
await p.evaluate(()=>{const s=document.querySelector('#panel, .panel, aside'); if(s) s.scrollBy({top:400,behavior:'smooth'});}); await W(4000);
// 5 sesli hikâye
await sahne(5); await yazS(5);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(b=>/Hikâye anlat/.test(b.textContent)&&b.offsetParent); if(b){ b.scrollIntoView({block:'center',behavior:'smooth'}); b.style.outline='3px solid #facc15'; b.style.outlineOffset='3px'; b.style.transition='outline .3s'; }}); await W(3000);
// 6 yol bul
await kapat(); await sahne(6); await yazS(6); await W(1000);
await p.evaluate(()=>{const T=window.__T; T.yolBul('p12222123','p1234442');}); await W(3000);
// 7 odak
await sahne(7); await yazS(7); await p.evaluate(()=>{const T=window.__T; T.yolTemizle&&T.yolTemizle(); T.odakAc('p122223');}); await W(4000);
await p.evaluate(()=>window.__T.odakKapat()); 
// 8 canlı
await sahne(8); await yazS(8); await W(1500); await tik('#canliBtn');
// 9 zaman tüneli
await sahne(9); await tik('#canliBtn'); await yazS(9);
await tik('#tunelBtn'); await W(4500); if(await p.$('[data-tur]')) await tik('[data-tur]');
// 10 tamamla
await sahne(10); await kapat(); await yazS(10); await W(800);
await tik('#tamamlaBtn'); await W(6000); if(await p.$('[data-atla]')) await tik('[data-atla]');
// 11 köken
await sahne(11); await kapat(); await yazS(11); await W(800); await tik('#kokenBtn'); await W(5000);
await p.evaluate(()=>{const s=[...document.querySelectorAll('*')].find(e=>e.scrollHeight>e.clientHeight+200&&getComputedStyle(e).overflowY.match(/auto|scroll/)&&e.offsetParent&&e.getBoundingClientRect().width>250); if(s) s.scrollBy({top:500,behavior:'smooth'});});
// 12 istatistik
await sahne(12); await kapat(); await yazS(12); await W(600); await tik('#statsBtn'); await W(4000);
await p.evaluate(()=>{const s=[...document.querySelectorAll('*')].find(e=>e.scrollHeight>e.clientHeight+200&&getComputedStyle(e).overflowY.match(/auto|scroll/)&&e.offsetParent&&e.getBoundingClientRect().width>250); if(s) s.scrollBy({top:450,behavior:'smooth'});});
// 13 meydan
await sahne(13); await kapat(); await yazS(13); await W(600);
await p.evaluate(()=>window.meydanAc('hafta')); await W(3500);
await tik('[data-sekme="sor"]'); await W(3500); await tik('[data-sekme="etkinlik"]'); await W(3500);
// 14 sohbet
await sahne(14); await kapat(); await yazS(14); await W(600);
await p.evaluate(()=>{const b=document.getElementById('chatBtn'); if(b) b.style.display=''; b&&b.click();}); await W(3000);
// 15 Çınar
await sahne(15); await kapat(); await yazS(15); await W(600);
await tik('#rehberBtn'); await W(1500);
const inp=await p.$('#rehber input, #rehber textarea'); 
if(inp){ await inp.click(); await inp.type('Dedemin babası kim?',{delay:HIZLI?10:70}); await W(400); await inp.press('Enter'); } else errs.push('cinar input yok');
// 16 gece/gündüz + iri yazı
await sahne(16); await yazS(16); await W(800);
await p.evaluate(()=>window.__T.yaziUygula(true)); await W(3000); await p.evaluate(()=>window.__T.yaziUygula(false)); await W(600);
await tik('#themeBtn'); await W(2000); await tik('#themeBtn'); await W(2000); await tik('#themeBtn');
// 17 güncelleme çağrısı
await sahne(17); await kapat(); await yazS(17);
await p.evaluate(S=>{ const T=window.__T, N=T.nodes; const m=innerWidth<700;
  const d=document.createElement('div'); d.id='__gn'; d.style.cssText='position:fixed;inset:0;z-index:2147483645;display:grid;place-items:center;background:rgba(5,7,12,.7);backdrop-filter:blur(5px);opacity:0;transition:opacity .6s;font-family:"Google Sans Flex",system-ui;padding:20px';
  const satir=(s,t,y)=>'<div style="display:flex;align-items:baseline;gap:14px;margin:12px 0"><span style="font-size:'+(m?60:64)+'px;font-weight:800;color:#f87171;min-width:'+(m?110:120)+'px;text-align:right">'+s+'</span><span style="font-size:'+(m?28:28)+'px;color:#e2e8f0">'+t+' <span style="color:#94a3b8">/ '+y+'</span></span></div>';
  d.innerHTML='<div style="padding:'+(m?'30px 30px':'36px 56px')+';border-radius:28px;background:linear-gradient(160deg,#241a1a,#0e0c10);border:2px solid #f87171;box-shadow:0 0 70px rgba(248,113,113,.3);max-width:92vw">'
   +'<div style="font-size:'+(m?30:30)+'px;font-weight:700;color:#fca5a5;margin-bottom:10px">Ağacımızda eksik çok</div>'
   +satir(S.dogum,'kişinin doğum yılı var',N.length)+satir(S.foto,'kişinin fotoğrafı var',N.length)+satir(S.meslek,'kişinin mesleği yazılı',N.length)
   +'<div style="font-size:'+(m?26:24)+'px;color:#facc15;margin-top:18px;font-weight:600">Bugün girin · kendi kartınızdan başlayın</div></div>';
  document.body.appendChild(d); requestAnimationFrame(()=>d.style.opacity=1); },Z.sayilar);
await W(14000); await p.evaluate(()=>{const d=document.getElementById('__gn'); d.style.opacity=0; setTimeout(()=>d.remove(),700);}); await W(900);
await tik('#tamamlaBtn'); await W(8000);
// 18 kapanış
await sahne(18); await kapat(); await yaz(''); await perde('',Z.sahneler[18].alt,(HIZLI?800:SURE[18]*1000+1500));
await sahne(19);
fs.writeFileSync(OUT+'/zamanlama-'+ETIKET+'.json',JSON.stringify({ofs:OFS,rofs:ROFS}));
console.log(errs.length?'uyarılar: '+errs.join(' | '):'kayıt tamam: '+ETIKET); await ctx.close(); await b.close();})();
