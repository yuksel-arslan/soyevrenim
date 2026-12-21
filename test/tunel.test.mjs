// Zaman tüneli: nesil takvimi ve soy yolculuğu (saf, yedek veriyle)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nesilTakvimi, soyYolculugu, DONEMLER, ZAMAN_TUNELI } from '../api/_lib/soy-tarihi.js';

const veri = JSON.parse(readFileSync(new URL('../yedek-cinsiyet-oncesi.json', import.meta.url), 'utf8'));

test('nesilTakvimi: doğum yılı yoksa varsayılan aralık, yıllar nesille artar', () => {
  const t = nesilTakvimi(veri);
  assert.equal(t.aralik, ZAMAN_TUNELI.varsayilanAralik);
  assert.equal(t.nesiller[0].yil, ZAMAN_TUNELI.kokDogum);
  for (let i = 1; i < t.nesiller.length; i++) assert.ok(t.nesiller[i].yil > t.nesiller[i - 1].yil);
  assert.equal(t.nesiller.reduce((a, n) => a + n.kisiSay, 0), t.harita.size);
});

test('nesilTakvimi: bilinen doğum yılları aralığı ayarlar, sınırlar içinde kalır', () => {
  const v = structuredClone(veri);
  const y = v.nodes.find((n) => n.id === 'p12222123');
  y.profile = { info: { dogum: '1955' } };
  const t = nesilTakvimi(v);
  assert.equal(t.bilinen, 1);
  assert.ok(t.aralik >= ZAMAN_TUNELI.enAzAralik && t.aralik <= ZAMAN_TUNELI.enCokAralik);
});

test('soyYolculugu: kökten kişiye, her adımda cümle; aynı dönem iki kez anlatılmaz', () => {
  const y = soyYolculugu(veri, 'p12222123');
  assert.ok(y.length >= 5);
  assert.equal(y.at(-1).id, 'p12222123');
  assert.match(y[0].cumle, /^Her şey .+ ile başlar\./);
  assert.match(y[1].cumle, /'(n?[ıiuü]n) oğlu|kızı/);
  const d = y.map((a) => a.donem && a.donem.baslik).filter(Boolean);
  assert.equal(new Set(d).size, d.length);
  assert.ok(y.every((a) => a.tahmini));
  assert.equal(soyYolculugu(veri, 'yok'), null);
});

test('DONEMLER: yıla göre sıralı, her birinin güven etiketi var', () => {
  for (let i = 1; i < DONEMLER.length; i++) assert.ok(DONEMLER[i].yil >= DONEMLER[i - 1].yil);
  assert.ok(DONEMLER.every((o) => ['genel', 'aile', 'kaynak', 'yorum'].includes(o.guven)));
});
