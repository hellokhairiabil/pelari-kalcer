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

export const LAJU = 1.1 // waktu game dipercepat biar satu ronde sekitar 90 detik
export const LANGKAH = 1 / 60 // aturan jalan dengan langkah tetap, nggak ngikut refresh layar

export const kondisiDi = (jarak) => LINTASAN[Math.min(Math.max(Math.floor(jarak / RUAS), 0), LINTASAN.length - 1)]

/** Waktu lari yang ditampilin: 90 detik main = 30:00. */
export function formatWaktu(detikGame) {
  const s = Math.round((detikGame / LAJU) * 20)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function buatLari() {
  const s = { jarak: 0, napas: 100, waktu: 0, ngebut: false, tumbang: false, diam: 0, kunci: false, jumlahTumbang: 0, selesai: false }
  let sisa = 0

  function langkah(ditahan) {
    if (s.selesai) return
    const m = KONDISI[kondisiDi(s.jarak)]
    if (!ditahan) s.kunci = false
    const tahan = ditahan && !s.kunci && !s.tumbang
    if (tahan && !s.ngebut) s.napas -= ONGKOS_NGEBUT
    s.ngebut = tahan

    let v
    if (s.tumbang) {
      v = s.diam > 0 ? 0 : TUMBANG.jalan
      s.diam -= LANGKAH
      s.napas += TUMBANG.pulih * LANGKAH
      if (s.napas >= TUMBANG.bangun) s.tumbang = false
    } else if (tahan) {
      v = m.tahan
      s.napas -= m.boros * LANGKAH
    } else {
      v = m.lepas
      s.napas += m.pulih * LANGKAH
    }

    if (s.napas <= 0 && !s.tumbang) {
      // Habis: pegang lutut dulu, dan jari harus diangkat sebelum bisa ngebut lagi.
      Object.assign(s, { napas: 0, tumbang: true, diam: TUMBANG.diam, kunci: true, ngebut: false })
      s.jumlahTumbang++
    }
    s.napas = Math.min(s.napas, 100)
    s.jarak += v * LANGKAH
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

// Nomor versi + lintasan ada di kunci: kalau angka atau urutan lintasan berubah, naikin
// nomornya biar rekor lama nggak nyampur. Ganti nama/gambar ruas doang nggak perlu.
export const KUNCI_REKOR = 'pelari-kalcer:rekor:v1:lintasan-1'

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
