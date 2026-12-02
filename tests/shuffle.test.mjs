import test from 'node:test'
import assert from 'node:assert/strict'
import { makeShuffleRound, renderShuffle } from '../src/engine/shuffle.ts'
import { harmonySections } from '../src/engine/harmony.ts'
import { harmonyCueRanges } from '../src/engine/harmonyCueRanges.ts'
import { sampleRate, semitones } from '../src/engine/listening.ts'

test('每轮交替播放两种听音，四章各抽一个完整听例，固定音序保留相邻两组各两遍', () => {
  for (const random of [() => 0, () => .3, () => .99]) {
    for (const fixedFirst of [true, false]) {
      const round = makeShuffleRound(random, fixedFirst)
      const chapters = []
      const pairs = []
      assert.equal(round.length, 8)
      for (const [i, segment] of round.entries()) {
        if ((i % 2 === 0) === fixedFirst) {
          const [a, b, c, d] = segment.phrases
          assert.deepEqual(a, b)
          assert.deepEqual(c, d)
          assert.equal(a[0][0], 60)
          assert.deepEqual(a.slice(0, -1), c.slice(0, -1))
          const last = semitones.indexOf(a.at(-1)[0] - 60)
          assert.equal(c.at(-1)[0], 60 + semitones[last + 1])
          pairs.push(segment.label)
        } else {
          const section = harmonySections.find(section => segment.label.startsWith(section.title + ' · '))
          const original = section.examples.find(example => segment.label === section.title + ' · ' + example.label)
          assert.deepEqual(segment.phrases, [original.beats])
          assert.ok(harmonyCueRanges[segment.cue])
          chapters.push(section.title)
        }
      }
      assert.equal(new Set(pairs).size, 4)
      assert.deepEqual(chapters.sort(), harmonySections.map(section => section.title).sort())
    }
  }
  assert.notDeepEqual(makeShuffleRound(() => .2, true), makeShuffleRound(() => .8, true))
})

test('随机音轨按乐谱整拍衔接，报幕和每个乐句首拍重音保留', t => {
  const random = () => .23
  t.mock.method(Math, 'random', random)
  const round = makeShuffleRound(random, false)
  const piano = new Float32Array(37 * sampleRate / 2)
  for (let i = 0; i < 37; i++) piano.fill((i + 1) / 70, i * sampleRate / 2, (i + 1) * sampleRate / 2)
  const voice = new Float32Array(475047).fill(.25)
  const tempo = 72
  const { wav, markers } = renderShuffle(piano, voice, tempo, false)
  const pcm = new Int16Array(wav, 44)
  let beat = 0
  const frames = sampleRate * 60 / tempo
  for (const [i, segment] of round.entries()) {
    assert.deepEqual(markers[i], { time: beat * 60 / tempo, label: segment.label })
    if (segment.cue) {
      const [from, to] = harmonyCueRanges[segment.cue]
      assert.equal(pcm[Math.round(beat * frames) + to - from - 1], 8192)
      beat += Math.ceil((to - from + sampleRate * .10) / frames)
    }
    for (const phrase of segment.phrases) {
      for (const [j, notes] of phrase.entries()) {
        const note = notes.reduce((sum, key) => sum + (key - 47) / 70, 0) / notes.length
        const click = .09 * Math.sin(2 * Math.PI * (j === 0 ? 1600 : 1200) / sampleRate) * Math.exp(-210 / sampleRate)
        assert.ok(Math.abs(pcm[Math.round(beat * frames) + 1] - 32767 * (note * .85 + click)) < 1)
        beat++
      }
    }
  }
  assert.equal(pcm.length, Math.round(beat * frames))
})
