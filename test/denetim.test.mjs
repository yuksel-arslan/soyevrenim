// Öz-denetim: kim ekledi/değiştirdi damgası, kaydın getirdiği çelişkiler, ilgililere hatırlatma.
import test from 'node:test';
import assert from 'node:assert/strict';
import { damgala, celiskiBul } from '../api/_lib/denetim.js';
import { DB_URL, dbKur, cagir } from './yardimci.mjs';

const ALI = { kisi: 'pAli', ad: 'Ali' }, VELI = { kisi: 'pVeli', ad: 'Veli' };
const temel = () => ({ nodes: [{ id: 'y', name: 'Yüksel', sex: 'E' }, { id: 'c', name: 'Celal Kaya', sex: 'E' }],
  edges: [], marriages: [], motherEdges: [] });

test('damgala: yeni kişiye ekleyen, değişene duzenleyen; istemci damgayı göndermese de korunur', () => {
  const v1 = damgala(temel(), { ...temel(), nodes: [...temel().nodes, { id: 'n', name: 'Nevin Kaya', sex: 'K' }] }, ALI);
  assert.equal(v1.nodes.find((n) => n.id === 'n').ekleyen.kisi, 'pAli');
  const v2in = JSON.parse(JSON.stringify(v1)); v2in.nodes.forEach((n) => { delete n.ekleyen; });   // eski istemci damgayı atmış
  v2in.nodes.find((n) => n.id === 'n').profile = { info: { dogum: '1965' } };
  const v2 = damgala(v1, v2in, VELI);
  const n = v2.nodes.find((x) => x.id === 'n');
  assert.equal(n.ekleyen.kisi, 'pAli'); assert.equal(n.duzenleyen.kisi, 'pVeli');
  assert.ok(!v2.nodes.find((x) => x.id === 'y').duzenleyen, 'değişmeyene damga yok');
});

test('celiskiBul: başkasının eklediği kişiyi yeniden ekleme → çift kayıt uyarısı, ilk ekleyen ilgili', () => {
  const v1 = damgala(temel(), { ...temel(), nodes: [...temel().nodes, { id: 'n1', name: 'Nevin Kaya', sex: 'K' }],
    edges: [{ from: 'c', to: 'n1' }] }, ALI);
  const v2in = JSON.parse(JSON.stringify(v1)); v2in.nodes.push({ id: 'n2', name: 'Nevin Arslan (Kaya)', sex: 'K' });
  const v2 = damgala(v1, v2in, VELI);
  const l = celiskiBul(v1, v2, VELI);
  const c = l.find((x) => x.tur === 'cift-kayit');
  assert.ok(c, JSON.stringify(l));
  assert.deepEqual(c.ilgililer, ['pAli'], 'ilk ekleyen hatırlatılır, kaydeden değil');
});

test('celiskiBul: başkasının girdiği doğum yılı değişti → iki taraf da uyarılır; kendi bilgisini değiştirmek uyarı değil', () => {
  const v1 = damgala(temel(), { ...temel(), nodes: [{ id: 'y', name: 'Yüksel', sex: 'E', profile: { info: { dogum: '1965', job: 'Mühendis' } } }, temel().nodes[1]] }, ALI);
  const v2in = JSON.parse(JSON.stringify(v1)); v2in.nodes[0].profile.info.dogum = '1967';
  const v2 = damgala(v1, v2in, VELI);
  const l = celiskiBul(v1, v2, VELI);
  assert.equal(l.length, 1); assert.equal(l[0].tur, 'bilgi-degisti');
  assert.match(l[0].mesaj, /Ali tarafından girilen.*doğum “1965” → “1967”/);
  assert.deepEqual(l[0].ilgililer, ['pAli']);
  const v3in = JSON.parse(JSON.stringify(v2)); v3in.nodes[0].profile.info.dogum = '1968';
  assert.deepEqual(celiskiBul(v2, damgala(v2, v3in, VELI), VELI), [], 'Veli kendi girdiğini değiştiriyor');
});

// ---- uçtan uca: kaydeden uyarı alır, öteki kişiye hatırlatma yazılır ----
const atla = !DB_URL && 'TEST_DATABASE_URL yok';
let D, agac, jetonUret;
test.before(async () => { if (atla) return; D = await dbKur(); ({ default: agac } = await import('../api/agac.js')); ({ jetonUret } = await import('../api/giris.js')); });
test.after(async () => { if (D) await D.kapat(); });

test('uçtan uca: Ali Nevin\'i ekler, Veli aynı kişiyi yeniden ekler → Veli\'ye uyarı, Ali\'ye hatırlatma', { skip: atla }, async () => {
  const ali = jetonUret('aile', 'p1222'), veli = jetonUret('aile', 'p12221');
  const oku = async () => (await cagir(agac, { method: 'GET' })).govde;
  const kaydet = (j, v, onceki, ad) => cagir(agac, { body: { veri: v, jeton: j, onceki: new Date(onceki).toISOString(), guncelleyen: ad } });
  let g = await oku();
  const baba = g.veri.nodes.find((n) => n.name === 'Kadir') || g.veri.nodes[1];
  const v1 = JSON.parse(JSON.stringify(g.veri));
  v1.nodes.push({ id: 'tNevin1', name: 'Nevin Kaya', sex: 'K' }); v1.marriages.push({ from: baba.id, to: 'tNevin1' });
  let r = await kaydet(ali, v1, g.guncelleme, 'Ali');
  assert.equal(r.statusCode, 200, JSON.stringify(r.govde));
  g = await oku();
  assert.equal(g.veri.nodes.find((n) => n.id === 'tNevin1').ekleyen.kisi, 'p1222');
  const v2 = JSON.parse(JSON.stringify(g.veri));
  v2.nodes.push({ id: 'tNevin2', name: 'Nevin Arslan (Kaya)', sex: 'K' });
  r = await kaydet(veli, v2, g.guncelleme, 'Veli');
  assert.equal(r.statusCode, 200);
  assert.ok(r.govde.uyarilar.some((u) => /Nevin/.test(u.mesaj)), 'kaydedene uyarı: ' + JSON.stringify(r.govde.uyarilar));
  const liste = await cagir(agac, { query: { adim: 'uyarilar' }, body: { jeton: ali } });
  assert.ok(liste.govde.uyarilar.some((u) => /Nevin/.test(u.mesaj) && u.kaynak_ad === 'Veli'), 'Ali hatırlatıldı');
  assert.equal((await cagir(agac, { query: { adim: 'uyarilar' }, body: { jeton: veli } })).govde.uyarilar.length, 0, 'kaydedene tabloya yazılmaz');
  await cagir(agac, { query: { adim: 'uyari-okundu' }, body: { jeton: ali } });
  assert.equal((await cagir(agac, { query: { adim: 'uyarilar' }, body: { jeton: ali } })).govde.uyarilar.length, 0);
  await D.sql`update agac set veri=${JSON.stringify(D.agac)}::jsonb where id=1`;
});

// ---- İlişkilerden türetilen bilgiler: medeni durum, kardeşler, eksik ilişkiler ----
import { medeniOtomatik, kardesler, iliskileriTamamla } from '../api/_lib/agac.js';
{
  const K = (id, sex, extra = {}) => ({ id, name: id, sex, alive: true, spouse: [], ...extra });
  const v = {
    nodes: [K('Baba', 'E'), K('Anne', 'K'), K('Ali', 'E'), K('Veli', 'E'), K('Ayse', 'K'), K('Dul', 'K'), K('Merhum', 'E', { alive: false }),
      K('Bekar', 'E', { profile: { info: { marital: 'Bekâr' } } }), K('Esi', 'K')],
    edges: [{ from: 'Baba', to: 'Ali' }, { from: 'Baba', to: 'Veli' }, { from: 'Anne', to: 'Ayse' }],
    motherEdges: [{ from: 'Anne', to: 'Ali' }],
    marriages: [{ from: 'Baba', to: 'Anne' }, { from: 'Dul', to: 'Merhum' }, { from: 'Bekar', to: 'Esi' }],
  };
  test('medeniOtomatik: eşi olan Evli, eşi vefat etmiş yaşayan Dul, eşsiz boş', () => {
    assert.equal(medeniOtomatik(v, 'Baba'), 'Evli');
    assert.equal(medeniOtomatik(v, 'Dul'), 'Dul');
    assert.equal(medeniOtomatik(v, 'Ali'), '');
  });
  test('kardesler: annenin altında çizilen ve annesi boş kardeş de bulunur', () => {
    const l = kardesler(v, 'Ali').map((k) => k.id).sort();
    assert.deepEqual(l, ['Ayse', 'Veli']);
  });
  test('iliskileriTamamla: eksik anneyi bağlar, Bekâr→Evli yapar, hiçbir şey silmez', () => {
    const r = iliskileriTamamla(v);
    assert.ok(r.veri.motherEdges.some((e) => e.from === 'Anne' && e.to === 'Veli'));
    assert.equal(r.veri.nodes.find((n) => n.id === 'Bekar').profile.info.marital, 'Evli');
    assert.equal(r.veri.edges.length, v.edges.length);
    assert.equal(r.veri.marriages.length, v.marriages.length);
  });
}

// ---- Kendini tamamlayan ağaç ----
import { tamamlamaGorevleri, yakinlikSozu, agacDolulugu, grafKur } from '../api/_lib/agac.js';
import { readFileSync as _oku } from 'node:fs';
{
  const yedek = JSON.parse(_oku(new URL('../yedek-cinsiyet-oncesi.json', import.meta.url), 'utf8'));
  test('tamamlamaGorevleri: en yakından başlar, bakanın gözünden sorar, atlananı vermez', () => {
    const l = tamamlamaGorevleri(yedek, 'p12222123');
    assert.ok(l.length > 0);
    for (let i = 1; i < l.length; i++) assert.ok(l[i].uzaklik >= l[i - 1].uzaklik);
    assert.ok(l.some((g) => /^Baban /.test(g.soru)), l.slice(0, 3).map((g) => g.soru).join(' | '));
    const ilk = l[0];
    const l2 = tamamlamaGorevleri(yedek, 'p12222123', new Set([`${ilk.tur}:${ilk.id}`]));
    assert.ok(!l2.some((g) => g.tur === ilk.tur && g.id === ilk.id));
    assert.deepEqual(tamamlamaGorevleri(yedek, 'yok'), []);
  });
  test('yakinlikSozu: baban, deden, kardeşin', () => {
    const g = grafKur(yedek);
    const baba = [...g.PARENTS.get('p12222123')][0];
    assert.equal(yakinlikSozu(g, 'p12222123', baba), 'baban');
    const dede = [...(g.PARENTS.get(baba) || [])].find((x) => g.byId[x].sex !== 'K');
    if (dede) assert.equal(yakinlikSozu(g, 'p12222123', dede), 'deden');
    const kardes = [...g.CHILDREN.get(baba)].find((c) => c !== 'p12222123');
    if (kardes) assert.equal(yakinlikSozu(g, 'p12222123', kardes), 'kardeşin');
  });
  test('agacDolulugu: 0–100, bilgi eklenince artar', () => {
    const once = agacDolulugu(yedek);
    const v = structuredClone(yedek);
    v.nodes.slice(0, 60).forEach((n) => { n.profile = { info: { dogum: '1900' }, photo: 'x' }; });
    assert.ok(agacDolulugu(v) > once);
    assert.ok(once >= 0 && once <= 100);
  });
}
