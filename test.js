import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RUAS, JARAK, LAJU, LANGKAH, KONDISI, ONGKOS_NGEBUT, kondisiDi, buatLari, formatWaktu, bacaRekor, catatRekor, KUNCI_REKOR,
  JENIS_GODAAN, AIR, BAPAK, FOTO, mukaFoto, gelar, tantangan } from './public/game.js'
import { irama } from './public/suara.js'

// Sumber acak yang bisa diulang, biar urutan dan posisi godaan sama tiap test.
const acakBenih = (benih) => {
  let x = 12345 + benih * 7919
  return () => (x = (x * 16807) % 2147483647) / 2147483647
}
const baru = (benih = 1) => buatLari({ acak: acakBenih(benih) })
// Buat ngetes mekanik dasar: tanpa godaan, biar nggak ikut keganggu.
const polos = () => {
  const g = baru()
  g.state.godaan.length = 0
  return g
}

// --- bot: tiap cara main = fungsi (state, kondisi) -> lagi nahan atau nggak
function main(bot, benih = 1) {
  const g = baru(benih)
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
  const g = polos()
  g.langkah(true)
  const a = g.state.napas
  assert.ok(Math.abs(a - (100 - ONGKOS_NGEBUT - KONDISI.lancar.boros * LANGKAH)) < 1e-9)
  g.langkah(true)
  assert.ok(Math.abs(a - g.state.napas - KONDISI.lancar.boros * LANGKAH) < 1e-9)
})

test('habis tumbang: berhenti, jalan, dan baru bisa ngebut lagi setelah jari diangkat', () => {
  const g = polos()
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
    const g = baru()
    for (let i = 0; i < hz * 30; i++) g.maju(1 / hz, i / hz < 8)
    return g.state
  }
  const a = jalan(60), b = jalan(120)
  assert.ok(Math.abs(a.jarak - b.jarak) < 3, `${a.jarak} vs ${b.jarak}`)
  assert.ok(Math.abs(a.napas - b.napas) < 1)
})

test('frame yang ketinggalan jauh dipotong, bukan dilompatin', () => {
  const g = polos()
  g.maju(30, false)
  assert.ok(g.state.waktu <= 0.1 * LAJU + LANGKAH)
})

test('finish berhenti di 5000 dan waktunya nggak nambah', () => {
  const g = polos()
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

// --- godaan
const garis = (g, jenis) => g.state.godaan.find((x) => x.jenis === jenis)
/** Lari santai sampai 5 m sebelum garis. */
function dekati(g, jenis) {
  const x = garis(g, jenis)
  while (g.state.jarak < x.jarak - 5) g.langkah(false)
  return x
}
function lewati(g, x, ditahan) {
  while (x.hasil === null) g.langkah(ditahan)
}

test('godaan: tiga macam, masing-masing sekali, di ruas lancar setelah start', () => {
  for (let benih = 1; benih <= 30; benih++) {
    const { godaan } = baru(benih).state
    assert.deepEqual(godaan.map((x) => x.jenis).sort(), [...JENIS_GODAAN].sort())
    assert.deepEqual(godaan.map((x) => Math.floor(x.jarak / RUAS)), [1, 4, 7])
    for (const x of godaan) assert.ok(x.jarak % RUAS >= 150 && x.jarak % RUAS < 350, x.jarak)
  }
})

test('godaan: urutan dan posisinya bisa beda tiap ronde', () => {
  const susunan = new Set(Array.from({ length: 30 }, (_, i) => baru(i + 1).state.godaan.map((x) => x.jenis).join()))
  assert.equal(susunan.size, 6)
  assert.notEqual(baru(1).state.godaan[0].jarak, baru(2).state.godaan[0].jarak)
})

test('air, lepas: napas nambah, tapi sebentar melambat dan nggak bisa ngebut', () => {
  const g = baru()
  const x = dekati(g, 'air')
  g.state.napas = 20
  lewati(g, x, false)
  assert.equal(x.hasil, 'lepas')
  assert.ok(Math.abs(g.state.napas - (20 + AIR.napas)) < 1, `${g.state.napas}`)
  const dari = g.state.jarak
  for (let i = 0; i < 60; i++) g.langkah(true)
  assert.equal(g.state.ngebut, false)
  assert.ok(Math.abs(g.state.jarak - dari - AIR.kecepatan) < 1)
  for (let i = 0; i < 20; i++) g.langkah(true)
  assert.equal(g.state.ngebut, true)
})

test('air, tahan: lewat aja, napas nggak nambah', () => {
  const g = baru()
  const x = dekati(g, 'air')
  g.state.napas = 40
  lewati(g, x, true)
  assert.equal(x.hasil, 'tahan')
  assert.ok(g.state.napas < 40)
  assert.equal(g.state.ngebut, true)
})

test('bapak-bapak, tahan: ngejar (lebih kenceng, lebih boros) sampai jari diangkat', () => {
  const g = baru()
  lewati(g, dekati(g, 'bapak'), true)
  const a = { ...g.state }
  g.langkah(true)
  assert.ok(Math.abs(g.state.jarak - a.jarak - KONDISI.lancar.tahan * BAPAK.kencang * LANGKAH) < 1e-9)
  assert.ok(Math.abs(a.napas - g.state.napas - KONDISI.lancar.boros * BAPAK.boros * LANGKAH) < 1e-9)
  g.langkah(false)
  g.langkah(true)
  const b = g.state.napas
  g.langkah(true)
  assert.ok(Math.abs(b - g.state.napas - KONDISI.lancar.boros * LANGKAH) < 1e-9)
})

test('bapak-bapak: ngejarnya cuma 3 detik', () => {
  const g = baru()
  lewati(g, dekati(g, 'bapak'), true)
  for (let i = 0; i < BAPAK.lama * 60 + 2; i++) g.langkah(true)
  const a = g.state.napas, kondisi = kondisiDi(g.state.jarak)
  g.langkah(true)
  assert.ok(Math.abs(a - g.state.napas - KONDISI[kondisi].boros * LANGKAH) < 1e-9)
})

test('fotografer: gaya makan napas, santai nggak; fotonya nyimpen kondisi pas itu', () => {
  const gaya = baru()
  let x = dekati(gaya, 'foto')
  gaya.state.napas = 50
  lewati(gaya, x, true)
  assert.ok(gaya.state.napas < 50 - FOTO.napas)
  assert.equal(mukaFoto(gaya.state.foto), 'gaya')

  const santai = baru()
  x = dekati(santai, 'foto')
  santai.state.napas = 20
  lewati(santai, x, false)
  assert.ok(santai.state.napas >= 20)
  assert.equal(mukaFoto(santai.state.foto), 'ngos')
})

test('lagi tumbang lewat meja air: ikut minum, langsung bangun, ngebutnya nunggu abis minum', () => {
  const g = baru()
  const x = dekati(g, 'air')
  Object.assign(g.state, { tumbang: true, diam: 0, napas: 5 })
  lewati(g, x, false)
  assert.ok(g.state.napas >= AIR.napas)
  g.langkah(false)
  g.langkah(true)
  assert.equal(g.state.tumbang, false)
  assert.equal(g.state.ngebut, false)
  for (let i = 0; i < AIR.lama * 60; i++) g.langkah(true)
  assert.equal(g.state.ngebut, true)
})

test('lagi tumbang dihitung lepas, dan kefoto apa adanya', () => {
  const g = baru()
  const x = dekati(g, 'foto')
  Object.assign(g.state, { tumbang: true, diam: 0, napas: 5 })
  lewati(g, x, true)
  assert.equal(x.hasil, 'lepas')
  assert.equal(mukaFoto(g.state.foto), 'tumbang')
})

test('godaan cuma ngaruh dikit: hoki urutan lebih kecil dari beda cara main', () => {
  const semua = Array.from({ length: 60 }, (_, i) => main(bacaLintasan(), i + 1).waktu)
  const hoki = Math.max(...semua) - Math.min(...semua)
  const skill = cuekMedian() - waktu(bacaLintasan)
  assert.ok(hoki < skill, `hoki ${hoki.toFixed(1)} dtk vs skill ${skill.toFixed(1)} dtk`)
})

// --- kartu finish
const pilih = (air, bapak) => [{ jenis: 'air', hasil: air }, { jenis: 'bapak', hasil: bapak }, { jenis: 'foto', hasil: 'lepas' }]
const tamat = (beda) => ({ jumlahTumbang: 0, napas: 0, foto: { gaya: false, napas: 80, tumbang: false }, godaan: pilih('tahan', 'tahan'), ...beda })

test('gelar: satu, dari kejadian paling heboh', () => {
  assert.equal(gelar(tamat({ jumlahTumbang: 1 })), 'Korban gengsi')
  assert.equal(gelar(tamat({ jumlahTumbang: 1, godaan: pilih('tahan', 'lepas') })), 'Raja tumbang')
  assert.equal(gelar(tamat({ foto: { gaya: false, napas: 10, tumbang: false } })), 'Foto aib')
  assert.equal(gelar(tamat({ godaan: pilih('tahan', 'lepas') })), 'Kalah sama bapak-bapak')
  assert.equal(gelar(tamat({ foto: { gaya: true, napas: 80, tumbang: false } })), 'Model dadakan')
  assert.equal(gelar(tamat({ godaan: pilih('lepas', 'tahan') })), 'Anak hidrasi')
  assert.equal(gelar(tamat({})), 'Anti disalip')
})

test('tantangan: satu, sesuai cara main barusan', () => {
  assert.match(tantangan(tamat({ jumlahTumbang: 2, napas: 50 }), 100), /tanpa tumbang/)
  assert.match(tantangan(tamat({ napas: 24 }), 100), /sisa 24%/)
  assert.equal(tantangan(tamat({ napas: 5 }), 90 * LAJU), 'Tantangan: tembus di bawah 29:30.')
})

test('suara napas: makin tipis napasnya, makin cepet dan keras', () => {
  const urut = [irama(90, false), irama(90, true), irama(50, true), irama(20, true)]
  for (let i = 1; i < urut.length; i++) {
    assert.ok(urut[i].jeda < urut[i - 1].jeda)
    assert.ok(urut[i].keras > urut[i - 1].keras)
  }
})
