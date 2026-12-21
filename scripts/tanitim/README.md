# Tanıtım videosu üreticisi — `scripts/tanitim/`

Siteyi tarayıcıda otomatik gezdirip kaydeden, Türkçe seslendirme ve fon müziği ekleyen araç. Çıktı: **yatay (1920×1080)** ve **dikey (1080×1920)** MP4, ~4 dk. Aile şifresinin rakamları sahne aralarına dağıtılır; böylece video sonuna kadar izlenir.

## Hızlı başlangıç

```bash
SIFRE=12345678 bash scripts/tanitim/calistir.sh google
```

Çıktılar: `/tmp/soyevrenim-tanitim/soyevrenim-tanitim-yatay.mp4` ve `…-dikey.mp4` (ikinci argümanla başka dizin verilebilir).

| Argüman / değişken | Açıklama |
|---|---|
| `SIFRE` (zorunlu) | Aile şifresinin rakamları. **Repoya yazılmaz**, yalnız videoda görünür. |
| 1. argüman | `google` (doğal ses, önerilen) ya da `piper` (ücretsiz, yerel; Türkçesi zayıf) |
| 2. argüman | Çıktı dizini (varsayılan `/tmp/soyevrenim-tanitim`) |
| `GOOGLE_TTS_KEY` | `google` motoru için Cloud Text-to-Speech API anahtarı (yalnız bu API'ye kısıtlı olmalı) |
| `HIZLI=1` | `kayit.js` için: video kaydetmeden hızlı geçiş + her sahnenin ekran görüntüsü (`<cikti>/h/`) |

## Adımlar

1. **Veri** — `soyevrenim.com/api/agac` canlı verisi `veri.json`'a alınır (yalnız okuma).
2. **Seslendirme** — `seslendir.py`: `metin.json`'daki her sahne + şifre rakamları için WAV; `zaman.json`'a süreler yazılır. Son sahnedeki eksik bilgi sayıları (`{kisi}`, `{dogum}`, `{foto}`, `{meslek}`) canlı veriden hesaplanır ve Türkçe okunur ("beşinin", "dördünün").
3. **Kayıt** — `kayit.js` (Playwright): `public/` yerelde sunulur, `/api/agac` canlı verinin kopyasını döner; Meydan, sohbet, Çınar gibi uçlar **örnek verilerle taklit edilir** (gerçek kayıt değildir). Her sahne seslendirme bitene kadar ekranda kalır; şifre rakamları 🔑 kartıyla gösterilir.
4. **Montaj** — `birlestir.py`: ses kliplerini kayıttaki zamanlara yerleştirir, yumuşak fon müziği ekler, 1080p'ye ölçekler.

## Dosyalar

| Dosya | Görev |
|---|---|
| `metin.json` | Sahne başlıkları, alt başlıklar, seslendirme metinleri, en kısa sahne süreleri, şifre rakamlarının hangi sahnelerden sonra geleceği |
| `seslendir.py` | Google TTS (Chirp 3 HD → Neural2 → WaveNet sırasıyla ilk bulunan `tr-TR` sesi) ya da Piper |
| `kayit.js` | Ekran kaydı; sahne akışı ve görsel katmanlar (başlık, logo perdesi, şifre kartı, "veritabanı güncel değil" kartı) |
| `birlestir.py` | ffmpeg montajı |
| `calistir.sh` | Hepsini sırayla çalıştırır |

## Sahne akışı (19 sahne)

Açılış (logo) → kim olduğunu seç → ilk adımlar → gezinme → kişi kartı → sesli hikâye → yol bul → odak → canlı ağaç → zaman tüneli → tamamla → köken → istatistik → Aile Meydanı → aile sohbeti → Çınar → iri yazı / tema → **"Veritabanımız güncel değil" çağrısı** → kapanış (logo).
Şifre rakamları 1, 3, 5, 7, 9, 11, 13 ve 15. sahnelerden sonra gelir (`metin.json → sifre_sahneleri`).

## Gereksinimler

- Node.js 22+ ve Playwright (Chromium), Python 3.11, `ffmpeg`/`ffprobe`
- `google`: `texttospeech.googleapis.com` erişimi + `GOOGLE_TTS_KEY`. Maliyet: metin ~4.000 karakter; aylık ilk 1 milyon karakter ücretsiz.
- `piper`: `pip install piper-tts`; ses modeli ilk çalıştırmada `huggingface.co`'dan iner (~63 MB). Piper "ağaç"ı "aaç" okuduğu için ünlüler arası ğ otomatik "a-ğaç" biçimine çevrilir.

## Bilinen sınırlar

- Kişi kimlikleri (Yüksel `p12222123`, Kadir `p122223`, Ömer `p12222`) `kayit.js` içinde sabittir; ağaç yapısı değişirse güncelleyin.
- Kayıt gerçek zamanlıdır: iki yön birlikte ~5 dk sürer.
- Videoyu izleyen herkes aile şifresini öğrenir; yalnız aile içinde paylaşın, şifre değişirse videoyu yeniden üretin.
