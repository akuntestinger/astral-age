"""Astral Age Sprint entrypoint.

Copies the keyframes sheet (keyframes.jpg, 8 stills from video.mp4) to the
output path the harness reads and prints that path.
"""
import os
import shutil

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "keyframes.jpg")
out = os.path.join(os.environ.get("MAKEFUN_OUTPUT_DIR", "/output"), "entry.png")
shutil.copyfile(SRC, out)
print(out)
