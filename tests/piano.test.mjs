import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// 对稳定段内多个时刻的基频相位作比较；音量和泛音强度不参与音程换算。
export function pitchErrors(data, rate, key, start = 0) {
  const hz = 440 * 2 ** ((key - 69) / 12)
  const omega = 2 * Math.PI * hz / rate
  const half = Math.round(rate * .045)
  const hop = Math.round(rate * .02)
  let previous = 0
  const errors = []
  for (let k = 0; k < 13; k++) {
    const center = Math.round((start + .14) * rate) + k * hop
    let real = 0, imag = 0, power = 0
    for (let j = -half; j <= half; j += 4) {
      const i = center + j
      const value = data[i] * (.5 + .5 * Math.cos(Math.PI * j / half))
      real += value * Math.cos(omega * i)
      imag -= value * Math.sin(omega * i)
      power += value * value
    }
    const count = Math.floor(2 * half / 4) + 1
    if (real * real + imag * imag <= .001 * count * power || !power)
      throw new Error('无法从输出波形辨认基频，琴键 ' + key)
    const phase = Math.atan2(imag, real)
    if (k) {
      const delta = Math.atan2(Math.sin(phase - previous), Math.cos(phase - previous))
      errors.push(1200 * Math.log2(1 + delta / (omega * hop)))
    }
    previous = phase
  }
  return errors
}

test('钢琴音源的 37 个琴键及全部 300 种上行组合在稳定段内符合 ±1 音分', () => {
  const file = readFileSync(new URL('../src/engine/piano.wav', import.meta.url))
  assert.equal(file.toString('ascii', 8, 12), 'WAVE')
  assert.equal(file.readUInt16LE(20), 1)
  assert.equal(file.readUInt16LE(22), 1)
  const rate = file.readUInt32LE(24)
  assert.equal(file.readUInt16LE(34), 16)
  assert.equal(file.length - 44, 37 * rate)
  const samples = new Int16Array(file.buffer, file.byteOffset + 44, (file.length - 44) / 2)
  const errors = Array.from({length: 37}, (_, i) => pitchErrors(samples, rate, 48+i, i*.5))
  for (const values of errors) assert.ok(values.every(x => Math.abs(x) <= 1))
  for (let i = 0; i < 25; i++) {
    for (let distance = 1; distance <= 12; distance++) {
      for (const a of errors[i]) {
        for (const b of errors[i+distance]) assert.ok(Math.abs(a-b) <= 1,
          '起始琴键 ' + (i+48) + '、半音数 ' + distance + '、偏差 ' + (b-a))
      }
    }
  }
})

test('Rhodes 电钢琴与拱面吉他覆盖训练音域且各琴键校准偏差不超过 3 音分', () => {
  for (const instrument of ['rhodes', 'guitar']) {
    const file = readFileSync(new URL('../src/engine/' + instrument + '.wav', import.meta.url))
    assert.equal(file.toString('ascii', 8, 12), 'WAVE')
    assert.equal(file.readUInt16LE(22), 1)
    const rate = file.readUInt32LE(24)
    assert.equal(file.readUInt16LE(34), 16)
    assert.equal(file.length - 44, 37 * rate)
    const samples = new Int16Array(file.buffer, file.byteOffset + 44, (file.length - 44) / 2)
    const errors = Array.from({ length: 37 }, (_, i) => pitchErrors(samples, rate, 48 + i, i * .5))
    const means = errors.map(values => values.reduce((total, value) => total + value, 0) / values.length)
    for (const values of errors) assert.ok(values.every(value => Math.abs(value) <= 3), instrument + ' 个别时窗音高偏差超过 3 音分')
    for (const value of means) assert.ok(Math.abs(value) <= .5, instrument + ' 平均音高偏差超过 0.5 音分')
  }
})
