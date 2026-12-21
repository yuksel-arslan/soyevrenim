# Kolay ve sıcak kullanım

Arayüzü yaşlı/yeni kullanıcılar için daha okunur ve samimi yapan küçük katman. Tamamı `public/index.html` içinde; sunucu tarafı yok.

## Özellikler

| Özellik | Ne yapar | Nerede |
|---|---|---|
| **İri yazı (AA)** | Tüm arayüz yazısını ve ağaç etiketlerini ×1.25 büyütür | `#yaziBtn`, `yaziUygula()`, `YAZI_K`, CSS `:root[data-iri]` |
| **Kişi kartı sıcak girişi** | Kart başında “Kadir, senin deden.” cümlesi, kısa hayat özeti ve 3 düğme: ⏳ Köküne yolculuk · 📝 Anı · 🔗 Bağımız | `.kisiGiris`, `openInspector()` |
| **İlk adımlar (3 adım)** | Giriş yapan kişiye bir kez: 1) soy hattın, 2) zaman tüneli, 3) tamamla + canlı. İlgili düğmeyi `.parla` ile nabız gibi parlatır | `ilkAdimlar()`, `#ilkAdim`, `startAs()` sonrası 1.4 sn |
| **Tanıtımı yeniden göster** | Hesap menüsünde “🌿 Tanıtımı yeniden göster” | `data-ilkadim` |
| **Mobil yerleşim** | Tünel/görev/tanıtım kartları alt dock'un üstünde, en çok 62vh | `@media (max-width:640px)` |

## Kalıcı tercihler (localStorage)

| Anahtar | Değer |
|---|---|
| `kok_iri_yazi` | `"1"` iri yazı açık |
| `kok_ilk_adim` | tanıtım görüldü |

## Bağımlılıklar

- `AgacLib.yakinlikSozu` → giriş cümlesindeki yakınlık (“deden”, “halan”…); yoksa `akrabalikAnlatisi` özeti.
- `SoyTarihi.soyYolculugu` → “Köküne yolculuk” düğmesi zaman tünelini o kişiyle açar ([zaman-tuneli.md](zaman-tuneli.md)).

## Notlar

- İri yazı düğmesi mobilde gizli (mobil zaten büyük dokunmatik ölçek).
- Ziyaretçi (giriş yapmamış) için yakınlık cümlesi gösterilmez; yalnız hayat özeti.
- Test: Playwright ile masaüstü + iPhone 13 (koyu) ekranında elle doğrulandı; sayfa hatası yok.
