import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JARAK, LAJU, LANGKAH, KONDISI, ONGKOS_NGEBUT, kondisiDi, buatLari, formatWaktu, bacaRekor, catatRekor, KUNCI_REKOR } from './public/game.js'

// --- bot: tiap cara main = fungsi (state, kondisi) -> lagi nahan atau nggak
function main(bot) {
  const g = buatLari()
  while (!g.state.selesai && g.state.waktu < 600) g.langkah(bot(g.state, kondisiDi(g.state.jarak)))
  return g.state
}
const nahanTerus = () => () => true
const lepasTerus = () => () => false
const spam = (periode, porsi) => () => (s) => s.waktu % periode < porsi * periode
const histeresis = (atas, bawah) => {
  let on = false
  return (n) => {
    if (n >= atas) on = true
    if (n <= bawah) on = false
    return on
  }
}
// Sprint penutup: begitu napas cukup sampai finish, tahan terus.
const penutup = () => {
  let on = false
  return (s) => (on ||= JARAK - s.jarak <= (Math.max(s.napas - ONGKOS_NGEBUT, 0) / KONDISI.lancar.boros) * KONDISI.lancar.tahan)
}
const cuek = (atas, bawah) => () => {
  const h = histeresis(atas, bawah), p = penutup()
  return (s) => p(s) || h(s.napas)
}
const bacaLintasan = () => {
  const lancar = histeresis(80, 40), rame = histeresis(15, 5), p = penutup()
  return (s, kondisi) => {
    if (p(s)) return true
    if (kondisi === 'rombongan') return false
    return kondisi === 'kerumunan' ? rame(s.napas) : lancar(s.napas)
  }
}
const startKekencengan = () => {
  const lanjut = bacaLintasan()
  let tumbang = false
  return (s, kondisi) => {
    tumbang ||= s.jumlahTumbang > 0
    return tumbang ? lanjut(s, kondisi) : true
  }
}
const waktu = (buatBot) => main(buatBot()).waktu
const cuekMedian = () => {
  const semua = []
  for (let a = 30; a <= 100; a += 10) for (let b = 0; b < a; b += 10) semua.push(waktu(cuek(a, b)))
  return semua.sort((x, y) => x - y)[semua.length >> 1]
}

test('nahan terus: tumbang, dan jauh lebih lambat dari yang baca lintasan', () => {
  const s = main(nahanTerus())
  assert.ok(s.jumlahTumbang >= 1)
  assert.ok(s.waktu > waktu(bacaLintasan) * 1.2)
})

test('lepas terus: tetap finish, tapi lambat', () => {
  const s = main(lepasTerus())
  assert.ok(s.selesai)
  assert.equal(s.jumlahTumbang, 0)
  assert.ok(s.waktu > waktu(bacaLintasan) * 1.2)
})

test('baca lintasan ngalahin yang cuek sama kerumunan, minimal 4%', () => {
  assert.ok(waktu(bacaLintasan) < cuekMedian() * 0.96, `${waktu(bacaLintasan)} vs ${cuekMedian()}`)
})

test('start kekencengan ada akibatnya', () => {
  assert.ok(waktu(startKekencengan) > waktu(bacaLintasan) + 3)
})

test('spam nggak untung: ritme cepet selalu kalah sama ritme santai dengan porsi sama', () => {
  for (const porsi of [0.3, 0.5]) {
    assert.ok(waktu(spam(0.2, porsi)) > waktu(spam(6, porsi)), `porsi ${porsi}`)
  }
  for (const periode of [0.2, 0.5, 1]) assert.ok(waktu(spam(periode, 0.3)) > waktu(bacaLintasan))
})

test('satu ronde yang lumayan sekitar 90 detik', () => {
  const detik = waktu(bacaLintasan) / LAJU
  assert.ok(detik > 75 && detik < 100, `${detik}`)
})

test('tiap mulai ngebut ada ongkosnya, sekali per pencetan', () => {
  const g = buatLari()
  g.langkah(true)
  const a = g.state.napas
  assert.ok(Math.abs(a - (100 - ONGKOS_NGEBUT - KONDISI.lancar.boros * LANGKAH)) < 1e-9)
  g.langkah(true)
  assert.ok(Math.abs(a - g.state.napas - KONDISI.lancar.boros * LANGKAH) < 1e-9)
})

test('habis tumbang: berhenti, jalan, dan baru bisa ngebut lagi setelah jari diangkat', () => {
  const g = buatLari()
  while (!g.state.tumbang) g.langkah(true)
  const posisi = g.state.jarak
  for (let i = 0; i < 60; i++) g.langkah(true)
  assert.equal(g.state.jarak, posisi) // pegang lutut
  while (g.state.tumbang) g.langkah(true)
  g.langkah(true)
  assert.equal(g.state.ngebut, false) // jari masih nempel
  g.langkah(false)
  g.langkah(true)
  assert.equal(g.state.ngebut, true)
})

test('di kerumunan, lepas berarti jalan kaki (jauh lebih pelan)', () => {
  assert.ok(KONDISI.kerumunan.lepas < KONDISI.lancar.lepas / 2)
})

test('nebeng rombongan: lepas pun lebih kenceng dari ngebut sendirian', () => {
  assert.ok(KONDISI.rombongan.lepas > KONDISI.lancar.tahan)
})

test('isi lintasan: lancar di start, kerumunan di 1000 m, rombongan di 1500 m dan di finish', () => {
  assert.equal(kondisiDi(0), 'lancar')
  assert.equal(kondisiDi(1000), 'kerumunan')
  assert.equal(kondisiDi(1500), 'rombongan')
  assert.equal(kondisiDi(JARAK), 'rombongan')
})

test('layar 60 Hz dan 120 Hz hasilnya sama', () => {
  const jalan = (hz) => {
    const g = buatLari()
    for (let i = 0; i < hz * 30; i++) g.maju(1 / hz, i / hz < 8)
    return g.state
  }
  const a = jalan(60), b = jalan(120)
  assert.ok(Math.abs(a.jarak - b.jarak) < 3, `${a.jarak} vs ${b.jarak}`)
  assert.ok(Math.abs(a.napas - b.napas) < 1)
})

test('frame yang ketinggalan jauh dipotong, bukan dilompatin', () => {
  const g = buatLari()
  g.maju(30, false)
  assert.ok(g.state.waktu <= 0.1 * LAJU + LANGKAH)
})

test('finish berhenti di 5000 dan waktunya nggak nambah', () => {
  const g = buatLari()
  while (!g.state.selesai) g.langkah(false)
  const w = g.state.waktu
  g.langkah(true)
  assert.equal(g.state.jarak, JARAK)
  assert.equal(g.state.waktu, w)
})

test('format waktu: 90 detik main = 30:00', () => {
  assert.equal(formatWaktu(90 * LAJU), '30:00')
})

test('rekor: kesimpen kalau lebih cepet, aman kalau penyimpanan diblokir atau isinya ngaco', () => {
  const isi = new Map()
  const toko = { getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, v) }
  assert.deepEqual(catatRekor(toko, 100), { baru: true, lama: null, rekor: 100 })
  assert.deepEqual(catatRekor(toko, 110), { baru: false, lama: 100, rekor: 100 })
  assert.deepEqual(catatRekor(toko, 90), { baru: true, lama: 100, rekor: 90 })
  isi.set(KUNCI_REKOR, 'ngaco')
  assert.equal(bacaRekor(toko), null)
  const blokir = { getItem: () => { throw new Error('diblokir') }, setItem: () => { throw new Error('diblokir') } }
  assert.equal(catatRekor(blokir, 80).baru, true)
  assert.equal(catatRekor(undefined, 80).baru, true)
})
