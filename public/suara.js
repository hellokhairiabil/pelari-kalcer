// Suara napas: desis pendek dari noise. Makin tipis napas, makin cepet dan keras.
export function irama(napas, ngebut) {
  if (napas <= 30) return { jeda: 0.42, keras: 0.5 }
  if (napas <= 60) return { jeda: 0.65, keras: 0.3 }
  return ngebut ? { jeda: 0.85, keras: 0.18 } : { jeda: 1.3, keras: 0.07 }
}

export function buatSuara() {
  let ctx, bahan
  let berikut = 0
  let tarik = false

  return {
    /** Panggil dari dalam klik, biar browser ngizinin bunyi. */
    nyala() {
      try {
        if (!ctx) {
          ctx = new AudioContext()
          bahan = ctx.createBuffer(1, Math.round(ctx.sampleRate / 2), ctx.sampleRate)
          const data = bahan.getChannelData(0)
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        }
        ctx.resume()
      } catch {
        ctx = undefined // HP tanpa audio: game tetep jalan
      }
    },
    diam() {
      ctx?.suspend()
    },
    napas({ napas, ngebut }) {
      if (ctx?.state !== 'running' || ctx.currentTime < berikut) return
      const { jeda, keras } = irama(napas, ngebut)
      const t = ctx.currentTime
      const lama = Math.min(jeda * 0.7, 0.4)
      berikut = t + jeda
      tarik = !tarik // tarik dan buang napas beda nada

      const desis = ctx.createBufferSource()
      const saring = ctx.createBiquadFilter()
      const volume = ctx.createGain()
      desis.buffer = bahan
      saring.type = 'bandpass'
      saring.frequency.value = tarik ? 1500 : 900
      volume.gain.setValueAtTime(0.001, t)
      volume.gain.exponentialRampToValueAtTime(keras, t + lama / 3)
      volume.gain.exponentialRampToValueAtTime(0.001, t + lama)
      desis.connect(saring).connect(volume).connect(ctx.destination)
      desis.start(t)
      desis.stop(t + lama)
    },
  }
}
