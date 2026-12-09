#!/bin/sh
# Rebuild the Astral Age video end to end (generated-stills path):
#   1. synth-pad audio (original, ffmpeg-generated tones) — audio.wav
#   2. video.mp4: 8 generated stills in shots/ animated with slow
#      zoom/pan (zoompan) and 1s crossfades (xfade), 8 x 8.375s - 7s = 60s
#   3. keyframes.jpg: exactly the rules' commands
# The SVG-code path (generate.mjs) is kept as a fallback program; the
# submitted video.mp4 is the generated-stills version.
# Shot order: opening, bridge, monoliths, staff, portal, crystal, light, wisp
set -e
cd "$(dirname "$0")"

S1=shots/media-generation-shot-1-opening-0-d22c8e73-d86c-4c76-88d6-238a3aac1ebc.webp
S2=shots/media-generation-shot-5-bridge-0-19660bb9-986c-47e0-a66c-15c5ae8a1471.webp
S3=shots/media-generation-shot-2-monoliths-0-59b41735-df5b-4184-b373-cd0b1a297fb3.webp
S4=shots/media-generation-shot-6-staff-0-1bfd3bba-addb-4969-bd3e-9f1cd646382d.webp
S5=shots/media-generation-shot-3-portal-0-ad51dda5-37b2-41ae-bc5d-585c8c3b56b4.webp
S6=shots/media-generation-shot-7-crystal-0-54122801-c7dd-4722-b3aa-7cbc662bc79d.webp
S7=shots/media-generation-shot-4-light-0-99a6f4c7-d808-4fa5-a1ac-b1f9d2b1f5f6.webp
S8=shots/media-generation-shot-8-wisp-0-f03156a9-dcb1-44a0-a9a7-e8ca292623c1.webp

# --- 1. audio: 4 dreamy pad chords x 15s, sine tones + shimmer, 60s total ---
# Am9 | Fmaj7 | Cmaj7 | Gadd9
ffmpeg -v error -y -f lavfi -i "sine=frequency=110:duration=60,afade=t=in:st=0:d=3,afade=t=out:st=12:d=3,volume=0.20[a0]; sine=frequency=164.81:duration=60,afade=t=in:st=0:d=3,afade=t=out:st=12:d=3,volume=0.20[a1]; sine=frequency=246.94:duration=60,afade=t=in:st=0:d=3,afade=t=out:st=12:d=3,volume=0.16[a2]; sine=frequency=261.63:duration=60,afade=t=in:st=0:d=3,afade=t=out:st=12:d=3,volume=0.16[a3]; sine=frequency=87.31:duration=60,afade=t=in:st=15:d=3,afade=t=out:st=27:d=3,volume=0.20[a4]; sine=frequency=110:duration=60,afade=t=in:st=15:d=3,afade=t=out:st=27:d=3,volume=0.20[a5]; sine=frequency=130.81:duration=60,afade=t=in:st=15:d=3,afade=t=out:st=27:d=3,volume=0.16[a6]; sine=frequency=164.81:duration=60,afade=t=in:st=15:d=3,afade=t=out:st=27:d=3,volume=0.16[a7]; sine=frequency=130.81:duration=60,afade=t=in:st=30:d=3,afade=t=out:st=42:d=3,volume=0.20[a8]; sine=frequency=164.81:duration=60,afade=t=in:st=30:d=3,afade=t=out:st=42:d=3,volume=0.20[a9]; sine=frequency=196:duration=60,afade=t=in:st=30:d=3,afade=t=out:st=42:d=3,volume=0.16[a10]; sine=frequency=246.94:duration=60,afade=t=in:st=30:d=3,afade=t=out:st=42:d=3,volume=0.16[a11]; sine=frequency=98:duration=60,afade=t=in:st=45:d=3,afade=t=out:st=57:d=3,volume=0.20[a12]; sine=frequency=123.47:duration=60,afade=t=in:st=45:d=3,afade=t=out:st=57:d=3,volume=0.20[a13]; sine=frequency=146.83:duration=60,afade=t=in:st=45:d=3,afade=t=out:st=57:d=3,volume=0.16[a14]; sine=frequency=220:duration=60,afade=t=in:st=45:d=3,afade=t=out:st=57:d=3,volume=0.16[a15]; sine=frequency=523.25:duration=60,tremolo=f=0.12:d=0.5,volume=0.05[a16]; sine=frequency=659.25:duration=60,tremolo=f=0.1:d=0.5,volume=0.04[a17]; [a0][a1][a2][a3][a4][a5][a6][a7][a8][a9][a10][a11][a12][a13][a14][a15][a16][a17]amix=inputs=18:normalize=0,lowpass=f=1400,afade=t=in:st=0:d=2,afade=t=out:st=57:d=3,alimiter=limit=0.9,atrim=0:60" -map 0:a -c:a pcm_s16le audio.wav

# --- 2. video: 8 stills x 8.375s (201 frames @24fps), slow zoom/pan, 1s dissolves -> 60s ---
ffmpeg -v error -y \
  -i "$S1" \
  -i "$S2" \
  -i "$S3" \
  -i "$S4" \
  -i "$S5" \
  -i "$S6" \
  -i "$S7" \
  -i "$S8" \
  -i audio.wav \
  -filter_complex "\
[0:v]scale=2304:4096,zoompan=z='1+0.12*on/201':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=201:s=1080x1920:fps=24[v0]; \
[1:v]scale=2304:4096,zoompan=z='1.12-0.12*on/201':x='(iw-iw/zoom)*on/201':y='ih/2-(ih/zoom/2)':d=201:s=1080x1920:fps=24[v1]; \
[2:v]scale=2304:4096,zoompan=z='1+0.12*on/201':x='(iw-iw/zoom)*(1-on/201)':y='ih/2-(ih/zoom/2)':d=201:s=1080x1920:fps=24[v2]; \
[3:v]scale=2304:4096,zoompan=z='1.12-0.12*on/201':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=201:s=1080x1920:fps=24[v3]; \
[4:v]scale=2304:4096,zoompan=z='1+0.12*on/201':x='(iw-iw/zoom)*on/201':y='ih/2-(ih/zoom/2)':d=201:s=1080x1920:fps=24[v4]; \
[5:v]scale=2304:4096,zoompan=z='1.12-0.12*on/201':x='(iw-iw/zoom)*(1-on/201)':y='ih/2-(ih/zoom/2)':d=201:s=1080x1920:fps=24[v5]; \
[6:v]scale=2304:4096,zoompan=z='1+0.12*on/201':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=201:s=1080x1920:fps=24[v6]; \
[7:v]scale=2304:4096,zoompan=z='1.12-0.12*on/201':x='(iw-iw/zoom)*on/201':y='ih/2-(ih/zoom/2)':d=201:s=1080x1920:fps=24[v7]; \
[v0][v1]xfade=transition=fade:duration=1:offset=7.375[x1]; \
[x1][v2]xfade=transition=fade:duration=1:offset=14.75[x2]; \
[x2][v3]xfade=transition=fade:duration=1:offset=22.125[x3]; \
[x3][v4]xfade=transition=fade:duration=1:offset=29.5[x4]; \
[x4][v5]xfade=transition=fade:duration=1:offset=36.875[x5]; \
[x5][v6]xfade=transition=fade:duration=1:offset=44.25[x6]; \
[x6][v7]xfade=transition=fade:duration=1:offset=51.625[vout]" \
  -map "[vout]" -map 8:a -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 24 \
  -c:a aac -b:a 128k -movflags +faststart -shortest video.mp4

# --- 3. keyframes sheet: exactly the rules' commands ---
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 video.mp4)
for i in 0 1 2 3 4 5 6 7; do
  T=$(awk -v i=$i -v d="$D" 'BEGIN { printf "%.3f", (i + 0.5) * d / 8 }')
  ffmpeg -v error -y -ss "$T" -i video.mp4 -frames:v 1 \
    -vf "scale=248:441:force_original_aspect_ratio=decrease,pad=248:441:(ow-iw)/2:(oh-ih)/2:black" still-$i.png
done
ffmpeg -v error -y -i still-%d.png -vf "tile=4x2:padding=4:color=black" -frames:v 1 -q:v 3 keyframes.jpg
rm -f still-*.png still-check-*.png
ls -la video.mp4 keyframes.jpg
