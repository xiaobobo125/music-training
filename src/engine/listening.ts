export const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B', '高音 C']
export const semitones = [0, 2, 4, 5, 7, 9, 11, 12]
export const sampleRate = 22050
export const defaultTempo = 60

export type Beat = { phrase: number[]; index: number; repeat: number }

export function makeLesson(): Beat[] {
  const beats: Beat[] = []
  const scale = semitones.map((_, i) => i)
  for (let length = 1; length <= scale.length; length++) {
    const prefix = scale.slice(0, length)
    for (const last of scale) {
      const phrase = [...prefix, last]
      for (let repeat = 1; repeat <= 2; repeat++) {
        phrase.forEach((_, index) => beats.push({ phrase, index, repeat }))
      }
    }
  }
  return beats
}

// 把音符与节拍写进同一条音轨，交给系统媒体播放器连续播放。
export function renderLesson(beats: Beat[], piano: Float32Array[], tempo: number) {
  const framesPerBeat = sampleRate * 60 / tempo
  const count = Math.round(beats.length * framesPerBeat)
  const wav = new ArrayBuffer(44 + count * 2)
  const header = new DataView(wav)
  const tag = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) header.setUint8(offset + i, value.charCodeAt(i))
  }
  tag(0, 'RIFF')
  header.setUint32(4, wav.byteLength - 8, true)
  tag(8, 'WAVEfmt ')
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  tag(36, 'data')
  header.setUint32(40, count * 2, true)
  const pcm = new Int16Array(wav, 44)
  const clicks = [1200, 1600].map(hz => Float32Array.from({ length: Math.round(sampleRate * .025) }, (_, i) => {
    const t = i / sampleRate
    return .09 * Math.sin(2 * Math.PI * hz * t) * Math.exp(-210 * t)
  }))

  function writeBeat(beat: number, note: Float32Array, accent: boolean) {
    const start = Math.round(beat * framesPerBeat)
    const length = Math.min(note.length, Math.round((beat + 1) * framesPerBeat) - start)
    const click = clicks[Number(accent)]
    for (let i = 0; i < length; i++) {
      const release = Math.min(1, (length - i) / 110)
      const value = note[i] * .85 * release + (click[i] || 0)
      pcm[start + i] = Math.round(32767 * Math.max(-1, Math.min(1, value)))
    }
  }
  beats.forEach(({ phrase, index }, beat) => {
    writeBeat(beat, piano[phrase[index]], index === 0)
  })
  return wav
}
