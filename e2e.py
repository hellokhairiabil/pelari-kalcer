# Test di browser beneran: python3 e2e.py [folder_screenshot]
# Butuh Playwright untuk Python + Chromium.
import functools, http.server, pathlib, sys, threading, time, traceback
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).parent / "public"
SHOT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None

class Diam(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Diam, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/"

class Hp:
    """Satu HP: sentuhan asli lewat CDP, jam palsu biar bisa dipercepat."""
    def __init__(self, browser, **opsi):
        ukuran = opsi.pop("viewport", {"width": 390, "height": 760})
        blokir = opsi.pop("blokir_simpanan", False)
        rekor = opsi.pop("rekor", None)
        self.ctx = browser.new_context(viewport=ukuran, has_touch=True, is_mobile=True, **opsi)
        if blokir:
            self.ctx.add_init_script("Object.defineProperty(window, 'localStorage', {get() { throw new Error('diblokir') }})")
        if rekor:
            self.ctx.add_init_script(f"localStorage.setItem('pelari-kalcer:rekor:v1:lintasan-2', '{rekor}')")
        # acak dibikin tetap (urutan godaan: air 750 m, foto 2250 m, bapak 3750 m) dan audio dicatat
        self.ctx.add_init_script("""
            Math.random = () => 0.5
            window.__audio = []
            const Asli = window.AudioContext
            window.AudioContext = class extends Asli { constructor(...a) { super(...a); window.__audio.push(this) } }
        """)
        self.page = self.ctx.new_page()
        self.salah = []
        self.page.on("pageerror", lambda e: self.salah.append(str(e)))
        self.page.on("console", lambda m: m.type == "error" and self.salah.append(m.text))
        self.page.clock.install()
        self.page.goto(URL)
        self.page.wait_for_load_state("networkidle")
        self.cdp = self.ctx.new_cdp_session(self.page)

    def sentuh(self, jenis, *titik):
        self.cdp.send("Input.dispatchTouchEvent", {"type": jenis, "touchPoints": [{"x": x, "y": y, "id": i} for i, x, y in titik]})

    def tahan(self, x=195, y=450):
        self.sentuh("touchStart", (1, x, y))

    def lepas(self):
        self.sentuh("touchEnd")

    def lewat(self, detik):
        self.page.clock.run_for(int(detik * 1000))

    def teks(self, sel):
        return self.page.locator(sel).inner_text()

    def napas(self):
        return int(self.page.get_attribute("#napas", "aria-valuenow"))

    def km(self):
        return float(self.teks("#jarak").split()[0].replace(",", "."))

    def kelihatan(self, sel):
        return self.page.locator(sel).is_visible()

    def mulai(self):
        self.page.click("#mulai")
        self.lewat(2.3)

    def di_jalan(self, sel):
        """Berapa elemen `sel` yang lagi keliatan di area jalan."""
        return self.page.evaluate("""(sel) => {
            const d = document.querySelector('#dunia').getBoundingClientRect()
            return [...document.querySelectorAll(sel)].filter((e) => {
                const r = e.getBoundingClientRect()
                return r.width > 0 && r.right > d.left && r.left < d.right && r.bottom > d.top && r.top < d.bottom
            }).length
        }""", sel)

    def shot(self, nama):
        if SHOT:
            SHOT.mkdir(parents=True, exist_ok=True)
            self.page.screenshot(path=str(SHOT / f"{nama}.png"))

    def beres(self):
        assert not self.salah, self.salah
        self.ctx.close()

def tes_tahan_lepas(b):
    hp = Hp(b)
    hp.shot("1-mulai")
    hp.mulai()
    hp.lewat(2)
    assert hp.napas() == 100 and hp.km() > 0, "belum nahan: napas penuh, tetap jalan"
    hp.tahan(); hp.lewat(3)
    turun = hp.napas()
    assert turun < 75, turun
    assert "ngebut" in hp.page.get_attribute("#stage", "class")
    hp.shot("2-ngebut")
    hp.lepas(); hp.lewat(3)
    assert hp.napas() > turun
    assert "ngebut" not in hp.page.get_attribute("#stage", "class")
    hp.beres()

def tes_tumbang(b):
    hp = Hp(b)
    hp.mulai()
    hp.tahan()
    for _ in range(150):
        hp.lewat(0.1)
        if "TUMBANG" in hp.teks("#kabar"):
            break
    assert "TUMBANG" in hp.teks("#kabar"), hp.teks("#kabar")
    hp.shot("3-tumbang")
    posisi = hp.page.get_attribute("#kamera", "transform")
    hp.lewat(1)
    assert hp.page.get_attribute("#kamera", "transform") == posisi, "lagi pegang lutut harus diam"
    hp.lewat(1.5)
    assert "Jalan dulu" in hp.teks("#kabar")
    assert hp.page.get_attribute("#kamera", "transform") != posisi
    hp.lewat(10)
    assert "Angkat jari" in hp.teks("#kabar"), hp.teks("#kabar")
    hp.lepas(); hp.tahan(); hp.lewat(1)
    assert "ngebut" in hp.page.get_attribute("#stage", "class")
    hp.beres()

def tes_jari(b):
    hp = Hp(b)
    hp.mulai()
    ngebut = lambda: "ngebut" in hp.page.get_attribute("#stage", "class")
    satu, dua = (1, 195, 450), (2, 300, 500)
    # angkat jari kedua: jari pertama masih nahan
    hp.tahan()
    hp.sentuh("touchStart", satu, dua)
    hp.sentuh("touchEnd", dua)
    hp.lewat(0.3)
    assert ngebut()
    # angkat jari pertama: jari kedua nggak ngambil alih
    hp.sentuh("touchStart", satu, dua)
    hp.sentuh("touchEnd", satu)
    hp.lewat(0.3)
    assert not ngebut()
    hp.sentuh("touchCancel")
    # dibatalin sistem = lepas
    hp.tahan(); hp.lewat(0.3)
    assert ngebut()
    hp.sentuh("touchCancel"); hp.lewat(0.3)
    assert not ngebut()
    # menu tahan-lama dimatiin
    assert hp.page.evaluate("!document.querySelector('#dunia').dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}))")
    assert hp.page.evaluate("getComputedStyle(document.querySelector('#stage')).userSelect") == "none"
    hp.beres()

def tes_jeda(b):
    hp = Hp(b)
    hp.mulai()
    hp.tahan(); hp.lewat(1)
    hp.page.evaluate("Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange'))")
    hp.lepas()
    assert hp.kelihatan("#layar-jeda")
    beku = (hp.km(), hp.teks("#waktu"), hp.napas())
    hp.lewat(5)
    assert (hp.km(), hp.teks("#waktu"), hp.napas()) == beku
    hp.page.evaluate("delete document.hidden")
    hp.page.click("#lanjut"); hp.lewat(1)
    assert not hp.kelihatan("#layar-jeda")
    assert "ngebut" not in hp.page.get_attribute("#stage", "class"), "nggak boleh nyangkut di ngebut"
    # jeda pas hitung mundur: hitungnya diulang
    hp.page.evaluate("dispatchEvent(new Event('blur'))")
    hp.page.click("#lanjut")
    hp.beres()

    hp = Hp(b)
    hp.page.click("#mulai"); hp.lewat(0.5)
    hp.page.evaluate("dispatchEvent(new Event('blur'))")
    hp.lewat(5)
    assert hp.kelihatan("#layar-jeda") and hp.km() == 0
    hp.page.click("#lanjut")
    assert hp.kelihatan("#hitung")
    hp.lewat(2.3)
    assert not hp.kelihatan("#hitung")
    hp.beres()

def tes_jeda_pas_nahan(b):
    hp = Hp(b)
    # jari nahan tepat di posisi tombol "Lanjut", lalu kejeda: diangkat nggak boleh langsung lanjut
    hp.page.evaluate("document.querySelector('#layar-jeda').hidden = false")
    kotak = hp.page.locator("#lanjut").bounding_box()
    hp.page.evaluate("document.querySelector('#layar-jeda').hidden = true")
    hp.mulai()
    hp.tahan(kotak["x"] + kotak["width"] / 2, kotak["y"] + kotak["height"] / 2); hp.lewat(1)
    hp.page.evaluate("dispatchEvent(new Event('blur'))")
    hp.lepas(); hp.lewat(0.5)
    assert hp.kelihatan("#layar-jeda"), "angkat jari nggak boleh mencet Lanjut"
    hp.page.click("#lanjut")
    assert not hp.kelihatan("#layar-jeda")
    hp.beres()

def tes_finish(b):
    hp = Hp(b)
    def sampai_finish(x=195, y=450):
        hp.tahan(x, y)
        for _ in range(250):
            hp.lewat(1)
            if hp.kelihatan("#layar-selesai"):
                return
        raise AssertionError("nggak finish-finish")
    hp.mulai()
    sampai_finish()  # nahan dari start: tumbang sekali, sisanya jalan santai
    assert "Rekor pertama" in hp.teks("#hasil-rekor")
    assert "Tumbang 1" in hp.teks("#hasil-tumbang")
    assert hp.teks("#hasil-gelar") in ("Raja tumbang", "Korban gengsi")
    assert hp.teks("#hasil-tantangan") == "Tantangan: finish tanpa tumbang."
    pertama = hp.teks("#hasil-waktu")
    hp.lepas(); hp.lewat(0.7)
    kotak = hp.page.locator("#ulang").bounding_box()
    hp.page.click("#ulang")
    assert not hp.kelihatan("#layar-selesai") and hp.kelihatan("#hitung")
    assert hp.napas() == 100 and hp.km() == 0 and hp.teks("#waktu") == "00:00"
    hp.lewat(2.3)
    # ronde kedua: jari nahan tepat di posisi tombol "Lari lagi" sampai finish
    sampai_finish(kotak["x"] + kotak["width"] / 2, kotak["y"] + kotak["height"] / 2)
    assert hp.page.is_disabled("#ulang")
    hp.lewat(0.7)
    assert not hp.page.is_disabled("#ulang")
    hp.lepas(); hp.lewat(0.5)
    assert hp.kelihatan("#layar-selesai"), "angkat jari pas finish nggak boleh mencet apa pun"
    hp.shot("5-finish")
    waktu = hp.teks("#hasil-waktu")
    hp.page.reload(); hp.page.wait_for_load_state("networkidle")
    # jam palsu tetep jalan di waktu asli, jadi dua ronde bisa beda tipis: rekornya yang paling cepet
    assert min(pertama, waktu) in hp.teks("#rekor-awal"), (pertama, waktu, hp.teks("#rekor-awal"))
    hp.beres()

def tunggu(hp, sel, isi, batas=200):
    for _ in range(batas * 4):
        hp.lewat(0.25)
        if isi in hp.teks(sel):
            return
    raise AssertionError(f"nggak muncul {isi!r} di {sel}: {hp.teks(sel)!r}")

def tes_godaan(b):
    hp = Hp(b)
    hp.mulai()
    def tengah(sel):  # titik tengah; tepi kiri pelari nggak bisa dipake, garis angin yang transparan ikut kehitung
        k = hp.page.locator(sel).bounding_box()
        return k["x"] + k["width"] / 2
    # air: aba-aba, pilihan, barangnya keliatan, terus minum
    tunggu(hp, "#kabar", "Meja air")
    assert "lepas: minum" in hp.teks("#pilihan")
    # pilihannya nempel di bawah tulisan besar, bukan di bawah layar (ketutup jempol)
    y = lambda sel: hp.page.locator(sel).bounding_box()["y"]
    assert y("#kabar") < y("#pilihan") < hp.page.viewport_size["height"] / 2
    assert hp.di_jalan("#godaan .meja-air") == 1, "meja air harus keliatan sebelum sampai"
    hp.shot("6-air")
    tunggu(hp, "#kabar", "Glek")
    assert hp.teks("#pilihan").strip() == ""
    hp.shot("6b-minum")
    # fotografer: nahan = gaya
    tunggu(hp, "#kabar", "Ada fotografer")
    assert "tahan: gaya" in hp.teks("#pilihan")
    assert hp.di_jalan("#godaan .fotografer") == 1
    hp.tahan()
    tunggu(hp, "#kabar", "Gaya dulu")
    hp.shot("7-foto")
    hp.lepas()
    # bapak-bapak: datang dari belakang, diikhlasin = dia nyalip
    tunggu(hp, "#kabar", "Permisi")
    assert tengah("#bapak") > hp.page.locator("#dunia").bounding_box()["x"], "pas dia nyapa, orangnya udah harus keliatan"
    hp.lewat(1)
    assert hp.kelihatan("#bapak") and tengah("#bapak") < tengah("#kepala")
    hp.shot("8-bapak")
    tunggu(hp, "#kabar", "Silakan, Pak")
    hp.lewat(1)
    assert tengah("#bapak") > tengah("#kepala"), "diikhlasin: bapaknya nyalip"
    for _ in range(200):
        hp.lewat(1)
        if hp.kelihatan("#layar-selesai"):
            break
    hp.lewat(1)
    assert hp.teks("#hasil-gelar") == "Kalah sama bapak-bapak"
    assert hp.page.get_attribute("#foto", "data-muka") == "gaya"
    assert hp.teks("#foto-ket") == "km 2,3"
    catatan = hp.teks("#hasil-catatan")
    assert "Air: minum" in catatan and "Foto: gaya" in catatan and "diikhlasin" in catatan, catatan
    assert "Kurang berani" in hp.teks("#hasil-tantangan")
    hp.shot("9-kartu")
    hp.beres()

def tes_suara(b):
    hp = Hp(b)
    keadaan = lambda: hp.page.evaluate("window.__audio.map((a) => a.state)")
    def jadi(status):
        for _ in range(60):
            if keadaan() == [status]:
                return
            time.sleep(0.05)
        raise AssertionError((status, keadaan()))
    assert keadaan() == [], "belum pencet apa-apa: belum boleh ada audio"
    hp.mulai(); hp.lewat(3)
    jadi("running")
    hp.page.evaluate("dispatchEvent(new Event('blur'))")
    jadi("suspended")
    hp.page.click("#lanjut")
    jadi("running")
    hp.beres()

    hp = Hp(b)
    assert hp.teks("#suara") == "Suara: nyala"
    hp.page.click("#suara")
    assert hp.teks("#suara") == "Suara: mati"
    hp.page.reload(); hp.page.wait_for_load_state("networkidle")
    assert hp.teks("#suara") == "Suara: mati", "pilihan suara harus keinget"
    hp.mulai(); hp.lewat(2)
    assert keadaan() == [], "suara mati: nggak bikin audio sama sekali"
    hp.beres()

def tes_muka(b):
    hp = Hp(b)
    hp.mulai()
    tampak = lambda sel: hp.page.evaluate("(s) => getComputedStyle(document.querySelector(s)).display !== 'none'", sel)
    assert tampak(".muka.segar") and not tampak(".muka.ngos")
    hp.tahan()
    for _ in range(150):
        hp.lewat(0.1)
        if hp.napas() <= 29:  # bar dibuletin: "30" bisa jadi 30,3 yang mukanya belum ngos
            break
    assert tampak(".muka.ngos") and not tampak(".muka.segar") and not tampak(".muka.capek")
    hp.shot("10-ngos")
    hp.beres()

def tes_start(b):
    hp = Hp(b)
    hp.mulai(); hp.lewat(1)
    tepi = lambda sel: hp.page.locator(sel).bounding_box()["x"]
    assert "ngacir" in hp.teks("#kabar")
    assert tepi("#ngacir .n0") > tepi("#kepala") + 20, "pelari lain langsung ngacir"
    hp.shot("11-start")
    hp.lewat(8)
    assert not hp.kelihatan("#ngacir")
    hp.beres()

def sampai(hp, nama, tiap_aba_aba=None):
    """Lari santai sampai masuk ruas `nama`. Harus ada aba-aba di layar sebelum sampai."""
    ditandai = False
    for _ in range(120):
        hp.lewat(0.5)
        if hp.teks("#kondisi").startswith(nama):
            assert ditandai, f"nggak ada aba-aba sebelum {nama}"
            return
        if nama in hp.teks("#depan"):
            ditandai = True
            if tiap_aba_aba:
                tiap_aba_aba()
    raise AssertionError(f"nggak nyampe {nama}: {hp.teks('#kondisi')}")

def tes_kerumunan(b):
    hp = Hp(b)
    for peta in ("#peta", "#layar-mulai svg"):
        assert hp.page.locator(f"{peta} .peta-kerumunan").count() == 3
        assert hp.page.locator(f"{peta} .peta-rombongan").count() == 3
    hp.mulai()
    keliatan = []
    sampai(hp, "Kerumunan", lambda: keliatan.append(hp.di_jalan(".kerumunan .warga")))
    # di tengah jalan aba-aba (sekitar 150 m lagi) orangnya udah harus keliatan
    assert keliatan[len(keliatan) // 2] >= 3, ("orangnya harus keliatan sebelum sampai", keliatan)
    assert "jalan kaki" in hp.teks("#kondisi")
    assert "Lepas = jalan" in hp.teks("#kabar")
    hp.lewat(3)
    hp.shot("4-kerumunan")
    hp.beres()

def tes_rombongan(b):
    hp = Hp(b)
    hp.mulai()
    x = lambda: hp.page.locator(".rombongan .balon").first.bounding_box()["x"]
    jauh = x(); hp.lewat(1)
    assert x() < jauh, "belum sampai: rombongan di depan, makin deket"
    sampai(hp, "Rombongan")
    assert "lepas pun kenceng" in hp.teks("#kondisi")
    assert "Nebeng" in hp.teks("#kabar")
    bareng = x(); hp.lewat(2)
    hp.shot("4b-rombongan")
    assert hp.teks("#kondisi").startswith("Rombongan")
    assert abs(x() - bareng) < 1, "selama di ruasnya, rombongan ikut lari bareng"
    for _ in range(20):
        hp.lewat(0.5)
        if not hp.teks("#kondisi").startswith("Rombongan"):
            break
    hp.lewat(1)
    assert x() < bareng - 20, "ruasnya abis: rombongan ketinggalan"
    hp.beres()

def tes_rombongan_ditinggal(b):
    # edge: napas habis pas lagi nebeng -> rombongan memudar, bukan keliatan masih bareng
    hp = Hp(b)
    hp.mulai()
    pudar = lambda: float(hp.page.locator(".rombongan").first.evaluate("e => getComputedStyle(e).opacity"))
    sampai(hp, "Rombongan")
    assert pudar() == 1
    for _ in range(70):  # tiap mulai ngebut ada ongkosnya, jadi mencet cepet nguras napas
        hp.tahan(); hp.lewat(0.02); hp.lepas(); hp.lewat(0.02)
        if "TUMBANG" in hp.teks("#kabar"):
            break
    assert "TUMBANG" in hp.teks("#kabar"), (hp.teks("#kabar"), hp.napas())
    assert hp.teks("#kondisi").startswith("Rombongan")
    assert pudar() < 0.5
    hp.shot("4c-ditinggal")
    hp.beres()

def tes_penyimpanan_diblokir(b):
    hp = Hp(b, blokir_simpanan=True)
    hp.mulai()
    hp.tahan()
    for _ in range(200):
        hp.lewat(1)
        if hp.kelihatan("#layar-selesai"):
            break
    assert "Rekor pertama" in hp.teks("#hasil-rekor")
    hp.lepas(); hp.lewat(0.7)
    hp.page.click("#ulang")
    assert hp.kelihatan("#hitung")
    hp.beres()

def tes_ukuran_dan_gerakan(b):
    for w, h in ((320, 568), (360, 640), (430, 932), (844, 390), (1280, 800)):
        # udah punya rekor = layar awal paling tinggi
        hp = Hp(b, viewport={"width": w, "height": h}, rekor=120)
        hp.shot(f"mulai-{w}x{h}")
        assert hp.page.locator("#layar-mulai svg").bounding_box()["height"] >= 40, (w, h, "peta di layar awal kegencet")
        for sel in ("#layar-mulai h1", "#mulai", "#suara"):
            kotak = hp.page.locator(sel).bounding_box()
            assert kotak["y"] >= 0 and kotak["y"] + kotak["height"] <= h, (w, h, sel, kotak)
        hp.mulai()
        dunia, pelari = (hp.page.locator(s).bounding_box() for s in ("#dunia", "#pelari"))
        assert pelari["y"] >= dunia["y"] and pelari["y"] + pelari["height"] <= dunia["y"] + dunia["height"], (w, h, "pelari kepotong", pelari, dunia)
        bawah = hp.page.locator(".bawah").bounding_box()
        assert bawah["y"] + bawah["height"] <= h + 1, (w, h, bawah)
        hp.shot(f"ukuran-{w}x{h}")
        hp.beres()
    # kartu finish paling penuh (udah punya rekor) harus muat juga di layar paling sempit dan paling pendek
    for w, h in ((320, 568), (844, 390)):
        hp = Hp(b, viewport={"width": w, "height": h}, rekor=120)
        hp.mulai()
        for _ in range(250):
            hp.lewat(1)
            if hp.kelihatan("#layar-selesai"):
                break
        hp.lewat(1)
        hp.shot(f"kartu-{w}x{h}")
        for sel in ("#layar-selesai h2", "#hasil-gelar", "#foto", "#ulang", "#layar-selesai .kecil"):
            kotak = hp.page.locator(sel).bounding_box()
            assert kotak["y"] >= 0 and kotak["y"] + kotak["height"] <= h, (w, h, sel, kotak)
        hp.beres()
    hp = Hp(b, reduced_motion="reduce")
    hp.mulai(); hp.tahan(); hp.lewat(10)
    assert hp.page.evaluate("getComputedStyle(document.querySelector('#stage')).animationName") == "none"
    hp.beres()

with sync_playwright() as p:
    browser = p.chromium.launch()
    gagal = 0
    for nama, tes in list(globals().items()):
        if not nama.startswith("tes_"):
            continue
        try:
            tes(browser)
            print("ok  ", nama)
        except Exception as e:
            gagal += 1
            baris = traceback.extract_tb(e.__traceback__)[-1]
            print("GAGAL", nama, f"baris {baris.lineno}: {baris.line}", "->", repr(e)[:400])
    browser.close()
srv.shutdown()
print("semua lolos" if not gagal else f"{gagal} gagal")
sys.exit(1 if gagal else 0)
