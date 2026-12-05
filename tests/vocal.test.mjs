import test from 'node:test'
import assert from 'node:assert/strict'
import { detectPitch, heldInTune, pitchFeedback } from '../src/engine/vocalPitch.ts'

test('在常用采样率下识别带强泛音的人声音高与偏差方向', () => {
  for (const rate of [44100, 48000, 96000]) {
    for (const target of [40, 48, 60, 69, 79]) {
      for (const [offset, result] of [[-.6, '偏低'], [0, '唱准了'], [.6, '偏高']]) {
        const step = 2 * Math.PI * 440 * 2 ** ((target + offset - 69) / 12) / rate
        const signal = Float32Array.from({ length: 4096 }, (_, i) => .09 * Math.sin(i * step) + .15 * Math.sin(2 * i * step))
        const pitch = detectPitch(signal, rate)
        assert.ok(pitch !== null && Math.abs(pitch - target - offset) < .15, String([rate, target, offset, pitch]))
        assert.equal(pitchFeedback(pitch, target), result)
      }
    }
  }
})

test('静音与非周期性噪声不产生曲线', () => {
  assert.equal(detectPitch(new Float32Array(4096), 48000), null)
  let seed = 12345
  const noise = Float32Array.from({ length: 4096 }, () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    return .2 * seed / 2147483648
  })
  assert.equal(detectPitch(noise, 48000), null)
})

test('连续唱准半秒才通过，停声、间断和另一个目标的时间都不累计', () => {
  const points = Array.from({ length: 12 }, (_, i) => ({ time: i / 20, pitch: 60.2 }))
  assert.equal(heldInTune(points, 60, 0), true)
  assert.equal(heldInTune(points, 60, 4), false)
  assert.equal(heldInTune(points, 61, 0), false)
  points[5].pitch = null
  assert.equal(heldInTune(points, 60, 0), false)
  assert.equal(heldInTune([{ time: .1, pitch: 60 }, { time: .9, pitch: 60 }], 60, 0), false)
})
