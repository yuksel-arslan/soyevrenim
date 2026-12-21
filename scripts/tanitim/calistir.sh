#!/usr/bin/env bash
# Tanıtım videosunu baştan üretir (yatay + dikey). Ayrıntı: README.md
# Kullanım: SIFRE=12345678 bash scripts/tanitim/calistir.sh [google|piper] [cikti-dizini]
set -euo pipefail
BURASI="$(cd "$(dirname "$0")" && pwd)"
MOTOR="${1:-google}"
CIKTI="$(realpath -m "${2:-/tmp/soyevrenim-tanitim}")"
: "${SIFRE:?SIFRE ortam değişkenine aile şifresinin rakamlarını verin}"
mkdir -p "$CIKTI"

echo "1/4 Canlı veri alınıyor (soyevrenim.com/api/agac)…"
curl -sSf -m 60 https://soyevrenim.com/api/agac | python3 -c 'import json,sys; j=json.load(sys.stdin); json.dump(j.get("veri",j), open(sys.argv[1],"w"), ensure_ascii=False)' "$CIKTI/veri.json"

echo "2/4 Seslendirme ($MOTOR)…"
[ "$MOTOR" = piper ] && { python3 -c 'import piper' 2>/dev/null || pip install -q piper-tts; }
python3 "$BURASI/seslendir.py" --motor "$MOTOR" --veri "$CIKTI/veri.json" --cikti "$CIKTI"

echo "3/4 Ekran kaydı (yatay + dikey, birlikte ~5 dk)…"
rm -rf "$CIKTI"/kayit-*
node "$BURASI/kayit.js" "$CIKTI" yatay & Y=$!
node "$BURASI/kayit.js" "$CIKTI" dikey & D=$!
wait $Y; wait $D

echo "4/4 Montaj…"
python3 "$BURASI/birlestir.py" "$CIKTI" yatay
python3 "$BURASI/birlestir.py" "$CIKTI" dikey
