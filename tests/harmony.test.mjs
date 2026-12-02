import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { harmonySections } from '../src/engine/harmony.ts'
import { harmonyCueRanges } from '../src/engine/harmonyCueRanges.ts'
import { renderHarmony } from '../src/engine/harmonyAudio.ts'
import { sampleRate } from '../src/engine/listening.ts'

const [intervals, chords, inversions, progressions] = harmonySections.map(section => section.examples)

test('每组先播对应报幕，再按拍播放钢琴；章节跳转定位到实际音轨', () => {
  function samples(file) {
    const wav = readFileSync(new URL('../src/engine/' + file, import.meta.url))
    const stride = wav.readUInt32LE(24) / sampleRate
    assert.ok(Number.isInteger(stride) && stride >= 1)
    const data = wav.indexOf('data') + 8
    const input = new Int16Array(wav.buffer, wav.byteOffset + data, (wav.length - data) / 2)
    return Float32Array.from({ length: input.length / stride }, (_, i) => input[i * stride] / 32768)
  }
  const piano = samples('piano.wav'), voices = samples('harmony-cues.wav')
  for (const tempo of [48, 72, 140]) {
    const { wav, markers } = renderHarmony(piano, voices, tempo)
    const pcm = new Int16Array(wav, 44)
    let beat = 0
    let index = 0
    const frame = () => Math.round(beat * sampleRate * 60 / tempo)
    harmonySections.forEach(({ examples }, section) => examples.forEach(({ label, beats }, example) => {
      assert.deepEqual(markers[index++], { section, example, time: beat * 60 / tempo })
      const [from, to] = harmonyCueRanges[label.split(' · ')[0]]
      assert.ok(to > from && to <= voices.length)
      const start = frame()
      for (let i = from; i < to; i += 61) assert.equal(pcm[start + i - from], Math.round(voices[i] * 32767) || 0)
      beat += Math.ceil((to - from + sampleRate * .1) / (sampleRate * 60 / tempo))
      for (const chord of beats) {
        for (const offset of [1200, 1700, 2000]) {
          const expected = chord.reduce((sum, note) => sum + piano[(note - 48) * sampleRate / 2 + offset], 0) / chord.length
          assert.ok(Math.abs(pcm[frame() + offset] - expected * .85 * 32767) < 1)
        }
        beat++
      }
    }))
    assert.equal(markers.length, index)
    assert.equal(pcm.length, frame())
  }
})

test('每个起音完整覆盖同度至八度，同一音程可以顺听、反听、合听', () => {
  const distances = new Map()
  for (const { beats } of intervals) {
    const [[root], [top]] = beats
    const together = [...new Set([root, top])]
    assert.deepEqual(beats, [[root], [top], [top], [root], together, together])
    if (!distances.has(root)) distances.set(root, [])
    distances.get(root).push(top - root)
  }
  assert.ok(distances.size >= 2)
  for (const row of distances.values()) {
    assert.deepEqual(row.sort((a, b) => a - b), Array.from({ length: 13 }, (_, i) => i))
  }
})

test('和弦标签与实际结构相符，齐奏后逐音分解再合起', () => {
  const formulas = {
    大三和弦: [0, 4, 7], 小三和弦: [0, 3, 7], 减三和弦: [0, 3, 6], 增三和弦: [0, 4, 8],
    大七和弦: [0, 4, 7, 11], 属七和弦: [0, 4, 7, 10], 小七和弦: [0, 3, 7, 10],
  }
  for (const { label, beats } of chords) {
    const [chord] = beats
    assert.deepEqual(chord.map(note => note - chord[0]), formulas[label.split(' · ')[0]])
    assert.deepEqual(beats, [chord, ...chord.map(note => [note]), chord])
  }
})

test('各次转位使用相同组成音，低音分别是根音、三音和五音', () => {
  for (const { label, beats } of inversions) {
    const [original, voiced, bass, repeat] = beats
    const index = ['原位', '第一转位', '第二转位'].indexOf(label.split(' · ')[0])
    assert.deepEqual(bass, [original[index]])
    assert.equal(voiced[0], Math.min(...voiced))
    assert.deepEqual(voiced.map(note => note % 12).sort(), original.map(note => note % 12).sort())
    assert.deepEqual(bass, [voiced[0]])
    assert.deepEqual(repeat, voiced)
  }
})

test('不同调中的进行对应相同级数，独奏根音后回到原来的和声', () => {
  for (const { label, beats } of progressions) {
    const [pattern, key] = label.split(' · ')
    const tonic = { 'C 大调': 0, 'G 大调': 7 }[key]
    const chords = beats.slice(0, 4)
    const roots = chords.map(chord => chord[0])
    assert.deepEqual(roots.map(note => (note - tonic + 12) % 12),
      { 'I–V–vi–IV': [0, 7, 9, 5], 'I–IV–V–I': [0, 5, 7, 0] }[pattern])
    for (const [index, chord] of chords.entries()) {
      const pitchClasses = [...new Set(chord.map(note => (note - chord[0]) % 12))].sort((a, b) => a - b)
      assert.deepEqual(pitchClasses, pattern.split('–')[index] === 'vi' ? [0, 3, 7] : [0, 4, 7])
    }
    assert.deepEqual(beats, [...chords, ...roots.map(bass => [bass]), ...chords])
  }
})
