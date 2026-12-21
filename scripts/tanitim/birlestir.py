#!/usr/bin/env python3
"""Kayıt + seslendirme + fon müziği → MP4. Kullanım: python3 birlestir.py <cikti-dizini> <yatay|dikey>"""
from __future__ import annotations

import glob
import json
import subprocess
import sys
from pathlib import Path


def sure(f: str) -> float:
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", f]))


def main() -> None:
    out, yon = Path(sys.argv[1]), sys.argv[2]
    z = json.loads((out / f"zamanlama-{yon}.json").read_text())
    video = glob.glob(str(out / f"kayit-{yon}" / "*.webm"))[0]
    D = sure(video)
    girdi, filtre, n = ["-i", video], [], 0

    def ekle(wav: Path, t: float) -> None:
        nonlocal n
        girdi.extend(["-i", str(wav)]); n += 1
        ms = int(t * 1000)
        filtre.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms},volume=1.7[a{n}]")

    for i, t in enumerate(z["ofs"][:-1]):
        ekle(out / "ses" / f"s{i}.wav", t + 0.6)
    for k, t in enumerate(z["rofs"]):
        ekle(out / "ses" / f"r{k}.wav", t + 0.5)
    # Yumuşak fon: La minör akoru, yavaş dalgalanma, giriş/çıkışta sönme
    filtre.append(
        "aevalsrc='0.05*sin(2*PI*220*t)*(0.6+0.4*sin(2*PI*0.1*t))+0.04*sin(2*PI*261.63*t)*(0.6+0.4*sin(2*PI*0.13*t))"
        "+0.035*sin(2*PI*329.63*t)*(0.6+0.4*sin(2*PI*0.07*t))+0.03*sin(2*PI*110*t)'"
        f":s=48000:d={D:.2f},aformat=channel_layouts=stereo,lowpass=f=1200,afade=t=in:d=2,"
        f"afade=t=out:st={D - 4:.2f}:d=4,volume=0.4[m]")
    filtre.append("".join(f"[a{i}]" for i in range(1, n + 1)) +
                  f"[m]amix=inputs={n + 1}:normalize=0:duration=longest,alimiter=limit=0.95[a]")
    boyut = "1080:1920" if yon == "dikey" else "1920:1080"
    filtre.append(f"[0:v]scale={boyut}:flags=lanczos,unsharp=5:5:0.5[v]")
    hedef = out / f"soyevrenim-tanitim-{yon}.mp4"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *girdi, "-filter_complex", ";".join(filtre),
                    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-pix_fmt", "yuv420p",
                    "-crf", "20", "-r", "25", "-c:a", "aac", "-b:a", "160k", "-t", f"{D:.2f}",
                    "-movflags", "+faststart", str(hedef)], check=True)
    print(f"{hedef}  ({D / 60:.1f} dk)")


if __name__ == "__main__":
    main()
