# Pelari Kalcer

Game lari 5K di browser HP, setting-nya CFD Sudirman. Satu kontrol: **tahan** layar buat ngebut, **lepas** buat santai. Kejebak kerumunan, lepas = jalan kaki. Nebeng rombongan pacer, lepas pun kenceng. Napas habis = tumbang.

**Status: prototipe kasar** buat ngetes rasanya. Belum ada gambar beneran, suara, kejadian di jalan, atau kartu finish lengkap.

## Jalanin

```sh
python3 -m http.server -d public   # buka http://localhost:8000
```

## Test

```sh
node --test test.js     # aturan main
python3 e2e.py          # di browser (butuh Playwright Python + Chromium)
python3 e2e.py shot/    # sekalian screenshot
```

## Deploy

Cloudflare Workers, file statis dari `public/` (lihat `wrangler.jsonc`). Kalau repo ini disambung di Cloudflare, tiap push ke `main` otomatis deploy.

## Isi

- `public/game.js`: aturan main, nggak nyentuh DOM
- `public/main.js`: layar, input tahan/lepas, gambar
- `test.js`, `e2e.py`: test
