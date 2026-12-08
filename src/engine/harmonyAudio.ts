import { harmonySections } from './harmony.ts'
import { harmonyCueRanges } from './harmonyCueRanges.ts'
import { noteCueRanges } from './noteCueRanges.ts'
import { noteLabel } from './intervalGenerator.ts'
import { renderLesson, sampleRate, type Beat } from './listening.ts'

export type TrainingCue = '训练音高' | '训练音程' | '训练和弦'
type Segment = { cue?: string; trainingCue?: TrainingCue; phrases: number[][][]; noteNames?: Record<number, string> }

export function renderSegments(segments: Segment[], piano: Float32Array, voice: Float32Array, tempo: number, speakNotes = false) {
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

  function addCue([from, to]: [number, number]) {
    const clip = voice.subarray(from, to)
    cues.push({ offset: Math.round(beats.length * framesPerBeat), clip })
    // 语音单独占用整拍，琴声从下一拍进入。
    const cueBeats = Math.ceil((clip.length + sampleRate * .10) / framesPerBeat)
    for (let i = 0; i < cueBeats; i++) beats.push({ phrase: [0], index: 0, repeat: 1 })
  }

  for (const { cue, trainingCue, phrases, noteNames } of segments) {
    times.push(beats.length * 60 / tempo)
    if (trainingCue) addCue(noteCueRanges[trainingCue])
    if (cue) addCue(harmonyCueRanges[cue])
    for (const notes of phrases) {
      const phrase = notes.map(soundFor)
      notes.forEach((keys, index) => {
        const beat = { phrase, index, repeat: 1 }
        beats.push(beat)
        if (speakNotes && keys.length === 1) {
          const name = noteNames?.[keys[0]] ?? noteLabel(keys[0]).slice(0, -1)
          addCue(noteCueRanges[name])
          beats.push(beat)
        }
      })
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
