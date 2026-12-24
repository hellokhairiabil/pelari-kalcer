# Pelari Kalcer

Game lari 5K di browser HP, setting-nya CFD Sudirman. Satu kontrol: **tahan** layar buat ngebut, **lepas** buat santai. Kejebak kerumunan, lepas = jalan kaki. Nebeng rombongan pacer, lepas pun kenceng. Napas habis = tumbang.

Di jalan ada tiga godaan, urutan dan posisinya diacak: meja air, bapak-bapak yang nyalip, sama fotografer. Semua dijawab pake tahan/lepas. Finish dapet kartu: waktu, gelar, foto muka, dan satu tantangan. Suara napas bisa dimatiin di layar awal.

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

- `public/game.js`: aturan main, godaan, gelar, tantangan. Nggak nyentuh DOM
- `public/main.js`: layar, input tahan/lepas, gambar
- `public/suara.js`: suara napas (Web Audio, tanpa file suara)
- `test.js`, `e2e.py`: test
