// ÜRETİLMİŞ DOSYA — düzenleme. Kaynak: api/_lib/agac.js (npm run build)
// AĞAÇ KÜTÜPHANESİ — saf fonksiyonlar, hem sunucu hem istemci kullanır.
import { adCinsiyeti } from './adlar.js';
// Kaynak burası. public/lib/agac.js bu dosyanın kopyasıdır (npm run build ile üretilir:
// scripts/lib-kopyala.mjs). İstemci yol bulma / ortak ata / akrabalık etiketini buradan alır.
//
// Veri modeli: {nodes, edges(ebeveyn→çocuk), motherEdges(anne→çocuk), marriages}
// Graf: ADJ (yönsüz komşuluk), PARENTS (çocuk→ebeveynler), CHILDREN (ebeveyn→çocuklar)

export function adiGoster(s) {
  return String(s || '').replace('★', '').replace(/\s*\d+$/, '').trim();
}

export function normalize(s) {
  return adiGoster(s).toLocaleLowerCase('tr')
    .replace(/[’'`]/g, ' ').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
}

export function grafKur(veri) {
  const byId = {};
  (veri.nodes || []).forEach((n) => { byId[n.id] = n; });
  const ADJ = new Map(), CHILDREN = new Map(), PARENTS = new Map(), SPOUSE = new Map();
  const ekle = (m, a, b) => { if (!m.has(a)) m.set(a, new Set()); m.get(a).add(b); };
  const ebeveyn = (p, c) => { ekle(ADJ, p, c); ekle(ADJ, c, p); ekle(CHILDREN, p, c); ekle(PARENTS, c, p); };
  (veri.edges || []).forEach((e) => { if (byId[e.from] && byId[e.to]) ebeveyn(e.from, e.to); });
  (veri.motherEdges || []).forEach((m) => { if (byId[m.from] && byId[m.to]) ebeveyn(m.from, m.to); });
  (veri.marriages || []).forEach((m) => {
    if (byId[m.from] && byId[m.to]) { ekle(ADJ, m.from, m.to); ekle(ADJ, m.to, m.from); ekle(SPOUSE, m.from, m.to); ekle(SPOUSE, m.to, m.from); }
  });
  return { byId, ADJ, CHILDREN, PARENTS, SPOUSE, veri };
}

// En kısa yol (BFS, yönsüz)
export function enKisaYol(g, aId, bId) {
  if (aId === bId) return [aId];
  const prev = new Map([[aId, null]]); const q = [aId];
  while (q.length) {
    const cur = q.shift();
    for (const nb of (g.ADJ.get(cur) || [])) {
      if (prev.has(nb)) continue;
      prev.set(nb, cur);
      if (nb === bId) {
        const yol = [bId]; let p = cur;
        while (p !== null) { yol.push(p); p = prev.get(p); }
        return yol.reverse();
      }
      q.push(nb);
    }
  }
  return null;
}

// Köke kadar atalar (mesafeyle)
export function atalar(g, id) {
  const res = new Map([[id, 0]]); const k = [[id, 0]];
  while (k.length) {
    const [cur, d] = k.shift();
    for (const pid of (g.PARENTS.get(cur) || [])) {
      if (!res.has(pid)) { res.set(pid, d + 1); k.push([pid, d + 1]); }
    }
  }
  return res;
}

// En yakın ortak ata
export function ortakAta(g, aId, bId) {
  const A = atalar(g, aId), B = atalar(g, bId);
  let best = null, bestSum = Infinity, da = 0, db = 0;
  for (const [id, x] of A) {
    if (!B.has(id)) continue;
    const y = B.get(id);
    if (x + y < bestSum) { bestSum = x + y; best = id; da = x; db = y; }
  }
  return best ? { id: best, da, db } : null;
}

export function akrabalikEtiketi(o) {
  if (!o) return 'ortak ata bulunamadı';
  const { da, db } = o;
  if (da === 0 || db === 0) return 'doğrudan ata–torun hattı';
  if (da === 1 && db === 1) return 'kardeş';
  if (da === 1 || db === 1) {
    const k = Math.max(da, db) - 1;
    return k === 1 ? 'amca/dayı/hala/teyze – yeğen' : `${k}. dereceden amca/dayı – yeğen`;
  }
  const derece = Math.min(da, db) - 1, fark = Math.abs(da - db);
  return fark === 0 ? `${derece}. dereceden kuzen` : `${derece}. dereceden kuzen (${fark} kuşak uzaklıkla)`;
}

// u'dan v'ye tek adımın ilişkisi: "v, u'nun ___"
export function adimIliskisi(g, u, v) {
  const n = g.byId[v] || {};
  const kadin = n.sex === 'K';
  if ((g.PARENTS.get(v) || new Set()).has(u)) return kadin ? 'kızı' : 'oğlu';
  if ((g.PARENTS.get(u) || new Set()).has(v)) return kadin ? 'annesi' : 'babası';
  if ((g.SPOUSE.get(u) || new Set()).has(v)) return 'eşi';
  return 'bağlı';
}

// Tam yol bilgisi (asistan + istemci kartı)
export function yolBul(g, aId, bId) {
  const yol = enKisaYol(g, aId, bId);
  if (!yol) return null;
  const adimlar = [];
  for (let i = 0; i < yol.length - 1; i++) {
    adimlar.push({ kimden: yol[i], kime: yol[i + 1], iliski: adimIliskisi(g, yol[i], yol[i + 1]) });
  }
  const ata = ortakAta(g, aId, bId);
  return { yol, adimlar, ata, etiket: akrabalikEtiketi(ata) };
}

export function yakinlar(g, id) {
  const P = [...(g.PARENTS.get(id) || [])];
  const kardes = new Set();
  P.forEach((p) => (g.CHILDREN.get(p) || new Set()).forEach((c) => { if (c !== id) kardes.add(c); }));
  return {
    ebeveynler: P,
    cocuklar: [...(g.CHILDREN.get(id) || [])],
    esler: [...(g.SPOUSE.get(id) || [])],
    kardesler: [...kardes],
  };
}

// Nesil = ana köke uzaklık; eşler aynı nesil, ebeveyn bir üst, çocuk bir alt (nesilHaritasi).
// Eskiden yalnız baba hattı sayılıyordu: eşin kardeşleri "1. nesil" çıkıyordu.
export function nesil(g, id) {
  if (!g._nesil) g._nesil = nesilHaritasi(g);
  return g._nesil.get(id) ?? 0;
}

// Kısa kimlik satırı: "Hamit (Mehmet oğlu, 4. nesil, vefat)"
export function kisiKisa(g, id) {
  const n = g.byId[id]; if (!n) return null;
  const P = [...(g.PARENTS.get(id) || [])].map((p) => g.byId[p]).filter(Boolean);
  const baba = P.find((p) => p.sex !== 'K'), anne = P.find((p) => p.sex === 'K');
  return {
    id, ad: adiGoster(n.name), cinsiyet: n.sex === 'K' ? 'kadın' : 'erkek',
    yasiyor: n.alive !== false, nesil: nesil(g, id),
    baba: baba ? adiGoster(baba.name) : (n.fatherExt || null),
    anne: anne ? adiGoster(anne.name) : null,
    esler: [...(g.SPOUSE.get(id) || [])].map((s) => adiGoster(g.byId[s]?.name)).concat(
      (n.spouse || []).filter((s) => !String(s).includes('(aileden)')).map(adiGoster)),
  };
}

// İsimle arama: tüm sözcükler adda geçmeli. Tam eşleşmeler önce.
export function kisiAra(g, sorgu, limit = 10) {
  const q = normalize(sorgu);
  if (!q) return [];
  const parca = q.split(' ');
  const sonuc = [];
  for (const n of (g.veri.nodes || [])) {
    const ad = normalize(n.name);
    if (!parca.every((p) => ad.split(' ').some((w) => w.startsWith(p)) || ad.includes(p))) continue;
    const puan = ad === q ? 0 : ad.startsWith(q) ? 1 : 2;
    sonuc.push({ puan, id: n.id });
  }
  sonuc.sort((a, b) => a.puan - b.puan);
  return sonuc.slice(0, limit).map((s) => kisiKisa(g, s.id));
}

// Nesil haritası (kök = 0). Eşler aynı nesle, anne bağları ebeveyn-çocuk olarak yayılır —
// istemcideki reindex() ile aynı kural (ağaca evlilikle katılanlar da nesil alır).
export function nesilHaritasi(g) {
  const d = new Map();
  const kokler = (g.veri.nodes || []).filter((n) => !(g.veri.edges || []).some((e) => e.to === n.id && g.byId[e.from]));
  // alt ağacı en büyük kök (dünür ailesinin atası da köksüz görünür)
  const altSay = (id, gor = new Set()) => { if (gor.has(id)) return 0; gor.add(id);
    return 1 + (g.veri.edges || []).filter((e) => e.from === id).reduce((t, e) => t + altSay(e.to, gor), 0); };
  const kok = kokler.map((n) => [n, altSay(n.id)]).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (kok) {
    const yigin = [[kok.id, 0]];
    while (yigin.length) {
      const [id, k] = yigin.pop();
      if (d.has(id)) continue;
      d.set(id, k);
      (g.veri.edges || []).forEach((e) => { if (e.from === id && !d.has(e.to)) yigin.push([e.to, k + 1]); });
    }
  }
  for (let tur = 0; tur < 12; tur++) {
    let degisti = false;
    for (const m of g.veri.marriages || []) {
      if (d.has(m.from) && !d.has(m.to)) { d.set(m.to, d.get(m.from)); degisti = true; }
      if (d.has(m.to) && !d.has(m.from)) { d.set(m.from, d.get(m.to)); degisti = true; }
    }
    for (const e of [...(g.veri.edges || []), ...(g.veri.motherEdges || [])]) {
      if (d.has(e.from) && !d.has(e.to)) { d.set(e.to, d.get(e.from) + 1); degisti = true; }
      if (d.has(e.to) && !d.has(e.from)) { d.set(e.from, d.get(e.to) - 1); degisti = true; }
    }
    if (!degisti) break;
  }
  return d;
}

// Doğum yılı: profil bilgisinde "dogum" (örn. "1938" ya da "12.03.1938")
export function dogumYili(n) {
  const m = /(\d{4})/.exec(String(n?.profile?.info?.dogum || ''));
  return m ? Number(m[1]) : null;
}

// ============================ SICAK ANLATIM ============================
// Akrabalık yolunu "A → B → C" listesi yerine aile büyüğünün anlatacağı gibi anlatır.
// Yol kartı, yerel yanıt ve asistan aynı metni kullanır.

// ---- Türkçe ekler (kesme işaretiyle): Emine'nin, Hamit'in, Aslan'ın, Fahri'ye, Hamit'ten ----
const UNLU = 'aeıioöuü';
const kucuk = (s) => String(s || '').toLocaleLowerCase('tr');
function sonUnlu(ad) { const k = kucuk(ad); for (let i = k.length - 1; i >= 0; i--) if (UNLU.includes(k[i])) return k[i]; return 'e'; }
const unluyleBiter = (ad) => UNLU.includes(kucuk(ad).slice(-1));
const DORTLU = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' };
const kalin = (ad) => 'aıou'.includes(sonUnlu(ad));
export const ilgiEki = (ad) => `${ad}'${unluyleBiter(ad) ? 'n' : ''}${DORTLU[sonUnlu(ad)]}n`;
export const yonelmeEki = (ad) => `${ad}'${unluyleBiter(ad) ? 'y' : ''}${kalin(ad) ? 'a' : 'e'}`;
export const ayrilmaEki = (ad) => `${ad}'${'fstkçşhp'.includes(kucuk(ad).slice(-1)) ? 't' : 'd'}${kalin(ad) ? 'a' : 'e'}n`;
// "Ali, Osman ve Asım"
const de = (ad) => (kalin(ad) ? 'da' : 'de');   // "Fahri Kaan da", "Emine de"
const liste = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ve ${a[a.length - 1]}`);

// Kişiden yukarı, verilen ataya giden ebeveyn zinciri: [kisi, ebeveyn, ..., ata]
function ataZinciri(g, kisi, ata) {
  const onceki = new Map([[kisi, null]]); const q = [kisi];
  while (q.length) {
    const c = q.shift();
    if (c === ata) { const z = []; let p = c; while (p !== null) { z.push(p); p = onceki.get(p); } return z.reverse(); }
    for (const p of (g.PARENTS.get(c) || [])) if (!onceki.has(p)) { onceki.set(p, c); q.push(p); }
  }
  return null;
}

// k kuşak yukarıdaki ata için akrabalık sözcüğü (torunun gözünden)
export function ataTerimi(kadin, k) {
  if (k === 1) return kadin ? 'annesi' : 'babası';
  if (k === 2) return kadin ? 'ninesi' : 'dedesi';
  if (k === 3) return kadin ? 'büyük ninesi' : 'büyük dedesi';
  return `${k} kuşak yukarıdaki ${kadin ? 'ninesi' : 'dedesi'}`;
}
const torunTerimi = (kadin, k) => (k === 1 ? (kadin ? 'kızı' : 'oğlu') : k === 2 ? 'torunu' : `${k} kuşak sonraki torunu`);

export function akrabalikAnlatisi(g, aId, bId) {
  const yalin = (id) => adiGoster(g.byId[id]?.name) || '?';
  const kadin = (id) => g.byId[id]?.sex === 'K';
  // Adaşlar ("Yüksel ile Yüksel") karışmasın: ikisini de baba/anne adıyla niteler
  const nitelik = new Map();
  if (aId !== bId && yalin(aId) === yalin(bId)) {
    for (const id of [aId, bId]) {
      const P = [...(g.PARENTS.get(id) || [])].map((p) => g.byId[p]).filter(Boolean);
      const e = P.find((p) => p.sex !== 'K') || P[0];
      if (e) nitelik.set(id, `${adiGoster(e.name)} ${kadin(id) ? 'kızı' : 'oğlu'} ${yalin(id)}`);
    }
  }
  const ad = (id) => nitelik.get(id) || yalin(id);
  const A = ad(aId), B = ad(bId);
  if (aId === bId) return { baslik: 'Aynı kişi', ozet: `${A} kendisi.`, cumleler: [] };
  const y = yolBul(g, aId, bId);
  if (!y) return { baslik: 'Kayıtlı bağ yok', ozet: `${A} ile ${B} arasında ağaçta kayıtlı bir bağ bulamadım. Belki bir halka eksik — bilen bir büyüğümüze sormaya değer.`, cumleler: [] };
  const o = y.ata;
  const cumleler = [];
  let baslik, ozet;

  if (!o && y.adimlar.length === 1) {
    return { baslik: 'Eşler', ozet: `${B}, ${ilgiEki(A)} eşi.`, cumleler: [], yol: y.yol, ata: null, etiket: y.etiket };
  }
  if (!o) {
    // Kan bağı yok: evlilik üzerinden bağlılar. Adımları akan bir cümleye çevir.
    const parca = y.adimlar.map((s, i) => (i === 0 ? `${ilgiEki(ad(s.kimden))} ${s.iliski} ${ad(s.kime)}` : `onun ${s.iliski} ${ad(s.kime)}`));
    baslik = 'Evlilikle akraba';
    ozet = `Ağaçta ${A} ile ${B} arasında kayıtlı bir kan bağı yok; bağ evlilik üzerinden kuruluyor.`;
    cumleler.push(`${parca.join(', ')}.`);
    return { baslik, ozet, cumleler, yol: y.yol, ata: null, etiket: y.etiket };
  }

  const ataAd = ad(o.id);
  const zA = ataZinciri(g, aId, o.id) || [aId, o.id];
  const zB = ataZinciri(g, bId, o.id) || [bId, o.id];
  // atadan kişiye inen ara kuşaklar (ata ve kişi hariç)
  const ara = (z) => z.slice(1, -1).reverse().map(ad);
  // en az `min` ara kuşak varsa "Soy, X'ten A, B ve C üzerinden Y'ye iniyor." (tek ara kişi
  // zaten özette adıyla geçiyor; tekrar etmesin)
  const soyCumlesi = (z, kisi, min = 2) => {
    const a = ara(z);
    return a.length >= min ? `Soy, ${ayrilmaEki(ataAd)} ${liste(a)} üzerinden ${yonelmeEki(kisi)} iniyor.` : null;
  };

  if (o.da === 0 || o.db === 0) {
    // Doğrudan ata–torun hattı
    const [ata, torun, k, z] = o.da === 0 ? [aId, bId, o.db, zB] : [bId, aId, o.da, zA];
    baslik = k === 1 ? (kadin(ata) ? 'Anne ile evladı' : 'Baba ile evladı')
      : k === 2 ? (kadin(ata) ? 'Nine ile torunu' : 'Dede ile torunu') : 'Aynı soy hattı';
    ozet = `${ad(ata)}, ${ilgiEki(ad(torun))} ${ataTerimi(kadin(ata), k)}; ${ad(torun)} ${de(ad(torun))} onun ${torunTerimi(kadin(torun), k)}.`;
    const s = soyCumlesi(z, ad(torun), 1); if (s) cumleler.push(s);
  } else if (o.da === 1 && o.db === 1) {
    const ortak = [...(g.PARENTS.get(aId) || [])].filter((p) => (g.PARENTS.get(bId) || new Set()).has(p)).map(ad);
    baslik = 'Kardeş';
    ozet = `${A} ile ${B} kardeş — ikisi de ${ilgiEki(liste(ortak.length ? ortak : [ataAd]))} çocukları.`;
  } else if (o.da === 1 || o.db === 1) {
    // Amca/dayı/hala/teyze — yeğen (ya da daha uzak kuşaktan)
    const [buyuk, yegen, k, z] = o.da === 1 ? [aId, bId, o.db, zB] : [bId, aId, o.da, zA];
    const kardesi = z[z.length - 2];               // yeğenin, büyükle kardeş olan atası
    if (k === 2) {
      const yoldan = kadin(kardesi) ? 'annesi' : 'babası';
      const [terim, unvan] = kadin(kardesi) ? (kadin(buyuk) ? ['teyzesi', 'Teyze'] : ['dayısı', 'Dayı'])
        : (kadin(buyuk) ? ['halası', 'Hala'] : ['amcası', 'Amca']);
      baslik = `${unvan} ile yeğeni`;
      ozet = `${ad(buyuk)}, ${ilgiEki(ad(yegen))} ${terim}: ${ilgiEki(ad(yegen))} ${yoldan} ${ad(kardesi)} ile ${ad(buyuk)} kardeş, ikisi de ${ilgiEki(ataAd)} çocukları.`;
    } else {
      baslik = 'Büyük kuşaktan akraba';
      ozet = `${ad(buyuk)}, ${ilgiEki(ad(yegen))} ${ataTerimi(kadin(kardesi), k - 1)} ${ilgiEki(ad(kardesi))} kardeşi; ikisi de ${ilgiEki(ataAd)} çocukları.`;
    }
    const s = soyCumlesi(z, ad(yegen)); if (s) cumleler.push(s);
  } else {
    // Kuzenler: atanın iki çocuğundan inen iki dal
    const derece = Math.min(o.da, o.db) - 1, fark = Math.abs(o.da - o.db);
    const dalA = zA[zA.length - 2], dalB = zB[zB.length - 2];
    baslik = derece === 1 && !fark ? 'Kuzen' : 'Aynı kökün iki dalı';
    const terimA = o.da - 1 === 0 ? '' : `${ilgiEki(A)} ${ataTerimi(kadin(dalA), o.da - 1)} `;
    const terimB = o.db - 1 === 0 ? '' : `${ilgiEki(B)} ${ataTerimi(kadin(dalB), o.db - 1)} `;
    ozet = derece === 1 && !fark
      ? `${A} ile ${B} kuzen: ${terimA}${ad(dalA)} ile ${terimB}${ad(dalB)} kardeş, ikisi de ${ilgiEki(ataAd)} çocukları.`
      : `${A} ile ${B} aynı kökün iki dalı: ortak ataları ${ataAd}. ${terimA}${ad(dalA)} ile ${terimB}${ad(dalB)} kardeşmiş; dallar oradan ayrılıp bugüne uzanmış.`;
    const sA = soyCumlesi(zA, A), sB = soyCumlesi(zB, B);
    if (sA) cumleler.push(sA);
    if (sB) cumleler.push(sB);
    const genc = o.da > o.db ? A : B;
    if (derece > 1 || fark) cumleler.push(`Ölçüyle söylersek: ${derece}. dereceden kuzenler${fark ? `; ${genc} ${fark === 1 ? 'bir' : fark} kuşak daha genç` : ''}.`);
  }
  return { baslik, ozet, cumleler, yol: y.yol, ata: o, etiket: y.etiket };
}

// ============================ ÜÇ YÖNLÜ BİRLEŞTİRME ============================
// İki cihaz aynı anda düzenleyince (biri mobilde fotoğraf, öbürü bilgisayarda bilgi) ağaç bütün
// olarak kaydedildiği için son kaydeden öbürünün değişikliğini siliyordu. Kaydı sunucu reddedince
// (409) istemci şunu yapar: taban = son eşitlenen sunucu sürümü, yerel = kendi ekranı,
// sunucu = güncel sürüm. Yalnızca YEREL'de tabana göre DEĞİŞEN alanlar sunucunun üstüne işlenir;
// kişi alanları ve profil alanları (foto, bilgi, anılar…) ayrı ayrı birleşir.
// Boş değerler ("", {}, [], null) "yok" sayılır: bir cihazda varsayılan boş profil oluşması
// (photo:"") başka cihazdaki gerçek fotoğrafı silmesin.
const _bos = (x) => x === undefined || x === null || x === '' ||
  (Array.isArray(x) ? x.length === 0 : (typeof x === 'object' && Object.keys(x).every((k) => _bos(x[k]))));
const _j = (x) => JSON.stringify(_bos(x) ? null : x);
const _nesne = (x) => x && typeof x === 'object' && !Array.isArray(x);
// Değer düzeyinde üç yönlü birleştirme (her derinlikte)
function birlestirDeger(t, y, s) {
  if (_j(t) === _j(y)) return s;                 // yerelde değişmemiş → sunucununki
  if (_j(t) === _j(s)) return y;                 // sunucuda değişmemiş → yereldeki
  if (_nesne(y) && (_nesne(s) || s === undefined || s === null)) {
    const sonuc = { ...(s || {}) };
    for (const a of new Set([...Object.keys(y), ...Object.keys(_nesne(t) ? t : {})])) {
      const v = birlestirDeger(_nesne(t) ? t[a] : undefined, y[a], (s || {})[a]);
      if (v === undefined) delete sonuc[a]; else sonuc[a] = v;
    }
    return sonuc;
  }
  if (Array.isArray(y) && (Array.isArray(s) || _bos(s))) {
    // liste (anılar, galeri…): sunucudakiler + yerelde eklenenler − yerelde silinenler
    const tk = new Set((Array.isArray(t) ? t : []).map((e) => JSON.stringify(e)));
    const yk = new Set(y.map((e) => JSON.stringify(e)));
    const out = (Array.isArray(s) ? s : []).filter((e) => !(tk.has(JSON.stringify(e)) && !yk.has(JSON.stringify(e))));
    const ok = new Set(out.map((e) => JSON.stringify(e)));
    for (const e of y) { const k = JSON.stringify(e); if (!tk.has(k) && !ok.has(k)) out.push(e); }
    return out;
  }
  return _bos(y) && !_bos(s) ? s : y;            // iki tarafta da değişen tek değer: yerel kazanır (boşsa sunucu)
}
export function agacBirlestir(taban, yerel, sunucu) {
  taban = taban || {}; yerel = yerel || {}; sunucu = sunucu || {};
  const harita = (a) => new Map((a || []).map((n) => [n.id, n]));
  const T = harita(taban.nodes), Y = harita(yerel.nodes), S = harita(sunucu.nodes);
  const sonuc = new Map(S);
  for (const [id, n] of Y) {
    const t = T.get(id), sv = S.get(id);
    if (!sv) { if (!t || _j(t) !== _j(n)) sonuc.set(id, n); }   // sunucuda yok: yeni ya da yerelde düzenlenmiş
    else sonuc.set(id, birlestirDeger(t, n, sv));
  }
  for (const id of T.keys()) if (!Y.has(id)) sonuc.delete(id);   // yerelde silinen
  const nodes = [...S.keys()].filter((id) => sonuc.has(id)).map((id) => sonuc.get(id))
    .concat([...sonuc.keys()].filter((id) => !S.has(id)).map((id) => sonuc.get(id)));
  const bag = (ad) => {
    const k = (e) => `${e.from}|${e.to}`;
    const t = new Set((taban[ad] || []).map(k)), y = new Map((yerel[ad] || []).map((e) => [k(e), e]));
    const out = new Map((sunucu[ad] || []).map((e) => [k(e), e]));
    for (const [key, e] of y) if (!t.has(key)) out.set(key, e);
    for (const key of t) if (!y.has(key)) out.delete(key);
    return [...out.values()].filter((e) => sonuc.has(e.from) && sonuc.has(e.to));
  };
  const birlesik = { ...sunucu };
  for (const a of Object.keys(yerel)) {
    if (['nodes', 'edges', 'motherEdges', 'marriages'].includes(a)) continue;
    if (_j(yerel[a]) !== _j(taban[a])) birlesik[a] = yerel[a];
  }
  birlesik.nodes = nodes;
  for (const ad of ['edges', 'motherEdges', 'marriages']) if (yerel[ad] || sunucu[ad]) birlesik[ad] = bag(ad);
  return birlesik;
}

// Ad karşılaştırma anahtarı: harf/aksan duyarsız, SIRA NUMARASI KORUNUR. Ağaçta aynı adlı kardeşler
// sonlarına sayı alarak ayrılır ("Hasan1", "Hasan2"; ekranda ikisi de "Hasan") — eskiden küçük yaşta
// ölen çocuğun adının sonraki kardeşe verilmesi yaygındı. Sayıyla ayrılmış adlar FARKLI sayılır.
const adAnahtari = (s) => String(s || '').replace('★', '').toLocaleLowerCase('tr').replace(/[’'`]/g, ' ')
  .replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

// ---- AYNI KİŞİNİN İKİ KAYDINI BİRLEŞTİR (yönetici) ----
// Örn. "Nevin Kaya" (Celal Kaya kızı) ve "Nevin Arslan (Kaya)" (Fahri Kaan'ın annesi) aynı kişi.
// `silId`'nin bütün bağları (baba/anne/evlilik) `tutId`'ye taşınır, profil birleşir
// (tutulanın dolu alanı kalır, boşsa silinenin değeri gelir; galeri/anılar toplanır),
// başkalarının eş yazıları ve kin bağları güncellenir, silinen kayıt kalkar.
// Tekrarlanan bağ ve kişinin kendisine bağı oluşmaz. Girdi değişmez.
export function kisiBirlestir(veri0, tutId, silId) {
  if (!tutId || !silId || tutId === silId) throw new Error('İki farklı kişi seç');
  const veri = JSON.parse(JSON.stringify(veri0));
  const tut = (veri.nodes || []).find((n) => n.id === tutId), sil = (veri.nodes || []).find((n) => n.id === silId);
  if (!tut || !sil) throw new Error('Kişi bulunamadı');
  if ((tut.sex || '') !== (sil.sex || '')) throw new Error('Farklı cinsiyetteki iki kayıt aynı kişi olamaz');
  const ad = (s) => String(s || '').replace(' (aileden)', '').trim();
  const tasi = (liste, tur) => {
    const gor = new Set(), out = [];
    for (const e of liste || []) {
      const x = { ...e, from: e.from === silId ? tutId : e.from, to: e.to === silId ? tutId : e.to };
      if (x.from === x.to) continue;
      // evlilik yönsüz; ağaç/anne bağında çocuğun tek babası/annesi olur
      const k = tur === 'es' ? [x.from, x.to].sort().join('|') : `${x.from}>${x.to}`;
      if (gor.has(k)) continue; gor.add(k); out.push(x);
    }
    if (tur !== 'es') {   // aynı çocuğa iki farklı baba/anne düşerse: tutulanın bağı kalır
      const cocuk = new Map();
      for (const e of out) { const v = cocuk.get(e.to); if (!v || e.from === tutId) cocuk.set(e.to, e); }
      return out.filter((e) => cocuk.get(e.to) === e);
    }
    return out;
  };
  veri.edges = tasi(veri.edges, 'baba');
  veri.motherEdges = tasi(veri.motherEdges, 'anne');
  veri.marriages = tasi(veri.marriages, 'es');
  // profil: tutulan esas, boş alanlar silinenden; liste alanları birleşir
  const pt = tut.profile || {}, ps = sil.profile || {};
  const liste = (a, b) => { const out = [...(a || [])]; const k = new Set(out.map((x) => JSON.stringify(x)));
    for (const x of b || []) if (!k.has(JSON.stringify(x))) out.push(x); return out; };
  const p = { ...ps, ...Object.fromEntries(Object.entries(pt).filter(([, v]) => v !== '' && v != null)) };
  p.info = { ...(ps.info || {}), ...Object.fromEntries(Object.entries(pt.info || {}).filter(([, v]) => v !== '' && v != null)) };
  for (const a of ['gallery', 'memories']) if (pt[a] || ps[a]) p[a] = liste(pt[a], ps[a]);
  if (Object.keys(p).length) tut.profile = p;
  for (const a of ['fatherExt', 'tel', 'mother']) if (!tut[a] && sil[a]) tut[a] = sil[a] === tutId ? null : sil[a];
  if (sil.alive === false) tut.alive = false;
  // eş yazıları: tek bir listede, adı tekrarsız
  const esler = []; for (const s of [...(tut.spouse || []), ...(sil.spouse || [])]) if (!esler.some((x) => ad(x) === ad(s))) esler.push(s);
  tut.spouse = esler;
  if (!tut.kin && sil.kin && sil.kin !== tutId) tut.kin = sil.kin;
  veri.nodes = veri.nodes.filter((n) => n.id !== silId);
  for (const n of veri.nodes) {
    if (n.kin === silId) n.kin = tutId;
    if (n.mother === silId) n.mother = tutId;
    if (Array.isArray(n.spouse)) {
      const yeni = [];
      for (const s of n.spouse) {
        const x = ad(s) === ad(sil.name) ? s.replace(ad(sil.name), ad(tut.name)) : s;
        if (!yeni.some((y) => ad(y) === ad(x))) yeni.push(x);
      }
      n.spouse = yeni;
    }
  }
  return { veri, tut: tutId, silinen: silId };
}

// Aynı kişi olabilecek kayıtlar: adı (soyad/parantez hariç ilk ad) aynı, farklı id.
// Yöneticiye "birleştir" önerisi için; karar her zaman yöneticinin.
// Babaları farklı olan adaşlar (ağaçta çok sayıda Mehmet, Fahri…) önerilmez: en az birinin babası
// bilinmiyorsa (eşle ya da ayrı eklenmiş) ya da babaları aynıysa önerilir.
export function olasiKopyalar(veri, id) {
  const ilk = (s) => adAnahtari(s).split(' ')[0];
  const baba = new Map((veri.edges || []).map((e) => [e.to, e.from]));
  const n = (veri.nodes || []).find((x) => x.id === id); if (!n) return [];
  return (veri.nodes || []).filter((x) => x.id !== id && x.sex === n.sex && ilk(x.name) === ilk(n.name)
    && (!baba.get(x.id) || !baba.get(n.id) || baba.get(x.id) === baba.get(n.id))
    && baba.get(x.id) !== n.id && baba.get(n.id) !== x.id);
}

// ---- KURAL: anne-babası aynı iki kişi aynı adı taşıyamaz ----
// Aynı baba (edges) ve aynı anne (motherEdges) altında aynı adlı, aynı cinsiyette iki kardeş = aynı
// kişinin iki kaydı. Anahtar: baba|anne|cinsiyet|ad (ad: soyad ve sıra numarası dahil, harf/aksan duyarsız).
// Anne-babası hiç bilinmeyenler ve "Yeni kişi" taslağı kural dışı. Ad anahtarı: adAnahtari (sıra no korunur).
const TASLAK_AD = 'yeni kisi';
export function ayniAdliKardesler(veri) {
  const baba = new Map((veri.edges || []).map((e) => [e.to, e.from]));
  const anne = new Map((veri.motherEdges || []).map((e) => [e.to, e.from]));
  const gruplar = new Map();
  for (const n of veri.nodes || []) {
    const b = baba.get(n.id) || '', a = anne.get(n.id) || '', ad = adAnahtari(n.name);
    if ((!b && !a) || !ad || ad === TASLAK_AD) continue;
    const k = `${b}|${a}|${n.sex || ''}|${ad}`;   // kız ve oğlan aynı adı taşısa da ayrı kişidir
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k).push(n);
  }
  return [...gruplar.entries()].filter(([, l]) => l.length > 1)
    .map(([anahtar, l]) => ({ anahtar, ad: adiGoster(l[0].name), ids: l.map((n) => n.id) }));
}
// Yeni veride, eskisinde OLMAYAN kural ihlalleri (eski verideki mevcut kopyalar kaydı engellemez;
// yönetici onları "Birleştir" ile temizler).
export function yeniKardesIhlali(eski, yeni) {
  const once = new Set(ayniAdliKardesler(eski || { nodes: [] }).map((x) => x.anahtar + '#' + x.ids.length));
  return ayniAdliKardesler(yeni).filter((x) => !once.has(x.anahtar + '#' + x.ids.length));
}
export const kardesIhlaliMetni = (l) =>
  `Anne-babası aynı iki kişi aynı adı taşıyamaz: ${l.map((x) => `“${x.ad}”`).join(', ')}. Aynı kişiyse kayıtları birleştir; farklı kişilerse adın sonuna sıra numarası ekle (ör. ${l[0].ad}2 — ekranda yine “${l[0].ad}” görünür).`;

// ---- ÇİFT KAYIT TARAMASI (yönetici "Çift kayıtlar" ekranı) ----
// Aynı kişinin iki kaydı olabilecek çiftler, güçlüden zayıfa:
//   kural   → anne-babası aynı, adı aynı (ayniAdliKardesler) — ya birleştirilmeli ya sıra no almalı
//   tam-ad  → ad + soyad sözcükleri biri ötekinde tümüyle geçiyor ("Nevin Kaya" ⊂ "Nevin Arslan (Kaya)"),
//             aynı cinsiyet, babaları çelişmiyor (biri bilinmiyor ya da aynı)
// Tek sözcüklü adaşlar (çok sayıda Mehmet, Ali) önerilmez; karar her zaman yöneticinin.
export function ciftKayitlar(veri) {
  const by = Object.fromEntries((veri.nodes || []).map((n) => [n.id, n]));
  const baba = new Map((veri.edges || []).map((e) => [e.to, e.from]));
  const gor = new Set(), out = [];
  const ekle = (a, b, neden) => { const k = [a, b].sort().join('|'); if (gor.has(k) || a === b) return; gor.add(k); out.push({ ids: [a, b], neden }); };
  for (const g of ayniAdliKardesler(veri)) for (let i = 1; i < g.ids.length; i++) ekle(g.ids[0], g.ids[i], 'kural');
  const sozcuk = (n) => adAnahtari(n.name).replace(/\d+/g, '').split(' ').filter(Boolean);
  const l = (veri.nodes || []).filter((n) => sozcuk(n).length >= 2);
  for (const a of l) for (const b of veri.nodes || []) {
    if (a.id === b.id || a.sex !== b.sex) continue;
    const sa = sozcuk(a), sb = sozcuk(b);
    if (sa[0] !== sb[0] || !sa.every((w) => sb.includes(w))) continue;
    const ba = baba.get(a.id), bb = baba.get(b.id);
    if (ba && bb && ba !== bb) continue;
    if (ba === b.id || bb === a.id) continue;
    ekle(a.id, b.id, 'tam-ad');
  }
  return out.map((c) => ({ ...c, adlar: c.ids.map((i) => by[i] && by[i].name) }));
}

// Denetim eşikleri (istemci de bu dosyayı kullandığı için burada; ayar.js tarayıcıya kopyalanmıyor)
export const DENETIM = { ebeveynMinYas: 13, profilMinAlan: 2 };

// ---- VERİ DENETİMİ (yönetici "🩺 Veri denetimi" ekranı) ----
// Ağaçtaki tutarsızlıkları bulur; hiçbirini kendisi düzeltmez. Her bulgu:
// { tur, onem: 'yuksek'|'orta'|'dusuk', mesaj, ids }
// Örnek: "Yüksel" kaydının adı yanlışlıkla "Nurten" yapılınca eşi Nevin'in eş yazısı hâlâ
// "Yüksel" der → 'es-adi-uyusmuyor' bulgusu bunu yakalar.
export function veriDenetimi(veri) {
  const N = veri.nodes || [], by = Object.fromEntries(N.map((n) => [n.id, n]));
  const ad = (n) => adiGoster(n && n.name);
  const ilk = (s) => adAnahtari(String(s || '').replace(' (aileden)', '')).replace(/\d+/g, '').split(' ')[0] || '';
  const esId = new Map();
  for (const m of veri.marriages || []) for (const [a, b] of [[m.from, m.to], [m.to, m.from]]) {
    if (!esId.has(a)) esId.set(a, []); esId.get(a).push(b);
  }
  const babaKenar = veri.edges || [], anneKenar = veri.motherEdges || [];
  const babaOf0 = new Map(babaKenar.map((e) => [e.to, e.from]));
  const out = [], ekle = (tur, onem, mesaj, ids) => out.push({ tur, onem, mesaj, ids });

  // 1) Bağ var ama kişi yok (kırık bağ)
  for (const [l, tur] of [[babaKenar, 'baba'], [anneKenar, 'anne'], [veri.marriages || [], 'evlilik']])
    for (const e of l) if (!by[e.from] || !by[e.to])
      ekle('kirik-bag', 'yuksek', `Kırık ${tur} bağı: ${by[e.from] ? ad(by[e.from]) : e.from} → ${by[e.to] ? ad(by[e.to]) : e.to} (kişilerden biri ağaçta yok)`, [e.from, e.to].filter((i) => by[i]));

  // 2) Evli olduğu kişinin adı, eşin yazısında farklı (ad değişikliği / yanlış kişi)
  for (const n of N) for (const e of esId.get(n.id) || []) {
    const es = by[e]; if (!es) continue;
    const yazilar = (es.spouse || []).map(ilk);
    if (yazilar.length && !yazilar.includes(ilk(n.name)))
      ekle('es-adi-uyusmuyor', 'yuksek', `${ad(n)}, ${ad(es)} ile evli görünüyor ama ${ad(es)} kaydındaki eş adı “${(es.spouse || []).map((s) => adiGoster(String(s).replace(' (aileden)', ''))).join(', ')}”. Ad yanlışlıkla değişmiş ya da bağ yanlış kişiye kurulmuş olabilir.`, [n.id, es.id]);
  }
  // 3) Eş yazısı ağaçta bir kişiyi gösteriyor ("(aileden)") ama evlilik bağı yok
  for (const n of N) for (const s of n.spouse || []) {
    if (!String(s).includes('(aileden)')) continue;
    const esler = (esId.get(n.id) || []).map((i) => by[i]).filter(Boolean);
    if (!esler.some((x) => ilk(x.name) === ilk(s)))
      ekle('es-bagsiz', 'orta', `${ad(n)} kaydında eş “${adiGoster(String(s).replace(' (aileden)', ''))}” ağaçtan biri olarak yazılı ama aralarında evlilik bağı yok.`, [n.id]);
  }
  // 4) kin (eş göstergesi) olmayan ya da eş olmayan kişiyi gösteriyor
  for (const n of N) if (n.kin && (!by[n.kin] || !(esId.get(n.id) || []).includes(n.kin)))
    ekle('kin-yanlis', 'dusuk', `${ad(n)} kaydının eş göstergesi ${by[n.kin] ? `“${ad(by[n.kin])}” kişisini gösteriyor ama evli değiller` : 'ağaçta olmayan birini gösteriyor'}.`, [n.id, n.kin].filter((i) => by[i]));
  // 5) Anne bağı yanlış kişide: anne olarak bir ERKEK bağlı (çoğu zaman babanın kendisi —
  //    gerçek anne bağlanmamış). Kişi başına tek bulgu, çocuklar listelenir.
  const grupla = (l) => { const g = new Map(); for (const e of l) { if (!g.has(e.from)) g.set(e.from, []); g.get(e.from).push(e.to); } return g; };
  const anneErkek = grupla(anneKenar.filter((e) => by[e.from] && by[e.from].sex === 'E' && by[e.to]));
  for (const [ebeveyn, cocuklar] of anneErkek) {
    const ayni = cocuklar.filter((c) => babaOf0.get(c) === ebeveyn);
    ekle('anne-erkek', 'yuksek', `${ad(by[ebeveyn])} erkek olduğu hâlde ${cocuklar.map((c) => ad(by[c])).join(', ')} kişisinin ANNESİ olarak kayıtlı${ayni.length ? ' (aynı zamanda babası — gerçek anne bağlanmamış)' : ''}. Anneyi düzelt.`, [ebeveyn, ...cocuklar]);
  }
  // 5b) Kızların çocukları ağaçta annelerinin altında çizilir (1956 çizimindeki gibi) — bu doğru;
  //     yalnız çocuğun ebeveyn rolü "baba" yazılmışsa etiket yanlıştır (düşük önem).
  const kadinAgac = grupla(babaKenar.filter((e) => by[e.from] && by[e.from].sex === 'K' && by[e.to] && (by[e.to].parentRole || 'baba') !== 'anne'));
  for (const [ebeveyn, cocuklar] of kadinAgac)
    ekle('rol-etiketi', 'dusuk', `${ad(by[ebeveyn])} kadın; ${cocuklar.map((c) => ad(by[c])).join(', ')} kaydında ebeveyn rolü "baba" yazılı ("anne" olmalı).`, [ebeveyn, ...cocuklar]);
  // 5c) Anne alanı (n.mother) kadın olmayan birini ya da babayı gösteriyor
  for (const n of N) if (n.mother && by[n.mother] && by[n.mother].sex === 'E' && !anneErkek.has(n.mother))
    ekle('anne-alani', 'yuksek', `${ad(n)} kaydında anne olarak erkek bir kişi (${ad(by[n.mother])}) yazılı.`, [n.id, n.mother]);
  for (const m of veri.marriages || []) if (by[m.from] && by[m.to] && (m.from === m.to))
    ekle('kendisiyle-evli', 'yuksek', `${ad(by[m.from])} kendisiyle evli görünüyor.`, [m.from]);
  // 6) Kendi atası (döngü): bir kişi kendi soyunun üstünde
  const babaOf = new Map(babaKenar.map((e) => [e.to, e.from]));
  for (const n of N) { let x = babaOf.get(n.id), i = 0; while (x && i < N.length) { if (x === n.id) { ekle('dongu', 'yuksek', `${ad(n)} kendi atası olarak görünüyor (baba bağlarında döngü).`, [n.id]); break; } x = babaOf.get(x); i++; } }
  // 7) Doğum yılı: çocuk ebeveynden önce ya da ebeveyn çok genç (DENETIM.ebeveynMinYas)
  for (const e of [...babaKenar, ...anneKenar]) {
    const p = by[e.from], c = by[e.to]; const yp = dogumYili(p), yc = dogumYili(c);
    if (yp && yc && yc - yp < DENETIM.ebeveynMinYas)
      ekle('dogum-yili', 'orta', `${ad(c)} (${yc}) ile ebeveyni ${ad(p)} (${yp}) arasında yalnız ${yc - yp} yıl var.`, [p.id, c.id]);
  }
  // 8) Aynı profil iki kişide (yanlış kişiye kopyalanmış bilgi/fotoğraf)
  const imza = new Map();
  for (const n of N) {
    const p = n.profile || {}, i = p.info || {};
    const parca = [p.photo || '', ...Object.keys(i).sort().filter((k) => k !== 'dogum').map((k) => `${k}=${String(i[k]).trim()}`).filter((x) => !/=$/.test(x))];
    if (parca.filter(Boolean).length < DENETIM.profilMinAlan) continue;
    const k = parca.join('|'); if (!imza.has(k)) imza.set(k, []); imza.get(k).push(n);
  }
  for (const l of imza.values()) if (l.length > 1)
    ekle('ayni-profil', 'yuksek', `Aynı profil (fotoğraf/meslek bilgisi) ${l.map(ad).join(', ')} kayıtlarında birebir aynı — bilgi yanlış kişiye kopyalanmış olabilir.`, l.map((n) => n.id));
  // 9) Aynı fotoğraf iki kişide
  const foto = new Map();
  for (const n of N) { const f = n.profile && n.profile.photo; if (f) { if (!foto.has(f)) foto.set(f, []); foto.get(f).push(n); } }
  for (const l of foto.values()) if (l.length > 1 && !out.some((o) => o.tur === 'ayni-profil' && l.every((n) => o.ids.includes(n.id))))
    ekle('ayni-foto', 'orta', `Aynı profil fotoğrafı ${l.map(ad).join(', ')} kayıtlarında kullanılıyor.`, l.map((n) => n.id));
  // 10) Hiçbir bağı olmayan kişi (ağaçta yüzüyor)
  const bagli = new Set([...babaKenar, ...anneKenar, ...(veri.marriages || [])].flatMap((e) => [e.from, e.to]));
  for (const n of N) if (!bagli.has(n.id) && N.length > 1)
    ekle('bagsiz-kisi', 'dusuk', `${ad(n)} hiçbir kişiye bağlı değil.`, [n.id]);
  // 11) Taslak ad kalmış
  for (const n of N) if (/^yeni kişi$/i.test(ad(n)))
    ekle('taslak-ad', 'dusuk', `Adı girilmemiş bir kayıt var (“Yeni kişi”).`, [n.id]);
  // 11b) Cinsiyeti yanlış girilmiş olabilir
  for (const c of cinsiyetSuphesi(veri))
    ekle('cinsiyet-suphe', 'orta', `${c.ad} ${c.sex === 'K' ? 'KADIN' : 'ERKEK'} olarak kayıtlı — ${c.neden.join('; ')}.`, [c.id]);
  // 12) Çift kayıt adayları
  for (const c of ciftKayitlar(veri))
    ekle('cift-kayit', c.neden === 'kural' ? 'orta' : 'yuksek', `Aynı kişi olabilir: ${c.adlar.map(adiGoster).join(' ↔ ')} (${c.neden === 'kural' ? 'anne-babası ve adı aynı' : 'ad ve soyad örtüşüyor'}).`, c.ids);

  // 13) Eksik/çelişkili ilişkiler (iliskileriTamamla ile tek dokunuşta düzelir)
  for (const x of iliskileriTamamla(veri).islemler) {
    if (x.tur === 'evlilik') ekle('ebeveyn-evli-degil', 'orta', `${x.ids.map((i) => ad(by[i])).join(' ile ')} ortak çocukları olduğu hâlde evli olarak bağlı değil — kardeşler kopuk görünür.`, x.ids);
    else if (x.tur === 'anne') ekle('anne-eksik', 'orta', `${ad(by[x.ids[0]])} kişisinin annesi boş; kardeşlerinin annesi ${ad(by[x.ids[1]])} — kardeş bağı kopuk.`, x.ids);
    else if (x.tur === 'medeni') {
      const i = (by[x.ids[0]].profile || {}).info || {};
      if (i.marital === 'Bekâr') ekle('medeni-celiski', 'orta', `${ad(by[x.ids[0]])} “Bekâr” yazılı ama eşi kayıtlı.`, x.ids);
    }
  }

  const sira = { yuksek: 0, orta: 1, dusuk: 2 };
  return out.sort((a, b) => sira[a.onem] - sira[b.onem]);
}

// ---- İLİŞKİLERDEN TÜRETİLEN BİLGİLER (canlı ağaç) ----
// Kişi kartı, Çınar ve denetim aynı kuralları kullansın diye burada.

const _esHaritasi = (veri) => {
  const m = new Map(), ekle = (a, b) => { if (!m.has(a)) m.set(a, new Set()); m.get(a).add(b); };
  for (const e of veri.marriages || []) if (e.from !== e.to) { ekle(e.from, e.to); ekle(e.to, e.from); }
  return m;
};

// Medeni durum, eşlerden: eşi (bağ ya da yazı) olan → "Evli"; kişi yaşıyor ve bağlı eşlerin
// HEPSİ vefat etmiş, yazılı başka eş yok → "Dul". Eşi yoksa "" (bilinmiyor — "Bekâr" denmez).
export function medeniOtomatik(veri, id) {
  const by = Object.fromEntries((veri.nodes || []).map((n) => [n.id, n]));
  const n = by[id]; if (!n) return '';
  const bagli = [...(_esHaritasi(veri).get(id) || [])].map((i) => by[i]).filter(Boolean);
  const bagliAd = new Set(bagli.map((x) => adAnahtari(adiGoster(x.name)).split(' ')[0]));
  const yalnizYazi = (n.spouse || []).map((s) => adAnahtari(String(s).replace(' (aileden)', '')).split(' ')[0])
    .filter((a) => a && !bagliAd.has(a));
  if (!bagli.length && !yalnizYazi.length) return '';
  if (n.alive !== false && bagli.length && !yalnizYazi.length && bagli.every((x) => x.alive === false)) return 'Dul';
  return 'Evli';
}

// Gösterilecek medeni durum: elle girilen önce, boşsa ilişkilerden.
export function medeniDurum(veri, id) {
  const n = (veri.nodes || []).find((x) => x.id === id);
  const elle = n && n.profile && n.profile.info && n.profile.info.marital;
  return elle ? { deger: elle, otomatik: false } : { deger: medeniOtomatik(veri, id), otomatik: true };
}

// Kardeşler: baba (edges) VE anne (motherEdges) üzerinden. tur: 'oz' | 'baba-bir' | 'anne-bir'.
// Annesi kayıtlı olmayan kardeş, babanın TEK eşi ise o annenin çocuğu sayılır (çıkarım: 'oz').
export function kardesler(veri, id) {
  const baba = new Map(), anne = new Map();
  for (const e of veri.edges || []) baba.set(e.to, e.from);
  for (const e of veri.motherEdges || []) anne.set(e.to, e.from);
  const by = Object.fromEntries((veri.nodes || []).map((n) => [n.id, n]));
  // ağaç-ebeveyni kadınsa (kızın çocuğu annesinin altında) o, anne sayılır
  const ebeveyn = (c) => {
    let b = baba.get(c), a = anne.get(c);
    if (b && by[b] && by[b].sex === 'K' && !a) { a = b; b = null; }
    if (b && a === b) a = null;
    return { b: b || null, a: a || null };
  };
  const es = _esHaritasi(veri);
  const tekEs = (b) => { const l = [...(es.get(b) || [])]; return l.length === 1 ? l[0] : null; };
  const anneSon = (c) => { const { b, a } = ebeveyn(c); return a || (b ? tekEs(b) : null); };
  const ben = ebeveyn(id), benAnne = anneSon(id);
  const aday = new Set();
  for (const [c, p] of baba) if (c !== id && (p === ben.b || p === ben.a || p === benAnne)) aday.add(c);
  for (const [c, p] of anne) if (c !== id && (p === ben.a || p === ben.b || p === benAnne)) aday.add(c);
  const out = [];
  for (const c of aday) {
    if (!by[c]) continue;
    const o = ebeveyn(c), oAnne = anneSon(c);
    const ayniBaba = !!(ben.b && o.b && ben.b === o.b);
    const ayniAnne = !!(benAnne && oAnne && benAnne === oAnne);
    const tur = ayniBaba && ayniAnne ? 'oz'
      : ayniBaba ? (benAnne && oAnne ? 'baba-bir' : 'oz')
      : ayniAnne ? (ben.b && o.b ? 'anne-bir' : 'oz') : null;
    if (tur) out.push({ id: c, tur });
  }
  return out;
}

// Eksik ilişkileri tamamla (önizlemeli; kullanıcı onaylar). Yalnız ÇIKARILABİLENİ ekler, hiçbir şey silmez:
//  1) Çocuğun babası ve annesi kayıtlı ama ikisi evli değil → evlilik bağı
//  2) Annesi boş çocuk; babasının TEK eşi var ve o eş, babanın en az bir başka çocuğunun annesi → anne bağı
//  3) Medeni durumu boş ama eşi olan → "Evli"/"Dul"; "Bekâr" yazılı ama eşi olan → "Evli"
// Dönüş: { veri, sayi, ozet, islemler:[{tur, ids, mesaj}] }
export function iliskileriTamamla(veri0) {
  const veri = JSON.parse(JSON.stringify(veri0));
  veri.marriages = veri.marriages || []; veri.motherEdges = veri.motherEdges || []; veri.edges = veri.edges || [];
  const by = Object.fromEntries((veri.nodes || []).map((n) => [n.id, n]));
  const ad = (i) => adiGoster(by[i] && by[i].name);
  const islemler = [];
  const evli = () => _esHaritasi(veri);
  // 1) ebeveynler evli değil
  const baba = new Map(veri.edges.map((e) => [e.to, e.from]));
  const anneOf = new Map(veri.motherEdges.map((e) => [e.to, e.from]));
  const eklenen = new Set();
  for (const [c, a] of anneOf) {
    const b = baba.get(c);
    if (!b || !by[b] || !by[a] || a === b || by[b].sex === 'K') continue;
    const k = [a, b].sort().join('|'); if (eklenen.has(k) || (evli().get(a) || new Set()).has(b)) continue;
    eklenen.add(k);
    veri.marriages.push({ from: b, to: a, type: 'marriage' });
    islemler.push({ tur: 'evlilik', ids: [b, a], mesaj: `${ad(b)} ile ${ad(a)} evli olarak bağlandı (ortak çocukları var)` });
  }
  // 2) eksik anne
  const es = evli();
  for (const [c, b] of baba) {
    if (!by[c] || !by[b] || by[b].sex === 'K' || anneOf.has(c)) continue;
    const l = [...(es.get(b) || [])]; if (l.length !== 1) continue;
    const w = l[0]; if (!by[w] || by[w].sex === 'E') continue;
    const kardesAnnesi = [...baba].some(([x, bb]) => bb === b && x !== c && anneOf.get(x) === w);
    if (!kardesAnnesi) continue;
    veri.motherEdges.push({ from: w, to: c, type: 'mother' }); anneOf.set(c, w);
    if (!by[c].mother) by[c].mother = w;
    islemler.push({ tur: 'anne', ids: [c, w], mesaj: `${ad(c)} kişisinin annesi ${ad(w)} olarak bağlandı (kardeşleriyle aynı anne)` });
  }
  // 3) medeni durum
  for (const n of veri.nodes || []) {
    const oto = medeniOtomatik(veri, n.id); if (!oto) continue;
    const info = (n.profile && n.profile.info) || {};
    const simdi = info.marital || '';
    if (simdi && !(simdi === 'Bekâr' && oto)) continue;
    n.profile = n.profile || {}; n.profile.info = { ...info, marital: oto };
    islemler.push({ tur: 'medeni', ids: [n.id], mesaj: `${ad(n.id)}: medeni durum ${simdi ? `“${simdi}” → ` : ''}“${oto}”` });
  }
  const say = (t) => islemler.filter((x) => x.tur === t).length;
  return { veri, sayi: islemler.length, islemler,
    ozet: `${say('evlilik')} evlilik bağı, ${say('anne')} anne bağı, ${say('medeni')} medeni durum tamamlandı` };
}

// ---- KENDİNİ TAMAMLAYAN AĞAÇ: eksik bilgiler bakan kişiye göre küçük görevler ----
// "Deden Kadir'in doğum yılını biliyor musun?" En yakın akrabadan başlar; her görev tek dokunuşla
// cevaplanır. Dönüş: [{tur, id, soru, yakinlik, uzaklik}] (öncelik sırasıyla)

// Bakanın gözünden yakınlık sözü (2. tekil iyelik): baban, ninen, amcan, kayınbaban…
export function yakinlikSozu(g, ben, x) {
  if (ben === x) return 'sen';
  const P = (i) => [...(g.PARENTS.get(i) || [])], C = (i) => [...(g.CHILDREN.get(i) || [])], S = (i) => [...(g.SPOUSE.get(i) || [])];
  const K = (i) => g.byId[i] && g.byId[i].sex === 'K';
  const kardes = (i) => new Set(P(i).flatMap(C).filter((c) => c !== i));
  if (P(ben).includes(x)) return K(x) ? 'annen' : 'baban';
  if (C(ben).includes(x)) return K(x) ? 'kızın' : 'oğlun';
  if (S(ben).includes(x)) return 'eşin';
  if (kardes(ben).has(x)) return 'kardeşin';
  for (const p of P(ben)) {
    if (P(p).includes(x)) return K(x) ? 'ninen' : 'deden';
    if (kardes(p).has(x)) return K(p) ? (K(x) ? 'teyzen' : 'dayın') : (K(x) ? 'halan' : 'amcan');
    for (const pp of P(p)) if (P(pp).includes(x)) return K(x) ? 'büyük ninen' : 'büyük deden';
  }
  for (const c of C(ben)) if (C(c).includes(x)) return 'torunun';
  for (const k of kardes(ben)) if (C(k).includes(x)) return 'yeğenin';
  for (const e of S(ben)) if (P(e).includes(x)) return K(x) ? 'kayınvaliden' : 'kayınbaban';
  for (const p of P(ben)) for (const k of kardes(p)) if (C(k).includes(x)) return 'kuzenin';
  return '';
}
const iyelikIlgi = (soz, ad) => soz ? `${soz.charAt(0).toLocaleUpperCase('tr')}${soz.slice(1)} ${ilgiEki(ad)}` : ilgiEki(ad);
const iyelik = (soz, ad) => soz ? `${soz.charAt(0).toLocaleUpperCase('tr')}${soz.slice(1)} ${ad}` : ad;

export const TAMAMLA = { uzaklikMax: 3, hayattaNesilFarki: 3, aniUzaklikMax: 2 };

export function tamamlamaGorevleri(veri, ben, atla = new Set(), max = 30) {
  const g = grafKur(veri); if (!g.byId[ben]) return [];
  const d = nesilHaritasi(g), benN = d.get(ben);
  const uz = new Map([[ben, 0]]), q = [ben];
  while (q.length) { const c = q.shift(); if (uz.get(c) >= TAMAMLA.uzaklikMax) continue;
    for (const n of g.ADJ.get(c) || []) if (!uz.has(n)) { uz.set(n, uz.get(c) + 1); q.push(n); } }
  const anneVar = new Set((veri.motherEdges || []).map((e) => e.to));
  const babaOf = new Map((veri.edges || []).map((e) => [e.to, e.from]));
  const SIRA = { hayatta: 0, anne: 1, dogum: 2, foto: 3, ani: 4 };
  const out = [];
  for (const [id, u] of uz) {
    const n = g.byId[id]; if (!n || /^yeni kişi$/i.test(adiGoster(n.name))) continue;
    // "Nevin Arslan (Kaya)" → ek için parantezsiz ad: "Nevin Arslan'ın"
    const ad = adiGoster(n.name).replace(/\s*\([^)]*\)\s*$/, ''), soz = yakinlikSozu(g, ben, id), p = n.profile || {};
    const sen = id === ben;
    const ekle = (tur, soru) => { if (!atla.has(`${tur}:${id}`)) out.push({ tur, id, soru, yakinlik: soz, uzaklik: u }); };
    const nesilFarki = benN != null && d.has(id) ? benN - d.get(id) : 0;
    if (n.alive !== false && nesilFarki >= TAMAMLA.hayattaNesilFarki && !dogumYili(n))
      ekle('hayatta', `${iyelik(soz, ad)} hâlâ hayatta mı? Ağaçta yaşıyor görünüyor.`);
    const b = babaOf.get(id);
    if (b && g.byId[b] && g.byId[b].sex !== 'K' && !anneVar.has(id))
      ekle('anne', `${sen ? 'Annenin' : `${iyelikIlgi(soz, ad)} annesinin`} adı ağaçta yok. Kim olduğunu biliyor musun?`);
    if (!dogumYili(n)) ekle('dogum', sen ? 'Kendi doğum yılını ekler misin? Zaman tüneli de seninle düzelir.' : `${iyelikIlgi(soz, ad)} doğum yılını biliyor musun?`);
    if (!p.photo) ekle('foto', sen ? 'Bir profil fotoğrafın yok — ekler misin?' : `${iyelikIlgi(soz, ad)} bir fotoğrafı sende var mı?`);
    if (n.alive === false && u <= TAMAMLA.aniUzaklikMax && !(p.memories || []).length)
      ekle('ani', `${iyelik(soz, ad)} hakkında aklında kalan bir an var mı? Bir cümle bile yeter.`);
  }
  out.sort((a, b) => a.uzaklik - b.uzaklik || SIRA[a.tur] - SIRA[b.tur]);
  return out.slice(0, max);
}

// Ağacın doluluk oranı (0–100): doğum yılı, fotoğraf ve (babası olanlarda) anne bağı
export function agacDolulugu(veri) {
  const N = (veri.nodes || []).filter((n) => !/^yeni kişi$/i.test(adiGoster(n.name)));
  if (!N.length) return 0;
  const anneVar = new Set((veri.motherEdges || []).map((e) => e.to));
  const babali = new Set((veri.edges || []).map((e) => e.to));
  let dolu = 0, toplam = 0;
  for (const n of N) {
    toplam += 2; dolu += (dogumYili(n) ? 1 : 0) + (n.profile && n.profile.photo ? 1 : 0);
    if (babali.has(n.id)) { toplam++; if (anneVar.has(n.id)) dolu++; }
  }
  return Math.round((dolu / toplam) * 100);
}

// ---- CANLI AKIŞ: iki ağaç sürümü arasındaki değişikliğin insanca özeti ----
// "Fatih Kaya'ya fotoğraf eklendi", "Yeni kişi: Ayşe (Mustafa'nın çocuğu)". Kayıt anında sunucu yazar,
// herkesin ekranında akış olarak görünür. Dönüş: [{tur, mesaj, ids}] (en çok `max`; fazlası tek satırda özetlenir)
export function degisiklikOzeti(eski0, yeni0, max = 12) {
  const eski = eski0 || {}, yeni = yeni0 || {};
  const E = Object.fromEntries((eski.nodes || []).map((n) => [n.id, n]));
  const Y = Object.fromEntries((yeni.nodes || []).map((n) => [n.id, n]));
  const ad = (n) => adiGoster(n && n.name) || 'Bir kişi';
  const out = [], ekle = (tur, mesaj, ids) => out.push({ tur, mesaj, ids: ids.filter(Boolean) });
  const anahtar = (l, f) => new Set((l || []).map(f));
  const yeniBag = (alan) => {
    const once = anahtar(eski[alan], (e) => `${e.from}|${e.to}`);
    return (yeni[alan] || []).filter((e) => !once.has(`${e.from}|${e.to}`) && Y[e.from] && Y[e.to]);
  };
  const babaY = new Map((yeni.edges || []).map((e) => [e.to, e.from]));
  const anneY = new Map((yeni.motherEdges || []).map((e) => [e.to, e.from]));
  // kişiler
  for (const n of yeni.nodes || []) {
    if (E[n.id]) continue;
    const p = Y[babaY.get(n.id)] || Y[anneY.get(n.id)];
    ekle('kisi', `Yeni kişi: ${ad(n)}${p ? ` (${ilgiEki(ad(p))} ${n.sex === 'K' ? 'kızı' : n.sex === 'E' ? 'oğlu' : 'çocuğu'})` : ''}`, [n.id]);
  }
  for (const n of eski.nodes || []) if (!Y[n.id]) ekle('silme', `${ad(n)} ağaçtan çıkarıldı`, []);
  for (const n of yeni.nodes || []) {
    const o = E[n.id]; if (!o) continue;
    if (ad(o) !== ad(n)) ekle('ad', `${ad(o)} → ${ad(n)} (ad düzeltildi)`, [n.id]);
    if (o.alive !== false && n.alive === false) ekle('vefat', `${ad(n)} vefat etmiş olarak işaretlendi`, [n.id]);
    const po = o.profile || {}, pn = n.profile || {};
    if (pn.photo && pn.photo !== po.photo) ekle('foto', `${yonelmeEki(ad(n))} profil fotoğrafı eklendi`, [n.id]);
    const gal = (pn.gallery || []).length - (po.gallery || []).length;
    if (gal > 0) ekle('galeri', `${ilgiEki(ad(n))} galerisine ${gal} fotoğraf/video eklendi`, [n.id]);
    const ani = (pn.memories || []).length - (po.memories || []).length;
    if (ani > 0) ekle('ani', `${ad(n)} için ${ani > 1 ? `${ani} yeni anı` : 'yeni bir anı'} yazıldı`, [n.id]);
    const io = po.info || {}, inn = pn.info || {};
    const ADI = { dogum: 'doğum yılı', job: 'meslek', education: 'eğitim', marital: 'medeni durum', work: 'iş durumu' };
    const deg = Object.keys(ADI).filter((k) => (inn[k] || '') !== (io[k] || '') && inn[k]);
    if (deg.length) ekle('bilgi', `${ilgiEki(ad(n))} ${deg.map((k) => ADI[k]).join(', ')} bilgisi güncellendi`, [n.id]);
  }
  // bağlar (yeni kişinin kendi ebeveyn bağı ayrıca yazılmaz)
  for (const m of yeniBag('marriages')) ekle('evlilik', `${Y[m.from] ? ad(Y[m.from]) : ''} ile ${ad(Y[m.to])} evli olarak bağlandı`, [m.from, m.to]);
  for (const [alan, rol] of [['edges', 'babası'], ['motherEdges', 'annesi']])
    for (const e of yeniBag(alan)) if (E[e.to]) ekle('bag', `${ilgiEki(ad(Y[e.to]))} ${Y[e.from].sex === 'K' && rol === 'babası' ? 'annesi' : rol} ${ad(Y[e.from])} olarak bağlandı`, [e.to, e.from]);
  if (out.length > max) { const kalan = out.length - (max - 1); return [...out.slice(0, max - 1), { tur: 'ozet', mesaj: `…ve ${kalan} değişiklik daha`, ids: [] }]; }
  return out;
}

// Güvenli otomatik düzeltme — YALNIZ kesin yanlışlar: bir erkeğin aynı çocuğun hem babası hem
// "annesi" olarak kayıtlı olması (anne bağı ve anne alanı silinir; gerçek anne sonradan bağlanır).
// Başka hiçbir şeye dokunmaz. Dönüş: { veri, sayi, ozet }
export function guvenliDuzelt(veri0) {
  const veri = JSON.parse(JSON.stringify(veri0));
  const by = Object.fromEntries((veri.nodes || []).map((n) => [n.id, n]));
  const baba = new Map((veri.edges || []).map((e) => [e.to, e.from]));
  const yanlis = (e) => by[e.from] && by[e.from].sex === 'E' && baba.get(e.to) === e.from;
  const once = (veri.motherEdges || []).length;
  veri.motherEdges = (veri.motherEdges || []).filter((e) => !yanlis(e));
  let alan = 0;
  for (const n of veri.nodes || []) if (n.mother && by[n.mother] && by[n.mother].sex === 'E' && baba.get(n.id) === n.mother) { n.mother = null; alan++; }
  const bag = once - veri.motherEdges.length;
  return { veri, sayi: bag + alan, ozet: `${bag} yanlış anne bağı ve ${alan} yanlış anne alanı temizlendi` };
}


// ---- CİNSİYETİ YANLIŞ GİRİLMİŞ OLABİLECEKLER ----
// Üç işaret (yalnız ipucu; karar insanda): (1) ad sözlüğüne göre tipik cinsiyet farklı ("Muzaffer" kadın,
// "Aysel" erkek kayıtlı); (2) aynı ad ağaçta çoğunlukla öteki cinsiyette; (3) eşiyle aynı cinsiyette.
// Unisex adlar (Deniz, Yüksel, Ümit…) ve adı girilmemiş kayıtlar işaretlenmez.
export function cinsiyetSuphesi(veri) {
  const N = veri.nodes || [], by = Object.fromEntries(N.map((n) => [n.id, n]));
  const ilk = (n) => adAnahtari(n.name).replace(/\d+/g, '').trim().split(' ')[0] || '';
  const taslak = (n) => /^(evlat|yeni|bilinmiyor)/.test(ilk(n));
  const say = new Map();
  for (const n of N) { if (taslak(n) || !n.sex) continue; const a = ilk(n); if (!say.has(a)) say.set(a, { E: 0, K: 0 }); say.get(a)[n.sex]++; }
  const esler = new Map();
  for (const m of veri.marriages || []) { (esler.get(m.from) || esler.set(m.from, []).get(m.from)).push(m.to); (esler.get(m.to) || esler.set(m.to, []).get(m.to)).push(m.from); }
  const out = [];
  for (const n of N) {
    if (taslak(n) || !n.sex) continue;
    const neden = [];
    const tipik = adCinsiyeti(n.name);
    // Yapı kayıtlı cinsiyeti destekliyorsa (anne olarak bağlı / karşı cinsten eşi var) ad tek başına işaret değil:
    // eski kuşaklarda bazı adlar iki cinste de kullanılırdı ("Muzaffer Hanım").
    const anne = (veri.motherEdges || []).some((e) => e.from === n.id);
    const karsiEs = (esler.get(n.id) || []).some((i) => by[i] && by[i].sex && by[i].sex !== n.sex);
    const yapiDestekler = (n.sex === 'K' && anne) || karsiEs;
    if (tipik && tipik !== n.sex && !yapiDestekler) neden.push(`“${adiGoster(n.name).split(' ')[0]}” genellikle ${tipik === 'K' ? 'kadın' : 'erkek'} adı`);
    const c = say.get(ilk(n));
    const obur = n.sex === 'K' ? 'E' : 'K';
    if (c && c[obur] > c[n.sex] && !tipik && !yapiDestekler) neden.push(`ağaçtaki öteki ${c[obur]} “${adiGoster(n.name).split(' ')[0]}” ${obur === 'K' ? 'kadın' : 'erkek'} kayıtlı`);
    const ayniCins = (esler.get(n.id) || []).map((i) => by[i]).filter((e) => e && e.sex === n.sex);
    if (ayniCins.length) neden.push(`eşi ${ayniCins.map((e) => adiGoster(e.name)).join(', ')} de ${n.sex === 'K' ? 'kadın' : 'erkek'} kayıtlı`);
    if (neden.length) out.push({ id: n.id, ad: adiGoster(n.name), sex: n.sex, oneri: n.sex === 'K' ? 'E' : 'K', neden });
  }
  return out;
}
