// Layar, input tahan/lepas, dan gambar. Aturan mainnya di game.js.
import { RUAS, LINTASAN, JARAK, buatLari, medanDi, formatWaktu, bacaRekor, catatRekor } from './game.js'

const $ = (s) => document.querySelector(s)
const PX = 0.75 // px per meter
const NAIK = 110 // tinggi satu tanjakan, px
const PELARI = { x: 120, y: 270 }

const TINGGI = LINTASAN.reduce((t, m) => [...t, t.at(-1) + (m === 'tanjakan' ? 1 : m === 'turunan' ? -1 : 0)], [0])
function tinggiDi(jarak) {
  const i = Math.min(Math.max(Math.floor(jarak / RUAS), 0), LINTASAN.length - 1)
  const f = Math.min(Math.max(jarak / RUAS - i, 0), 1)
  return TINGGI[i] + (TINGGI[i + 1] - TINGGI[i]) * f
}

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

// ---- gambar lintasan (sekali aja)
const titik = TINGGI.map((h, i) => [i * RUAS * PX, -h * NAIK])
const ujung = titik.at(-1)
$('#tanah').setAttribute('d', `M-600 0 ${titik.map((p) => `L${p[0]} ${p[1]}`).join(' ')} L${ujung[0] + 800} ${ujung[1]} V1500 H-600 Z`)
$('#patok').innerHTML = [1, 2, 3, 4, 5].map((km) => {
  const x = km * 1000 * PX, y = -tinggiDi(km * 1000) * NAIK
  return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 100}"/><text x="${x}" y="${y - 108}">${km === 5 ? 'FINISH' : km + ' km'}</text>`
}).join('')
const profil = 'M' + TINGGI.map((h, i) => `${i * (300 / LINTASAN.length)} ${34 - h * 28}`).join(' L')
document.querySelectorAll('.profil').forEach((p) => p.setAttribute('d', profil))

const tulis = (el, teks) => { if (el.textContent !== teks) el.textContent = teks }
const NAMA = { datar: 'Datar', tanjakan: 'Tanjakan', turunan: 'Turunan' }
const ATURAN = { datar: 'tahan: ngebut', tanjakan: 'lepas: jalan kaki', turunan: 'lepas pun kenceng' }

// Telapak kaki nempel di tanah (ikut miring), badan yang condong.
function gambarPelari(s, medan, jongkok, jalan) {
  const miring = medan === 'tanjakan' ? NAIK / (RUAS * PX) : medan === 'turunan' ? -NAIK / (RUAS * PX) : 0
  const ayun = diam.matches || fase !== 'lari' ? 8 : Math.sin(s.jarak / 9) * (s.ngebut ? 18 : jalan ? 6 : 12)
  const condong = jongkok ? 65 : (s.ngebut ? 18 : 5) + (miring > 0 ? 8 : miring < 0 ? -6 : 0)
  const kaki = (lutut, telapak) => `M0 -26 L${lutut} -13 L${telapak} ${-telapak * miring}`
  $('#kaki').setAttribute('d', jongkok ? kaki(11, 4) + kaki(3, -8) : kaki(ayun, ayun - 4) + kaki(-ayun, -ayun - 6))
  $('#badan').setAttribute('transform', `rotate(${condong} 0 -26)`)
  // Bahu ikut muter sama badan; pas tumbang tangannya numpu di lutut.
  const bahu = [Math.sin((condong * Math.PI) / 180) * 24, -26 - Math.cos((condong * Math.PI) / 180) * 24]
  const tangan = jongkok ? [11, -14] : [bahu[0] + 4 - ayun * 0.8, bahu[1] + 17]
  $('#tangan').setAttribute('d', `M${bahu} L${tangan}`)
}

function gambar() {
  const s = lari.state
  const medan = medanDi(s.jarak)
  $('#kamera').setAttribute('transform', `translate(${PELARI.x - s.jarak * PX} ${PELARI.y + tinggiDi(s.jarak) * NAIK})`)
  $('#pelari').setAttribute('transform', `translate(${PELARI.x} ${PELARI.y})`)

  const jalan = s.tumbang && s.diam <= 0
  const jongkok = s.tumbang && s.diam > 0
  gambarPelari(s, medan, jongkok, jalan)

  tulis($('#jarak'), `${(Math.floor(s.jarak / 100) / 10).toFixed(1).replace('.', ',')} km`)
  tulis($('#waktu'), formatWaktu(s.waktu))
  $('#posisi').setAttribute('x', (s.jarak / JARAK) * 297)
  $('#napas span').style.width = `${s.napas}%`
  $('#napas').setAttribute('aria-valuenow', Math.round(s.napas))
  stage.classList.toggle('ngebut', s.ngebut)
  stage.classList.toggle('sedang', s.napas <= 60 && s.napas > 30)
  stage.classList.toggle('gawat', s.napas <= 30)

  tulis($('#medan'), `${NAMA[medan]} · ${ATURAN[medan]}`)
  const i = Math.floor(s.jarak / RUAS) + 1
  const sisa = i * RUAS - s.jarak
  const nanti = LINTASAN[i]
  tulis($('#depan'), nanti && nanti !== medan && sisa <= 300 ? `${NAMA[nanti]} ${Math.ceil(sisa / 50) * 50} m lagi` : '\u00a0')

  let kabar = ''
  if (jongkok) kabar = 'TUMBANG! Pegang lutut dulu'
  else if (s.tumbang) kabar = 'Jalan dulu…'
  else if (s.kunci && ditahan) kabar = 'Angkat jari dulu'
  else if (s.napas <= 25) kabar = 'Ngos-ngosan!'
  else if (medan === 'tanjakan' && s.jarak % RUAS < 150 && s.jarak < 1500) kabar = 'Nanjak! Lepas = jalan'
  tulis($('#kabar'), fase === 'lari' ? kabar : '')
}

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
  tampil('jeda')
}

function lanjut() {
  if (fase !== 'jeda') return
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
  tampil('selesai')
  stage.classList.remove('ngebut')
  tulis($('#kabar'), '')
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
for (const [id, aksi] of [['#mulai', mulai], ['#lanjut', lanjut], ['#ulang', mulai]]) {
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
gambar()
requestAnimationFrame(bingkai)
