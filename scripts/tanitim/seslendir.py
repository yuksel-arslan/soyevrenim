#!/usr/bin/env python3
"""Tanıtım videosunun seslendirmesi: her sahne + şifre rakamları için WAV üretir.

Kullanım:
  SIFRE=12345678 python3 seslendir.py --motor google --veri cikti/veri.json --cikti cikti
  (google: GOOGLE_TTS_KEY ortam değişkeni gerekir · piper: ücretsiz, yerel model)
Çıktı: cikti/ses/s{i}.wav, cikti/ses/r{k}.wav, cikti/zaman.json
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

BURASI = Path(__file__).resolve().parent
GOOGLE_URL = "https://texttospeech.googleapis.com/v1"
# Tercih sırası: Chirp 3 HD (en doğal) → Neural2 → WaveNet → Standard
GOOGLE_TERCIH = ["Chirp3-HD-Aoede", "Chirp3-HD-Kore", "Chirp3-HD-Leda", "Chirp3-HD", "Neural2", "Wavenet", "Standard"]
PIPER_MODEL = "tr_TR-dfki-medium"
PIPER_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/main/tr/tr_TR/dfki/medium/"

BIRLER = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"]
ONLAR = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"]
SIRA = ["birinci", "ikinci", "üçüncü", "dördüncü", "beşinci", "altıncı", "yedinci", "sekizinci",
        "dokuzuncu", "onuncu", "on birinci", "on ikinci"]


def sayi_yazi(n: int) -> str:
    """0–9999 arası sayıyı Türkçe yazıya çevirir (seslendirme için)."""
    if n == 0:
        return "sıfır"
    parca = []
    b, n = divmod(n, 1000)
    if b:
        parca.append("bin" if b == 1 else f"{BIRLER[b]} bin")
    y, n = divmod(n, 100)
    if y:
        parca.append("yüz" if y == 1 else f"{BIRLER[y]} yüz")
    o, n = divmod(n, 10)
    parca += [ONLAR[o], BIRLER[n]]
    return " ".join(p for p in parca if p)


def iyelik(n: int) -> str:
    """'beşinin', 'dördünün', 'altısının': sayıya iyelik + tamlayan eki (ünlü uyumuyla)."""
    s = sayi_yazi(n)
    v = {"a": "ı", "ı": "ı", "e": "i", "i": "i", "o": "u", "u": "u", "ö": "ü", "ü": "ü"}[
        [c for c in s if c in "aeıioöuü"][-1]]
    if s[-1] in "aeıioöuü":
        return f"{s}s{v}n{v}n"
    if s.endswith("dört"):
        s = s[:-1] + "d"
    return f"{s}{v}n{v}n"


def veri_sayilari(veri: dict) -> dict:
    N = veri.get("nodes", [])
    pr = lambda n: n.get("profile") or {}
    inf = lambda n: pr(n).get("info") or {}
    return {"kisi": len(N),
            "dogum": sum(1 for n in N if inf(n).get("dogum")),
            "foto": sum(1 for n in N if pr(n).get("photo")),
            "meslek": sum(1 for n in N if inf(n).get("job"))}


def piper_duzelt(t: str) -> str:
    # Piper "ağaç"ı "aaç" okur: ünlüler arası ğ'yi tireyle ayırınca ğ duyulur
    return re.sub(r"([aeıioöuüâ])ğ([aeıioöuüâ])", r"\1-ğ\2", t)


def sure(wav: Path) -> float:
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", str(wav)]))


class Google:
    def __init__(self, ses: str | None):
        self.anahtar = os.environ.get("GOOGLE_TTS_KEY", "")
        if not self.anahtar:
            sys.exit("GOOGLE_TTS_KEY ortam değişkeni yok (ortam ayarlarında tanımlayıp yeni oturum açın).")
        self.ses = ses or self._ses_sec()
        print("Google sesi:", self.ses)

    def _istek(self, yol: str, govde: dict | None = None) -> dict:
        req = urllib.request.Request(f"{GOOGLE_URL}/{yol}", data=json.dumps(govde).encode() if govde else None,
                                     headers={"Content-Type": "application/json", "X-Goog-Api-Key": self.anahtar})
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)

    def _ses_sec(self) -> str:
        adlar = [v["name"] for v in self._istek("voices?languageCode=tr-TR").get("voices", [])]
        for t in GOOGLE_TERCIH:
            for a in adlar:
                if t in a:
                    return a
        return adlar[0]

    def soyle(self, metin: str, cikti: Path, hiz: float) -> None:
        govde = {"input": {"text": metin}, "voice": {"languageCode": "tr-TR", "name": self.ses},
                 "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": 24000, "speakingRate": hiz}}
        try:
            j = self._istek("text:synthesize", govde)
        except urllib.error.HTTPError as e:  # bazı sesler speakingRate desteklemez
            if e.code != 400:
                raise
            govde["audioConfig"].pop("speakingRate")
            j = self._istek("text:synthesize", govde)
        cikti.write_bytes(base64.b64decode(j["audioContent"]))


class Piper:
    def __init__(self, model_dizini: Path):
        model_dizini.mkdir(parents=True, exist_ok=True)
        self.model = model_dizini / f"{PIPER_MODEL}.onnx"
        for ad in (f"{PIPER_MODEL}.onnx.json", f"{PIPER_MODEL}.onnx"):
            if not (model_dizini / ad).exists():
                print("indiriliyor:", ad)
                urllib.request.urlretrieve(PIPER_URL + ad, model_dizini / ad)

    def soyle(self, metin: str, cikti: Path, hiz: float) -> None:
        subprocess.run([sys.executable, "-m", "piper", "-m", str(self.model), "--length-scale", f"{1 / hiz:.3f}",
                        "--sentence-silence", "0.4", "-f", str(cikti)],
                       input=piper_duzelt(metin).encode(), stderr=subprocess.DEVNULL, check=True)


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--motor", choices=["google", "piper"], default="google")
    a.add_argument("--ses", help="Google ses adı (ör. tr-TR-Chirp3-HD-Aoede); boşsa otomatik")
    a.add_argument("--hiz", type=float, default=1.0, help="konuşma hızı (1.0 normal)")
    a.add_argument("--veri", required=True)
    a.add_argument("--cikti", required=True)
    g = a.parse_args()

    sifre = os.environ.get("SIFRE", "")
    if not sifre.isdigit():
        sys.exit("SIFRE ortam değişkenine aile şifresinin rakamlarını verin (ör. SIFRE=12345678).")
    m = json.loads((BURASI / "metin.json").read_text(encoding="utf-8"))
    sayilar = veri_sayilari(json.loads(Path(g.veri).read_text(encoding="utf-8")))
    yer = {"kisi": sayi_yazi(sayilar["kisi"])} | {k: iyelik(v) for k, v in sayilar.items() if k != "kisi"}

    out = Path(g.cikti)
    (out / "ses").mkdir(parents=True, exist_ok=True)
    motor = Google(g.ses) if g.motor == "google" else Piper(out / "piper")

    sahneler = m["sahneler"]
    sureler = []
    for i, s in enumerate(sahneler):
        metin = s["metin"].format(**yer)
        w = out / "ses" / f"s{i}.wav"
        motor.soyle(metin, w, g.hiz)
        sureler.append(sure(w))
        print(f"sahne {i:2d}: {sureler[-1]:5.1f} sn  {metin[:70]}")

    rakam = []
    for k, c in enumerate(sifre):
        ad = sayi_yazi(int(c))
        if k == 0:
            t = f"Şifrenin birinci rakamı: {ad}. Not edin."
        elif k < len(sifre) - 1:
            t = f"{SIRA[k].capitalize()} rakam: {ad}."
        else:
            t = f"{SIRA[k].capitalize()} ve son rakam: {ad}. Bu {sayi_yazi(len(sifre))} rakamla giriş yapabilirsiniz."
        w = out / "ses" / f"r{k}.wav"
        motor.soyle(t, w, g.hiz)
        rakam.append(sure(w))

    yerler = m["sifre_sahneleri"][: len(sifre)]
    en_az = [s["en_az_sn"] for s in sahneler]
    zaman = {
        "sure": [max(d + 0.6, t) for d, t in zip(sureler, en_az)],
        "rakam": {"sahne": yerler, "r": rakam, "orj": [max(d, t - 1.2) for d, t in zip(sureler, en_az)]},
        "sayilar": sayilar,
        "sahneler": [{"baslik": s["baslik"], "alt": s["alt"]} for s in sahneler],
    }
    (out / "zaman.json").write_text(json.dumps(zaman, ensure_ascii=False, indent=1), encoding="utf-8")
    toplam = sum(zaman["sure"]) + sum(x + 1.9 for x in rakam)
    print(f"tahmini video süresi: {toplam / 60:.1f} dk")


if __name__ == "__main__":
    main()
