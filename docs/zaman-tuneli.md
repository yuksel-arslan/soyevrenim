# Zaman tüneli — `api/_lib/soy-tarihi.js` (istemcide `SoyTarihi`)

Dock'taki **⏳ Tünel**: Molla Memiş'ten bugüne nesil nesil şerit + kişinin kendi **anlatımlı yolculuğu**.

## Neden nesil, neden tahmini

Ağaçta doğum yılı çok az (canlı veride 244 kişiden 5'i). Tek tek tarih yerine **nesil takvimi**:
kökün doğumu `ZAMAN_TUNELI.kokDogum` (1585; ~1615'te yetişkin olarak Derbent'e yerleşme) sabit,
bilinen doğum yıllarından `(yıl − kök) / nesil` oranlarının **ortancası** nesil arası olur
(`enAzAralik` 20 – `enCokAralik` 55 yıl; hiç yoksa 30). Doğum yılı eklendikçe tünel kendini düzeltir.
Ekranda her yıl `~` ve "tahmini" ile gösterilir; kişinin kendi doğum yılı varsa o kullanılır.

## İşlevler

| İşlev | Dönüş |
|---|---|
| `nesilTakvimi(veri)` | `{aralik, kokDogum, bilinen, nesiller:[{nesil, yil, kisiSay, donem:[…]}], harita}` — dönem: neslin doğumundan +10…+60 yaşına denk gelen `DONEMLER` |
| `soyYolculugu(veri, id)` | Kökten kişiye ata zinciri (baba hattı, yoksa anne): `[{id, ad, nesil, yil, tahmini, cumle, donem, anilar, foto}]`. Cümle: "Kadir'in oğlu Fahri, 4 kardeşten biri. Ayten ile evlenir. 3 çocuğu olur." Aynı dönem iki adımda anlatılmaz |
| `DONEMLER` | Genel tarih (Viyana 1683, Küçük Kaynarca 1774, Tanzimat 1839, 93 Harbi, 1916 Rus işgali, Cumhuriyet, 1934 Soyadı Kanunu…) + aile olayları. Her birinde güven etiketi (`genel` · `aile` · `kaynak` · `yorum`) |

## Ekran

- **Şerit:** her nesil bir kart (tahmini yıl, kişi sayısı, dönemin olayları). Kişinin atalarının olduğu
  kartlar vurgulu; ata adına dokununca ağaçta ona gidilir.
- **▶ Yolculuğu başlat:** kamera kökten kişiye atadan ataya gider (6,5 sn/adım), **altın yol** adım adım
  büyür, atada yeşil dalga; altta yıl + anlatım + dönem kartı. ◀ ❚❚ ▶▶ ✕, Esc ile kapanır.
  Son adımda hikâye eklemeye davet. Atada anı varsa "📝 N anı" kartı açar.
- Kimin yolculuğu: "ben" seçimi (`kok_ben`), yoksa merkezdeki/seçili kişi.

Test: `test/tunel.test.mjs`.
