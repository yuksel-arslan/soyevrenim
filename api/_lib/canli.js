// CANLI AĞAÇ — nabız (sürüm + çevrimiçi + olay akışı). docs/canli.md
// Tablolar ilk kullanımda kurulur (create if not exists); elle SQL çalıştırmak gerekmez.
import { degisiklikOzeti } from './agac.js';
import { CANLI } from './ayar.js';

let _hazir = null;
export function tablolarHazir(sql) {
  if (!_hazir) _hazir = (async () => {
    await sql`create table if not exists cevrimici (
      cihaz text primary key, kisi_id text, son timestamptz not null default now())`;
    await sql`create table if not exists akis (
      id bigserial primary key, olusma timestamptz not null default now(),
      kim text, kim_kisi text, tur text, mesaj text not null, ids jsonb not null default '[]'::jsonb)`;
    await sql`create index if not exists akis_olusma on akis (olusma desc)`;
  })().catch((e) => { _hazir = null; throw e; });
  return _hazir;
}

// Kayıt sonrası: eski→yeni farkını akışa yaz. Hata kaydı bozmaz (çağıran yakalar).
export async function akisYaz(sql, eski, yeni, kim = {}) {
  const olaylar = degisiklikOzeti(eski, yeni, CANLI.kayitBasinaOlay);
  if (!olaylar.length) return 0;
  await tablolarHazir(sql);
  for (const o of olaylar)
    await sql`insert into akis (kim, kim_kisi, tur, mesaj, ids)
      values (${String(kim.ad || '').slice(0, 80) || null}, ${kim.kisi || null}, ${o.tur}, ${o.mesaj.slice(0, 300)}, ${JSON.stringify(o.ids)}::jsonb)`;
  return olaylar.length;
}

// Nabız: cihazın varlığını işaretle, sürümü + çevrimiçi kişileri + `son`dan yeni olayları döndür.
// Kişi kimliği istemcinin "ben" seçimi; yalnız ağaçtaki id kabul edilir, ad sunucuda saklanmaz.
export async function nabiz(sql, { cihaz, kisi, son }, kisiVarMi = () => true) {
  await tablolarHazir(sql);
  const c = String(cihaz || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  const k = kisi && kisiVarMi(String(kisi)) ? String(kisi).slice(0, 40) : null;
  if (c) await sql`insert into cevrimici (cihaz, kisi_id, son) values (${c}, ${k}, now())
    on conflict (cihaz) do update set kisi_id = excluded.kisi_id, son = now()`;
  const [ag] = await sql`select guncelleme, guncelleyen from agac where id = 1`;
  const cev = await sql`select distinct kisi_id from cevrimici
    where son > now() - make_interval(secs => ${CANLI.cevrimiciSn}) and cihaz <> ${c}`;
  const sonId = Number(son) || 0;
  const akis = sonId
    ? await sql`select id, olusma, kim, kim_kisi, tur, mesaj, ids from akis where id > ${sonId} order by id desc limit ${CANLI.akisMax}`
    : await sql`select id, olusma, kim, kim_kisi, tur, mesaj, ids from akis order by id desc limit ${CANLI.akisMax}`;
  return {
    guncelleme: ag ? ag.guncelleme : null, guncelleyen: ag ? ag.guncelleyen : null,
    cevrimici: { kisiler: cev.map((r) => r.kisi_id).filter(Boolean), misafir: cev.filter((r) => !r.kisi_id).length },
    akis: akis.reverse(),
  };
}
