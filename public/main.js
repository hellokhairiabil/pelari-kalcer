// Layar, input tahan/lepas, dan gambar. Aturan mainnya di game.js.
import { RUAS, LINTASAN, JARAK, TANDA_GODAAN, buatLari, kondisiDi, formatWaktu, bacaRekor, catatRekor, mukaFoto, gelar, tantangan } from './game.js'
import { buatSuara } from './suara.js'

const $ = (s) => document.querySelector(s)
const PX = 0.75 // px per meter
const PELARI = { x: 120, y: 270 }

const stage = $('#stage')
const diam = matchMedia('(prefers-reduced-motion: reduce)')
let simpanan
try { simpanan = window.localStorage } catch { simpanan = undefined }

let lari = buatLari()
let fase = 'mulai' // mulai | hitung | lari | jeda | selesai
let sebelumJeda = 'lari'
let jari = null
let ditahan = false
let pengatur = 0

// ---- gambar jalan (sekali aja)
const ujung = JARAK * PX + 800
$('#tanah').setAttribute('d', `M-600 0 H${ujung} V1500 H-600 Z`)
$('#marka').setAttribute('d', `M-600 34 H${ujung}`)
$('#patok').innerHTML = [1, 2, 3, 4, 5].map((km) => {
  const x = km * 1000 * PX
  return `<line x1="${x}" y1="0" x2="${x}" y2="-100"/><text x="${x}" y="-108">${km === 5 ? 'FINISH' : km + ' km'}</text>`
}).join('')

// Gedung di kejauhan.
$('#kota').innerHTML = Array.from({ length: 28 }, (_, i) => {
  const tinggi = 50 + ((i * 47) % 130)
  return `<rect x="${-240 + i * 64}" y="${-tinggi}" width="${40 + ((i * 13) % 20)}" height="${tinggi}"/>`
}).join('')

const figur = (id, x, kelas = '', skala = 1) => `<use href="#${id}" class="${kelas}" transform="translate(${x} 0) scale(${skala})"/>`
$('#ruas').innerHTML = LINTASAN.map((isi, i) => {
  const awal = i * RUAS
  if (isi === 'kerumunan') {
    const orang = Array.from({ length: 16 }, (_, k) =>
      figur('orang', awal * PX + 8 + k * 23 + ((k * 37) % 11), `warga w${k % 3}`, 0.75 + ((k * 53) % 30) / 100))
    orang.splice(12, 0, figur('sepeda', awal * PX + 262, 'sepeda'))
    orang.splice(5, 0, figur('gerobak', awal * PX + 118, 'gerobak'))
    return `<g class="kerumunan">${orang.join('')}</g>`
  }
  if (isi === 'rombongan') {
    const pacer = [-36, 40, 74].map((x) => figur('pacer', x)).join('')
    return `<g class="rombongan" data-awal="${awal}">${pacer}<g class="balon"><path d="M74 -74V-108"/><circle cx="74" cy="-119" r="11"/></g></g>`
  }
  return ''
}).join('')
const rombongan = [...document.querySelectorAll('.rombongan')]

// ---- muka: dipake di kepala pelari dan di foto kartu (koordinatnya ngikut kepala pelari)
const mata = '<circle class="isi" cx="5" cy="-73" r="1.9"/><circle class="isi" cx="12" cy="-73" r="1.9"/>'
const keringat = (x, y) => `<path class="keringat" d="M${x} ${y}q4 6 0 8q-4 -2 0 -8z"/>`
const MUKA = {
  segar: `${mata}<path d="M4 -66q4.5 5 9 0"/>`,
  capek: `<path d="M3 -73h4M10 -73h4M5 -63h8"/>${keringat(-7, -80)}`,
  ngos: `<path d="M3 -76l4 3-4 3M15 -76l-4 3 4 3"/><ellipse class="isi" cx="10" cy="-63" rx="3.5" ry="4.5"/>${keringat(-7, -80)}${keringat(19, -76)}`,
  gaya: '<path class="isi" d="M0 -77h8v4q-4 4-8 0zM10 -77h8v4q-4 4-8 0z"/><path d="M8 -76h2"/><path class="isi" d="M3 -67q6 9 12 0z"/>',
  tumbang: '<path d="M3 -76l5 5M8 -76l-5 5M10 -76l5 5M15 -76l-5 5M4 -63q2.5 -3 5 0t5 0"/>',
}
$('#muka').innerHTML = Object.entries(MUKA).map(([nama, isi]) => `<g class="muka ${nama}">${isi}</g>`).join('')

// ---- godaan: posisinya diacak tiap ronde, jadi digambar ulang tiap mulai
const TANDA = { air: 'Meja air di depan!', foto: 'Ada fotografer!', bapak: '“Permisi, Mas!”' }
const PILIHAN = { air: 'tahan: lewat · lepas: minum', foto: 'tahan: gaya · lepas: santai', bapak: 'tahan: bales · lepas: ikhlas' }
const AKIBAT = {
  air: { lepas: 'Glek! Seger', tahan: 'Dilewat. Gas terus' },
  foto: { tahan: 'Gaya dulu! Cekrek', lepas: 'Cekrek. Apa adanya' },
  bapak: { lepas: '“Mari, Mas.” Silakan, Pak', tahan: 'Kepancing! Boros napas' },
}
const CATATAN = {
  air: { lepas: 'Air: minum', tahan: 'Air: dilewat' },
  foto: { tahan: 'Foto: gaya', lepas: 'Foto: apa adanya' },
  bapak: { lepas: 'Bapak-bapak: diikhlasin', tahan: 'Bapak-bapak: dibales' },
}
const HABIS_GODAAN = 80 // meter: selama ini akibatnya masih ditampilin

function gambarGodaan() {
  $('#godaan').innerHTML = lari.state.godaan.map((g) => {
    const barang = {
      air: '<use href="#meja-air" class="meja-air" x="4"/>',
      // fotografernya berdiri agak di depan, ngadep pelari: jepretnya pas lewat garis
      foto: '<use href="#fotografer" class="fotografer" x="45"/><use href="#bintang" class="kilat" x="52" y="-60"/>',
      bapak: '', // bapaknya lari, bukan nempel di jalan
    }[g.jenis]
    return `<g class="godaan-${g.jenis}" transform="translate(${g.jarak * PX} 0)"><path class="garis" d="M0 3L-10 30"/>${barang}</g>`
  }).join('')
}

/** Bapak-bapak: nyusul dari belakang, terus nyalip (diikhlasin) atau ketinggalan (dibales). */
function gambarBapak(s) {
  const g = s.godaan.find((x) => x.jenis === 'bapak')
  const lewat = s.jarak - g.jarak // negatif = belum sampai garis
  // Ruang di belakang pelari sempit (~50 px), jadi dia mulainya udah deket.
  let jarakDariPelari = -70 + 35 * Math.min(Math.max(1 + lewat / TANDA_GODAAN, 0), 1) // meter
  if (lewat > 0) jarakDariPelari += g.hasil === 'tahan' ? -lewat * 0.6 : lewat * 2
  const x = PELARI.x + jarakDariPelari * PX
  const ada = lewat >= -TANDA_GODAAN && x > -40 && x < 430
  $('#bapak').setAttribute('display', ada ? 'inline' : 'none')
  if (!ada) return
  $('#bapak').setAttribute('transform', `translate(${x} ${PELARI.y + 4})`)
  const a = ayunan(s.jarak, 11, 2.5)
  $('#kaki-bapak').setAttribute('d', `M0 -26 L${a} -13 L${a - 4} -4 M0 -26 L${-a} -13 L${-a - 6} -4`)
}

/** Start: yang lain langsung ngacir. Cuma tontonan, nggak ada aturannya. */
function gambarNgacir(s) {
  const ada = s.waktu < 6
  $('#ngacir').setAttribute('display', ada ? 'inline' : 'none')
  if (!ada) return
  ;[[20, 110], [-40, 96], [50, 100]].forEach(([awal, laju], i) => {
    const x = PELARI.x + (awal + laju * s.waktu - s.jarak) * PX
    document.querySelector(`#ngacir .n${i}`).setAttribute('transform', `translate(${x} ${PELARI.y - 2 + i * 3})`)
  })
}

// ---- peta kecil (atas layar dan layar awal): bentuk ikonnya beda, nggak cuma warnanya
const petak = 300 / LINTASAN.length
const peta = LINTASAN.map((isi, i) => {
  const x = i * petak
  if (isi === 'kerumunan') {
    const orang = [6, 15, 24].map((d) => `<circle cx="${x + d}" cy="15" r="3.5"/><rect x="${x + d - 3}" y="20" width="6" height="11" rx="2"/>`)
    return `<g class="peta-kerumunan">${orang.join('')}</g>`
  }
  if (isi === 'rombongan') return `<path class="peta-rombongan" d="M${x + 6} 15l7 8-7 8M${x + 17} 15l7 8-7 8"/>`
  return ''
}).join('')
document.querySelectorAll('.isi-peta').forEach((g) => (g.innerHTML = `<path class="jalan-peta" d="M0 36H300"/>${peta}`))

const tulis = (el, teks) => { if (el.textContent !== teks) el.textContent = teks }
const NAMA = { lancar: 'Jalan lancar', kerumunan: 'Kerumunan', rombongan: 'Rombongan' }
const ATURAN = { lancar: 'tahan: ngebut', kerumunan: 'lepas: jalan kaki', rombongan: 'lepas pun kenceng' }

const ayunan = (jarak, lebar, geser = 0) => (diam.matches || fase !== 'lari' ? 8 : Math.sin(jarak / 9 + geser) * lebar)

function gambarPelari(s, jongkok, jalan, pose) {
  const ayun = ayunan(s.jarak, s.ngebut ? 18 : jalan ? 6 : 12)
  const condong = jongkok ? 65 : s.ngebut ? 18 : 5
  const kaki = (lutut, telapak) => `M0 -26 L${lutut} -13 L${telapak} 0`
  $('#kaki').setAttribute('d', jongkok ? kaki(11, 4) + kaki(3, -8) : kaki(ayun, ayun - 4) + kaki(-ayun, -ayun - 6))
  $('#badan').setAttribute('transform', `rotate(${condong} 0 -26)`)
  // Bahu ikut muter sama badan; pas tumbang tangannya numpu di lutut.
  const bahu = [Math.sin((condong * Math.PI) / 180) * 24, -26 - Math.cos((condong * Math.PI) / 180) * 24]
  const minum = s.minum > 0 && !s.tumbang
  $('#gelas').setAttribute('display', minum ? 'inline' : 'none')
  const tangan = jongkok ? [11, -14]
    : minum ? [bahu[0] + 14, bahu[1] - 6]
    : pose ? [bahu[0] + 24, bahu[1] - 2]
    : [bahu[0] + 4 - ayun * 0.8, bahu[1] + 17]
  const jariV = pose && !jongkok && !minum ? ` M${tangan} l2 -11 M${tangan} l10 -7` : ''
  $('#tangan').setAttribute('d', `M${bahu} L${tangan}${jariV}`)
}

// Rombongan nunggu di awal ruasnya, ikut lari bareng selama di situ, ketinggalan di ujungnya.
function gambarRombongan(s) {
  for (const grup of rombongan) {
    const awal = Number(grup.dataset.awal)
    grup.setAttribute('transform', `translate(${Math.min(Math.max(s.jarak, awal), awal + RUAS) * PX} 0)`)
  }
  const a = ayunan(s.jarak, 13, 1.5)
  $('#kaki-pacer').setAttribute('d', `M0 -28 L${a} -14 L${a - 4} 0 M0 -28 L${-a} -14 L${-a - 6} 0`)
}

function gambar() {
  const s = lari.state
  const kondisi = kondisiDi(s.jarak)
  $('#kamera').setAttribute('transform', `translate(${PELARI.x - s.jarak * PX} ${PELARI.y})`)
  $('#kota').setAttribute('transform', `translate(${PELARI.x - (diam.matches ? 0 : s.jarak * PX * 0.25)} ${PELARI.y})`)
  $('#pelari').setAttribute('transform', `translate(${PELARI.x} ${PELARI.y})`)

  const jongkok = s.tumbang && s.diam > 0
  const jalan = s.tumbang ? !jongkok : kondisi === 'kerumunan' && !s.ngebut
  // Godaan yang lagi di layar: dari tandanya muncul sampai akibatnya abis ditampilin.
  const godaan = s.godaan.find((g) => s.jarak >= g.jarak - TANDA_GODAAN && s.jarak < g.jarak + HABIS_GODAAN)
  const pose = godaan?.jenis === 'foto' && godaan.hasil === 'tahan'
  stage.dataset.muka = s.tumbang ? 'tumbang' : pose ? 'gaya' : mukaFoto({ napas: s.napas })
  gambarPelari(s, jongkok, jalan, pose)
  gambarRombongan(s)
  gambarBapak(s)
  gambarNgacir(s)
  const kilat = document.querySelector('.kilat')
  kilat?.classList.toggle('nyala', godaan?.jenis === 'foto' && godaan.hasil !== null)

  tulis($('#jarak'), `${(Math.floor(s.jarak / 100) / 10).toFixed(1).replace('.', ',')} km`)
  tulis($('#waktu'), formatWaktu(s.waktu))
  $('#posisi').setAttribute('x', (s.jarak / JARAK) * 297)
  $('#napas span').style.width = `${s.napas}%`
  $('#napas').setAttribute('aria-valuenow', Math.round(s.napas))
  stage.classList.toggle('ngebut', s.ngebut)
  stage.classList.toggle('tumbang', s.tumbang)
  stage.classList.toggle('sedang', s.napas <= 60 && s.napas > 30)
  stage.classList.toggle('gawat', s.napas <= 30)

  tulis($('#kondisi'), `${NAMA[kondisi]} · ${ATURAN[kondisi]}`)
  const i = Math.floor(s.jarak / RUAS) + 1
  const sisa = i * RUAS - s.jarak
  const nanti = LINTASAN[i]
  const aba = nanti && nanti !== kondisi && sisa <= 300 ? `${NAMA[nanti]} ${Math.ceil(sisa / 50) * 50} m lagi` : '\u00a0'
  tulis($('#depan'), aba)

  // Petunjuk cuma di kerumunan dan rombongan yang pertama.
  const baruMasuk = s.jarak % RUAS < 150
  let kabar = ''
  if (jongkok) kabar = 'TUMBANG! Pegang lutut dulu'
  else if (s.tumbang) kabar = 'Jalan dulu…'
  else if (s.kunci && ditahan) kabar = 'Angkat jari dulu'
  else if (s.kejar > 0) kabar = AKIBAT.bapak.tahan
  else if (godaan) kabar = godaan.hasil ? AKIBAT[godaan.jenis][godaan.hasil] : TANDA[godaan.jenis]
  else if (s.napas <= 25) kabar = 'Ngos-ngosan!'
  else if (kondisi === 'kerumunan' && baruMasuk && s.jarak < 1500) kabar = 'Rame! Lepas = jalan kaki'
  else if (kondisi === 'rombongan' && baruMasuk && s.jarak < 2000) kabar = 'Nebeng! Lepas pun kenceng'
  else if (s.waktu < 4) kabar = 'Semua ngacir! Ikutan?'
  tulis($('#kabar'), fase === 'lari' ? kabar : '')
  // Pilihannya cuma selama masih bisa milih: sebelum garis, dan nggak lagi tumbang.
  tulis($('#pilihan'), fase === 'lari' && !s.tumbang && godaan && godaan.hasil === null ? PILIHAN[godaan.jenis] : '')
}

// ---- suara napas
const KUNCI_SUARA = 'pelari-kalcer:suara'
const suara = buatSuara()
let bunyi = true
try { bunyi = simpanan?.getItem(KUNCI_SUARA) !== 'mati' } catch { /* simpanan diblokir */ }
const tulisSuara = () => tulis($('#suara'), `Suara: ${bunyi ? 'nyala' : 'mati'}`)
function gantiSuara() {
  bunyi = !bunyi
  try { simpanan?.setItem(KUNCI_SUARA, bunyi ? 'nyala' : 'mati') } catch { /* nggak kesimpen */ }
  tulisSuara()
}
tulisSuara()

// ---- alur layar
function tampil(nama) {
  document.querySelectorAll('.layar').forEach((l) => (l.hidden = l.id !== `layar-${nama}`))
}

function hitungMundur() {
  fase = 'hitung'
  let n = 3
  const el = $('#hitung')
  el.textContent = n
  el.hidden = false
  const tik = () => {
    if (--n === 0) {
      el.hidden = true
      fase = 'lari'
      return
    }
    el.textContent = n
    pengatur = setTimeout(tik, 700)
  }
  pengatur = setTimeout(tik, 700)
}

function mulai() {
  if (fase !== 'mulai' && fase !== 'selesai') return
  lari = buatLari()
  gambarGodaan()
  if (bunyi) suara.nyala()
  tampil(null)
  hitungMundur()
  gambar()
}

function jeda() {
  if (fase !== 'hitung' && fase !== 'lari') return
  sebelumJeda = fase
  fase = 'jeda'
  jari = null
  ditahan = false
  clearTimeout(pengatur)
  $('#hitung').hidden = true
  suara.diam()
  tampil('jeda')
}

function lanjut() {
  if (fase !== 'jeda') return
  if (bunyi) suara.nyala()
  tampil(null)
  if (sebelumJeda === 'hitung') hitungMundur()
  else fase = 'lari'
}

function tamat() {
  fase = 'selesai'
  jari = null
  ditahan = false
  const s = lari.state
  const r = catatRekor(simpanan, s.waktu)
  tulis($('#hasil-waktu'), formatWaktu(s.waktu))
  tulis($('#hasil-rekor'), r.baru ? (r.lama ? `Rekor baru! Sebelumnya ${formatWaktu(r.lama)}` : 'Rekor pertama lo.') : `Rekor lo ${formatWaktu(r.rekor)}`)
  tulis($('#hasil-tumbang'), s.jumlahTumbang ? `Tumbang ${s.jumlahTumbang}×` : 'Nggak tumbang sama sekali.')
  const muka = mukaFoto(s.foto)
  const lokasiFoto = s.godaan.find((g) => g.jenis === 'foto').jarak
  $('#foto').setAttribute('data-muka', muka)
  $('#foto-muka').innerHTML = MUKA[muka]
  tulis($('#foto-ket'), `km ${(lokasiFoto / 1000).toFixed(1).replace('.', ',')}`)
  tulis($('#hasil-gelar'), gelar(s))
  tulis($('#hasil-catatan'), s.godaan.map((g) => CATATAN[g.jenis][g.hasil]).join(' · '))
  tulis($('#hasil-tantangan'), tantangan(s, r.rekor))
  suara.diam()
  tampil('selesai')
  stage.classList.remove('ngebut')
  tulis($('#kabar'), '')
  tulis($('#pilihan'), '')
  // Jeda bentar biar jari yang baru diangkat nggak langsung mencet tombol.
  const ulang = $('#ulang')
  ulang.disabled = true
  setTimeout(() => (ulang.disabled = false), 600)
}

// ---- input: cuma satu jari yang dihitung
stage.addEventListener('pointerdown', (e) => {
  if ((fase !== 'hitung' && fase !== 'lari') || jari !== null || e.button > 0) return
  e.preventDefault()
  jari = e.pointerId
  ditahan = true
  try { stage.setPointerCapture(e.pointerId) } catch { /* pointer udah nggak ada */ }
})
const lepas = (e) => {
  if (e.pointerId !== jari) return
  jari = null
  ditahan = false
}
for (const nama of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(nama, lepas)
stage.addEventListener('contextmenu', (e) => e.preventDefault())

// Chrome bisa nembakin "click" ke tombol yang baru muncul di bawah jari, walau pencetannya
// mulai di tempat lain (misal jari yang abis nahan lari). Jadi tombol cuma nerima pencetan
// yang mulai di tombol itu, atau dari keyboard (detail 0).
let awalPencet = null
document.addEventListener('pointerdown', (e) => (awalPencet = e.target), true)
for (const [id, aksi] of [['#mulai', mulai], ['#suara', gantiSuara], ['#lanjut', lanjut], ['#ulang', mulai]]) {
  const tombol = $(id)
  tombol.addEventListener('click', (e) => (e.detail === 0 || awalPencet === tombol) && aksi())
}

document.addEventListener('visibilitychange', () => document.hidden && jeda())
addEventListener('blur', jeda)
addEventListener('pagehide', jeda)

const rekor = bacaRekor(simpanan)
tulis($('#rekor-awal'), rekor ? `Rekor lo: ${formatWaktu(rekor)}` : '')

let terakhir = 0
function bingkai(t) {
  const dt = terakhir ? (t - terakhir) / 1000 : 0
  terakhir = t
  if (fase === 'lari') {
    const tadi = lari.state.jumlahTumbang
    lari.maju(dt, ditahan)
    if (bunyi) suara.napas(lari.state)
    if (lari.state.jumlahTumbang > tadi) {
      try { navigator.vibrate?.(250) } catch { /* nggak semua HP bisa getar */ }
      stage.classList.remove('goyang')
      void stage.offsetWidth
      stage.classList.add('goyang')
    }
    gambar()
    if (lari.state.selesai) tamat()
  }
  requestAnimationFrame(bingkai)
}
gambarGodaan()
gambar()
requestAnimationFrame(bingkai)
