// Aturan main. Nggak nyentuh DOM, jadi bisa dites pakai Node.
export const RUAS = 500
// Jalanan CFD Sudirman, datar. Bedanya di isi jalan.
export const LINTASAN = ['lancar', 'lancar', 'kerumunan', 'rombongan', 'lancar', 'kerumunan', 'rombongan', 'lancar', 'kerumunan', 'rombongan']
export const JARAK = RUAS * LINTASAN.length

// lepas/tahan = meter game per detik. boros/pulih = napas per detik.
export const KONDISI = {
  lancar: { lepas: 50, tahan: 70, boros: 10, pulih: 5 },
  kerumunan: { lepas: 20, tahan: 55, boros: 16, pulih: 6 }, // lepas = kejebak jalan kaki, tahan = nyelip
  rombongan: { lepas: 75, tahan: 85, boros: 8, pulih: 8 }, // nebeng rombongan pacer
}
export const ONGKOS_NGEBUT = 2 // tiap mulai ngebut; bikin spam rugi
export const TUMBANG = { diam: 2, jalan: 15, bangun: 40, pulih: 4 }

// Godaan: satu di tiap ruas lancar setelah start. Yang dinilai cuma lagi ngebut atau nggak pas garisnya dilewati.
export const JENIS_GODAAN = ['air', 'bapak', 'foto']
export const TANDA_GODAAN = 150 // meter sebelum garis, sekitar 2 detik
export const AIR = { napas: 50, lama: 1.2, kecepatan: 25 } // minum: napas nambah, tapi melambat
export const BAPAK = { lama: 3, kencang: 1.15, boros: 1.5 } // ngejar bapak-bapak selama masih nahan
export const FOTO = { napas: 8 } // ongkos bergaya

export const LAJU = 1.1 // waktu game dipercepat biar satu ronde sekitar 90 detik
export const LANGKAH = 1 / 60 // aturan jalan dengan langkah tetap, nggak ngikut refresh layar

export const kondisiDi = (jarak) => LINTASAN[Math.min(Math.max(Math.floor(jarak / RUAS), 0), LINTASAN.length - 1)]

/** Waktu lari yang ditampilin: 90 detik main = 30:00. */
export const detikKartu = (detikGame) => Math.round((detikGame / LAJU) * 20)
export const formatDetik = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
export const formatWaktu = (detikGame) => formatDetik(detikKartu(detikGame))

function susunGodaan(acak) {
  const jenis = [...JENIS_GODAAN]
  for (let i = jenis.length - 1; i > 0; i--) {
    const j = Math.floor(acak() * (i + 1))
    ;[jenis[i], jenis[j]] = [jenis[j], jenis[i]]
  }
  const ruas = LINTASAN.flatMap((isi, i) => (i > 0 && isi === 'lancar' ? [i] : []))
  return ruas.map((i, n) => ({ jenis: jenis[n], jarak: i * RUAS + 150 + Math.floor(acak() * 200), hasil: null }))
}

export function buatLari({ acak = Math.random } = {}) {
  const s = {
    jarak: 0, napas: 100, waktu: 0, ngebut: false, tumbang: false, diam: 0, kunci: false, jumlahTumbang: 0, selesai: false,
    godaan: susunGodaan(acak), minum: 0, kejar: 0, foto: null,
  }
  let sisa = 0

  function lewatiGaris(g) {
    g.hasil = s.ngebut ? 'tahan' : 'lepas'
    if (g.jenis === 'air' && !s.ngebut) Object.assign(s, { napas: Math.min(s.napas + AIR.napas, 100), minum: AIR.lama })
    if (g.jenis === 'bapak' && s.ngebut) s.kejar = BAPAK.lama
    if (g.jenis === 'foto') {
      s.foto = { gaya: s.ngebut, napas: s.napas, tumbang: s.tumbang }
      if (s.ngebut) s.napas -= FOTO.napas
    }
  }

  function langkah(ditahan) {
    if (s.selesai) return
    const m = KONDISI[kondisiDi(s.jarak)]
    if (!ditahan) s.kunci = false
    const tahan = ditahan && !s.kunci && !s.tumbang && s.minum <= 0
    if (tahan && !s.ngebut) s.napas -= ONGKOS_NGEBUT
    s.ngebut = tahan
    if (!tahan) s.kejar = 0

    let v
    if (s.tumbang) {
      v = s.diam > 0 ? 0 : TUMBANG.jalan
      s.diam -= LANGKAH
      s.napas += TUMBANG.pulih * LANGKAH
      if (s.napas >= TUMBANG.bangun) s.tumbang = false
    } else if (tahan) {
      const ngejar = s.kejar > 0
      v = m.tahan * (ngejar ? BAPAK.kencang : 1)
      s.napas -= m.boros * (ngejar ? BAPAK.boros : 1) * LANGKAH
      s.kejar -= LANGKAH
    } else {
      v = s.minum > 0 ? Math.min(m.lepas, AIR.kecepatan) : m.lepas
      s.napas += m.pulih * LANGKAH
    }
    s.minum -= LANGKAH
    s.jarak += v * LANGKAH
    for (const g of s.godaan) if (g.hasil === null && s.jarak >= g.jarak) lewatiGaris(g)

    if (s.napas <= 0 && !s.tumbang) {
      // Habis: pegang lutut dulu, dan jari harus diangkat sebelum bisa ngebut lagi.
      Object.assign(s, { napas: 0, tumbang: true, diam: TUMBANG.diam, kunci: true, ngebut: false })
      s.jumlahTumbang++
    }
    s.napas = Math.min(s.napas, 100)
    s.waktu += LANGKAH
    if (s.jarak >= JARAK) {
      s.jarak = JARAK
      s.selesai = true
      s.ngebut = false
    }
  }

  /** Majuin sebanyak waktu asli yang lewat (detik). Lompatan gede (tab ketidur) dipotong. */
  function maju(detikAsli, ditahan) {
    sisa += Math.min(Math.max(detikAsli, 0), 0.1) * LAJU
    while (sisa >= LANGKAH - 1e-9) {
      langkah(ditahan)
      sisa -= LANGKAH
    }
  }

  return { state: s, langkah, maju }
}

// ---- kartu finish
export function mukaFoto(f) {
  if (!f) return 'segar'
  if (f.gaya) return 'gaya'
  if (f.tumbang) return 'tumbang'
  return f.napas <= 30 ? 'ngos' : f.napas <= 60 ? 'capek' : 'segar'
}

/** Satu gelar, dari kejadian paling heboh. */
export function gelar(s) {
  const hasil = (jenis) => s.godaan.find((g) => g.jenis === jenis)?.hasil
  const muka = mukaFoto(s.foto)
  if (s.jumlahTumbang) return hasil('bapak') === 'tahan' ? 'Korban gengsi' : 'Raja tumbang'
  if (muka === 'ngos' || muka === 'tumbang') return 'Foto aib'
  if (hasil('bapak') === 'lepas') return 'Kalah sama bapak-bapak'
  if (muka === 'gaya') return 'Model dadakan'
  return hasil('air') === 'lepas' ? 'Anak hidrasi' : 'Anti disalip'
}

/** Satu target buat ronde berikutnya, sesuai cara main barusan. `rekor` dalam detik game. */
export function tantangan(s, rekor) {
  if (s.jumlahTumbang) return 'Tantangan: finish tanpa tumbang.'
  if (s.napas >= 20) return `Napas masih sisa ${Math.round(s.napas)}%. Kurang berani.`
  return `Tantangan: tembus di bawah ${formatDetik(detikKartu(rekor) - 30)}.`
}

// Nomor versi + lintasan ada di kunci: kalau angka atau urutan lintasan berubah, naikin
// nomornya biar rekor lama nggak nyampur. Ganti nama/gambar ruas doang nggak perlu.
export const KUNCI_REKOR = 'pelari-kalcer:rekor:v1:lintasan-2' // 2 = ada godaan

export function bacaRekor(simpanan) {
  try {
    const n = Number(simpanan?.getItem(KUNCI_REKOR))
    return Number.isFinite(n) && n > 0 ? n : null
  } catch {
    return null
  }
}

export function catatRekor(simpanan, waktu) {
  const lama = bacaRekor(simpanan)
  const baru = lama === null || waktu < lama
  if (baru) {
    try {
      simpanan?.setItem(KUNCI_REKOR, String(waktu))
    } catch {
      // penyimpanan diblokir: main tetap jalan, rekor cuma nggak kesimpen
    }
  }
  return { baru, lama, rekor: baru ? waktu : lama }
}
