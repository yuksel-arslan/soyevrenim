// Canlı ağaç: değişiklik özeti (saf) + nabız/akış uçları (gerçek PostgreSQL).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { degisiklikOzeti } from '../api/_lib/agac.js';
import { DB_URL, dbKur, cagir } from './yardimci.mjs';

const veri = JSON.parse(readFileSync(new URL('../yedek-cinsiyet-oncesi.json', import.meta.url), 'utf8'));

test('degisiklikOzeti: yeni kişi, fotoğraf, bilgi ve evlilik insanca anlatılır', () => {
  const y = structuredClone(veri);
  const baba = y.nodes.find((n) => n.id === 'p12221');                 // Fahri
  baba.profile = { ...(baba.profile || {}), photo: 'https://x/f.jpg', info: { dogum: '1950' } };
  y.nodes.push({ id: 'yeni1', name: 'Elif', sex: 'K', alive: true, spouse: [] });
  y.edges.push({ from: 'p12221', to: 'yeni1' });
  y.marriages.push({ from: 'p12221', to: 'p122221', type: 'marriage' });
  const l = degisiklikOzeti(veri, y);
  const m = l.map((x) => x.mesaj);
  assert.ok(m.includes("Yeni kişi: Elif (Fahri'nin kızı)"), m.join(' | '));
  assert.ok(m.includes("Fahri'ye profil fotoğrafı eklendi"));
  assert.ok(m.some((x) => /doğum yılı bilgisi güncellendi/.test(x)));
  assert.ok(l.some((x) => x.tur === 'evlilik'));
  assert.ok(!l.some((x) => x.tur === 'bag' && x.ids[0] === 'yeni1'), 'yeni kişinin bağı ayrıca yazılmaz');
});

test('degisiklikOzeti: değişiklik yoksa boş, çok değişiklik özetlenir', () => {
  assert.deepEqual(degisiklikOzeti(veri, veri), []);
  const y = structuredClone(veri);
  for (let i = 0; i < 30; i++) y.nodes.push({ id: `t${i}`, name: `Kişi${i}`, sex: 'E', alive: true, spouse: [] });
  const l = degisiklikOzeti(veri, y, 12);
  assert.equal(l.length, 12);
  assert.match(l.at(-1).mesaj, /19 değişiklik daha/);
});

const atla = !DB_URL && 'TEST_DATABASE_URL yok';
let D, agac, jeton;
test.before(async () => {
  if (atla) return;
  D = await dbKur();
  ({ default: agac } = await import('../api/agac.js'));
  const { jetonUret } = await import('../api/giris.js');
  jeton = jetonUret('aile', 'p12222123');
});
test.after(async () => { if (D) await D.kapat(); });

test('nabız: sürüm döner, öteki cihaz çevrimiçi görünür, kendisi görünmez', { skip: atla }, async () => {
  let r = await cagir(agac, { method: 'GET', query: { adim: 'nabiz', cihaz: 'cihaz-a', kisi: 'p12222123' } });
  assert.equal(r.govde.ok, true);
  assert.ok(r.govde.guncelleme);
  assert.deepEqual(r.govde.cevrimici.kisiler, []);
  r = await cagir(agac, { method: 'GET', query: { adim: 'nabiz', cihaz: 'cihaz-b' } });
  assert.deepEqual(r.govde.cevrimici.kisiler, ['p12222123']);
  assert.equal(r.basliklar['cache-control'], 'no-store');
  // geçersiz kişi kimliği saklanmaz
  await cagir(agac, { method: 'GET', query: { adim: 'nabiz', cihaz: 'cihaz-c', kisi: '<script>' } });
  r = await cagir(agac, { method: 'GET', query: { adim: 'nabiz', cihaz: 'cihaz-d' } });
  assert.ok(!r.govde.cevrimici.kisiler.includes('<script>'));
  assert.ok(r.govde.cevrimici.misafir >= 1);
});

test('kayıt akışa yazılır; nabız yalnız yeni olayları verir', { skip: atla }, async () => {
  let r = await cagir(agac, { method: 'GET', query: { adim: 'nabiz', cihaz: 'x' } });
  const son = r.govde.akis.length ? r.govde.akis.at(-1).id : 0;
  const [row] = await D.sql`select veri, guncelleme from agac where id = 1`;
  const y = structuredClone(row.veri);
  y.nodes.push({ id: 'canli1', name: 'Deniz', sex: 'E', alive: true, spouse: [] });
  y.edges.push({ from: 'p12221', to: 'canli1' });
  r = await cagir(agac, { body: { veri: y, jeton, guncelleyen: 'Yüksel', onceki: new Date(row.guncelleme).toISOString() } });
  assert.equal(r.govde.ok, true, JSON.stringify(r.govde));
  r = await cagir(agac, { method: 'GET', query: { adim: 'nabiz', cihaz: 'x', son: String(son) } });
  const yeni = r.govde.akis.map((a) => a.mesaj);
  assert.deepEqual(yeni, ["Yeni kişi: Deniz (Fahri'nin oğlu)"]);
  assert.equal(r.govde.akis[0].kim, 'Yüksel');
  r = await cagir(agac, { method: 'GET', query: { adim: 'nabiz', cihaz: 'x', son: String(r.govde.akis[0].id) } });
  assert.deepEqual(r.govde.akis, []);
});
