# Canlı ağaç — `api/agac.js?adim=nabiz` · `api/_lib/canli.js`

Ağaçta biri bir şey değiştirince herkesin ekranında birkaç saniye içinde görünür; kimin sitede
olduğu ve ağaçta son olanlar bir bakışta görülür.

## Nasıl çalışır

| Parça | Ne yapar |
|---|---|
| **Nabız** `GET /api/agac?adim=nabiz&cihaz=&kisi=&son=` | Hafif yanıt: `{guncelleme, cevrimici:{kisiler, misafir}, akis:[…]}`. Tam ağaç **dönmez** |
| İstemci `canliNabiz()` | Sekme açıkken `CANLI.nabizMs` (6 sn), 2 dk sessizlikte `nabizYavasMs` (20 sn). Gizli sekmede istek yok |
| Sürüm değişince | `bulutYokla()` tam ağacı çeker (eskiden yalnız 30 sn'lik tam yoklama vardı; şimdi 60 sn yedek) |
| **Çevrimiçi** | Her cihaz rastgele `kok_cihaz` kimliği + "ben" seçimiyle (`kisi`) nabız atar; son `cevrimiciSn` (45 sn) içinde nabız atan öteki cihazlar "burada" sayılır. Ad saklanmaz, yalnız ağaç id'si (biçim denetimli) |
| **Olay akışı** | Her kayıtta (tam kayıt, kayıt/medya yamaları) `degisiklikOzeti(eski, yeni)` farkı insanca anlatır, `akis` tablosuna yazılır |
| Ekranda | Üst çubukta **● N burada** hapı; dokununca panel: şu an burada olanlar + "Ağaçta son olanlar". Başkasından yeni olay gelince ipucu (dokununca kişiye gider) ve değişen kişide birkaç saniye **yeşil dalga** |

## `degisiklikOzeti(eski, yeni, max)` — `api/_lib/agac.js`

Türler: `kisi` (Yeni kişi: Elif (Fatih'in kızı)), `silme`, `ad`, `vefat`, `foto`, `galeri`, `ani`,
`bilgi` (doğum yılı, meslek…), `evlilik`, `bag` (anne/baba bağlandı), `ozet` (…ve N değişiklik daha).
Yeni kişinin kendi ebeveyn bağı ayrıca yazılmaz. Tek kayıtta en çok `CANLI.kayitBasinaOlay`.

## Tablolar

`cevrimici(cihaz pk, kisi_id, son)` · `akis(id, olusma, kim, kim_kisi, tur, mesaj, ids)` —
`sql/canli.sql`, `schema.sql`. `tablolarHazir()` ilk kullanımda `create if not exists` ile kendisi kurar.
Akış/çevrimiçi yazılamasa da ağaç kaydı geçerli kalır (hata yutulur).

## Ayarlar — `api/_lib/ayar.js → CANLI` (istemciye `/api/kullanim?adim=ayar`)

`nabizMs` 6000 · `nabizYavasMs` 20000 · `cevrimiciSn` 45 · `akisMax` 20 · `kayitBasinaOlay` 12

## Test

`test/canli.test.mjs`: özet metinleri, çok değişikliğin özetlenmesi, nabız/çevrimiçi, kayıt → akış → yalnız yeni olaylar.
