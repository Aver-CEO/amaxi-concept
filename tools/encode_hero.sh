#!/usr/bin/env bash
# Видео и постеры первого экрана главной из кадров Blender (tools/blender/render_hero_drift.py).
#   bash tools/encode_hero.sh assets-src/render/drift assets-src/render/drift_mobile.png
# Нужен ffmpeg с libvpx-vp9, libx264, libaom-av1, libwebp (путь можно задать переменной FFMPEG).
set -euo pipefail
SRC=${1:?папка с кадрами f_0001.png…}
MOBILE=${2:?постер для телефонов (PNG)}
FF=${FFMPEG:-ffmpeg}
OUT=apps/web/public/hero
first=$(ls "$SRC"/f_*.png | head -1)
last=$(ls "$SRC"/f_*.png | tail -1)
q() { "$FF" -hide_banner -loglevel error -y "$@"; }

# лёгкое зерно перед сжатием: на плавных градиентах дыма и пола не появляются «ступеньки»
GRAIN="noise=alls=3:allf=t"

# WebM VP9 (основной) и MP4 H.264 (запасной), без звука; faststart — воспроизведение до полной загрузки
q -framerate 30 -i "$SRC/f_%04d.png" -vf "$GRAIN" -c:v libvpx-vp9 -b:v 0 -crf 34 -row-mt 1 -pix_fmt yuv420p -an "$OUT/hero-drift.webm"
q -framerate 30 -i "$SRC/f_%04d.png" -vf "$GRAIN" -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -movflags +faststart -an "$OUT/hero-drift.mp4"

# постеры: первый кадр (до старта видео) и последний (reduced motion, отказ автозапуска, конец ролика)
poster() { # src name width
  q -i "$1" -vf "scale=$3:-2" -c:v libaom-av1 -still-picture 1 -crf 30 -cpu-used 4 "$OUT/hero-$2-$3.avif"
  q -i "$1" -vf "scale=$3:-2" -c:v libwebp -quality 80 "$OUT/hero-$2-$3.webp"
}
for w in 1280 1920; do poster "$first" start $w; poster "$last" end $w; done
q -i "$first" -q:v 4 "$OUT/hero-start-1920.jpg"
q -i "$last" -q:v 4 "$OUT/hero-end-1920.jpg"
for w in 960 1280; do poster "$MOBILE" mobile $w; done
ls -la "$OUT"
