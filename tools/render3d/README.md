# 3D item renders

The item pictures in `public/items/*.webp` (plus `hd/` 2048 px and `4k/` 4096 px) are real 3D renders: every object is modelled in code
(`models.js`, three.js: PBR metals, glass, leather, foil, engraved text) and rendered with image-based studio lighting, soft shadows and a transparent background.
They are not photographs. If you have real photos or better renders, drop `<key>.webp` (about 768 px) into `public/items/` and `<key>.webp` into `public/items/4k/`; they take priority automatically.

    npm i --no-save three puppeteer-core @sparticuz/chromium          # in the project root (render tools only, not needed to run the casino)
    node tools/render3d/make.js gold,sub,i17 4096 /tmp/final3d       # item keys, size, output folder
    python3 tools/render3d/post.py gold,sub,i17                      # trims, frames and writes 768 / 2048 / 4096 webp into public/items

Keys: pack steam cup aj1 app w11 sw2 i17 i17p i17m gold sub subd subg coin-1 coins-20 gem-400 box-closed. A 4096 px render takes about 10-25 s on a CPU (software GL).
