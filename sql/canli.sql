-- Canlı ağaç: çevrimiçi cihazlar + olay akışı (docs/canli.md).
-- İsteğe bağlı: api/_lib/canli.js tabloları ilk kullanımda kendisi kurar.
create table if not exists cevrimici (
  cihaz    text primary key,              -- tarayıcının rastgele kimliği (localStorage)
  kisi_id  text,                          -- "ben" seçimi (ağaç id'si) — ad saklanmaz
  son      timestamptz not null default now()
);
create table if not exists akis (
  id       bigserial primary key,
  olusma   timestamptz not null default now(),
  kim      text,                          -- kaydedenin görünen adı
  kim_kisi text,                          -- kaydedenin ağaç id'si
  tur      text,                          -- kisi, foto, galeri, ani, bilgi, evlilik, bag, ad, vefat, silme, ozet
  mesaj    text not null,
  ids      jsonb not null default '[]'::jsonb
);
create index if not exists akis_olusma on akis (olusma desc);
