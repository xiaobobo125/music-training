import { harmonySections } from './harmony.ts'
import { harmonyCueRanges } from './harmonyCueRanges.ts'
import { renderLesson, sampleRate, type Beat } from './listening.ts'

type Segment = { cue?: string; phrases: number[][][] }

export function renderSegments(segments: Segment[], piano: Float32Array, voice: Float32Array, tempo: number) {
  const beats: Beat[] = []
  const sounds = [new Float32Array(0)]
  const chords = new Map<string, number>()
  const times: number[] = []
  const cues: { offset: number; clip: Float32Array }[] = []
  const framesPerBeat = sampleRate * 60 / tempo

  function soundFor(notes: number[]) {
    const key = notes.join(',')
    const cached = chords.get(key)
    if (cached !== undefined) return cached
    const sampleLength = sampleRate / 2
    const mixed = new Float32Array(sampleLength)
    for (const note of notes) {
      const offset = (note - 48) * sampleLength
      for (let frame = 0; frame < sampleLength; frame++) mixed[frame] += piano[offset + frame] / notes.length
    }
    const id = sounds.push(mixed) - 1
    chords.set(key, id)
    return id
  }

  for (const { cue, phrases } of segments) {
    times.push(beats.length * 60 / tempo)
    if (cue) {
      const [from, to] = harmonyCueRanges[cue]
      const clip = voice.subarray(from, to)
      cues.push({ offset: Math.round(beats.length * framesPerBeat), clip })
      // 为整句报幕留足拍数，随后钢琴从整拍进入。
      const cueBeats = Math.ceil((clip.length + sampleRate * .10) / framesPerBeat)
      for (let i = 0; i < cueBeats; i++) beats.push({ phrase: [0], index: 0, repeat: 1 })
    }
    for (const notes of phrases) {
      const phrase = notes.map(soundFor)
      phrase.forEach((_, index) => beats.push({ phrase, index, repeat: 1 }))
    }
  }

  const wav = renderLesson(beats, sounds, tempo)
  const pcm = new Int16Array(wav, 44)
  for (const { offset, clip } of cues) {
    for (let i = 0; i < clip.length; i++) pcm[offset + i] = Math.round(clip[i] * 32767)
  }
  return { wav, times }
}

export function renderHarmony(piano: Float32Array, voice: Float32Array, tempo: number) {
  const segments = harmonySections.flatMap(({ examples }, section) =>
    examples.map(({ label, beats }, example) => ({ section, example, cue: label.split(' · ')[0], phrases: [beats] })))
  const { wav, times } = renderSegments(segments, piano, voice, tempo)
  return { wav, markers: segments.map(({ section, example }, i) => ({ section, example, time: times[i] })) }
}
