# Kendini tamamlayan ağaç — `api/_lib/agac.js` · dock “🌱 Tamamla”

Eksik bilgiler, ağaca bakan kişiye göre **küçük, tek dokunuşluk sorulara** dönüşür:
“Deden Kadir'in doğum yılını biliyor musun?” · “Annen Ayten'in bir fotoğrafı sende var mı?”

## İşlevler

| İşlev | Ne yapar |
|---|---|
| `tamamlamaGorevleri(veri, ben, atla, max)` | Bakandan en çok `TAMAMLA.uzaklikMax` (3) adım uzaktaki kişiler (eşler dahil). Önce uzaklık, sonra tür sırası. Dönüş `[{tur, id, soru, yakinlik, uzaklik}]` |
| `yakinlikSozu(g, ben, x)` | Bakanın gözünden: baban, annen, deden, ninen, büyük deden, amcan, halan, dayın, teyzen, kardeşin, eşin, oğlun, kızın, torunun, yeğenin, kuzenin, kayınbaban, kayınvaliden |
| `agacDolulugu(veri)` | % doluluk: doğum yılı + fotoğraf + (babası olanlarda) anne bağı |

## Görev türleri

| Tür | Ne zaman | Cevap |
|---|---|---|
| `hayatta` | Bakandan ≥3 nesil yukarıda, “yaşıyor” görünen, doğum yılı yok | Evet, hayatta / Rahmetli |
| `anne` | Babası var, annesi bağlı değil | ＋ Annesini ekle (`addParent`) / kartını aç |
| `dogum` | Doğum yılı yok | 4 haneli yıl (yaklaşık da olur) |
| `foto` | Profil fotoğrafı yok | Fotoğraf seç (`pickPhoto`) |
| `ani` | Rahmetli, en çok 2 adım uzak, anısı yok | Bir cümle anı ya da sesle anlat |

- Ek için parantezsiz ad kullanılır: “Nevin Arslan (Kaya)” → “Nevin Arslan'ın”.
- **Bilmiyorum** bu cihazda atlanır (`localStorage.kok_gorev_atla`). “Evet, hayatta” da atlar (veri değişmez).
- Yetki yoksa kart içinde aile şifresi sorulur (`sifreyleGir`). Kayıt normal yoldan (`touch` + `cloudSave`) gider;
  canlı akışa “Fahri'nin doğum yılı bilgisi güncellendi” olarak düşer.
- Dock düğmesindeki rozet: kalan soru sayısı (15 sn'de bir tazelenir).

Test: `test/denetim.test.mjs`.
