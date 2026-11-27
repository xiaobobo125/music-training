import test from 'node:test'
import assert from 'node:assert/strict'
import { createRound, groupOf, intervalEndLabel, modes, names, noteLabel, pitchNames } from '../src/engine/intervalGenerator.ts'
import { summarize } from '../src/services/storageService.ts'

test('十二个半音的音程名称', () => {
  assert.deepEqual(names.slice(1), '小二度 大二度 小三度 大三度 纯四度 增四度/减五度 纯五度 小六度 大六度 小七度 大七度 纯八度'.split(' '))
})

test('反馈的音名和八度对应实际琴键，三度按字母跨度拼写', () => {
  assert.equal(intervalEndLabel(62, 3), 'F4')
  assert.equal(intervalEndLabel(60, 3), 'E♭4')
  assert.equal(intervalEndLabel(71, 2), 'C♯5')
  const natural = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  for (let root = 48; root <= 72; root++) {
    for (let distance = 1; distance <= 12; distance++) {
      const [, letter, accidentals, octave] = intervalEndLabel(root, distance).match(/^([A-G])([♯♭]*)(\d+)$/)
      const shift = [...accidentals].reduce((n, sign) => n + (sign === '♯' ? 1 : -1), 0)
      assert.equal((Number(octave) + 1) * 12 + natural[letter] + shift, root + distance)
    }
  }
})

for (const [mode, config] of Object.entries(modes)) {
  test(config.name + '连续四十轮，校验音域、分布、重播、判分与结束条件', async () => {
    const counts = summarize([]).counts
    if (mode === 'weak') counts.forEach((c, n) => { c.total = 100; c.correct = n === 6 ? 0 : 100 })
    const isPitch = groupOf(mode) === 'pitch'
    let previous = -1
    let weakCount = 0
    for (let r = 0; r < 40; r++) {
      const round = createRound(mode, counts, previous)
      const frequency = new Map(config.options.map(n => [n, 0]))
      for (let i = 0; i < config.size; i++) {
        let pair
        await round.play(async (a, b) => { pair = [a, b] })
        await round.play(async (a, b) => assert.deepEqual([a, b], pair))
        const n = pair[1] - pair[0]
        assert.equal(round.reference, pair[0])
        if (isPitch) {
          assert.equal(pair[0], 60)
          assert.equal(n, pair[1] % 12)
        }
        assert.ok(pair[0] >= 21 && pair[1] <= 108)
        assert.ok(config.options.includes(n))
        assert.notEqual(previous, n)
        previous = n
        frequency.set(n, frequency.get(n) + 1)
        if (n === 6) weakCount++
        assert.equal(round.next(), false)
        assert.equal(round.grade(99), null)
        const pick = i % 2 ? n : config.options.find(x => x !== n)
        assert.deepEqual(round.grade(pick), { [isPitch ? 'pitch' : 'interval']: n, correct: pick === n })
        assert.equal(round.grade(pick), null)
        assert.equal(round.next(), i < config.size - 1)
      }
      if (mode !== 'weak') assert.ok(Math.max(...frequency.values()) - Math.min(...frequency.values()) <= 1)
    }
    if (mode === 'weak') assert.ok(weakCount > 120)
  })
}

test('基础单音只有白键，困难单音的等音合并为同一个答案', () => {
  assert.deepEqual(modes.natural.options.map(n => pitchNames[n]), ['C','D','E','F','G','A','B'])
  assert.deepEqual(modes.chromatic.options.map(n => pitchNames[n]), ['C','C♯ / D♭','D','D♯ / E♭','E','F','F♯ / G♭','G','G♯ / A♭','A','A♯ / B♭','B'])
  assert.equal(noteLabel(61), 'C♯4')
  assert.equal(noteLabel(48), 'C3')
})

test('新版按训练类型分开统计，旧音程记录能直接读取', () => {
  const now = new Date()
  const rows = [
    { id: '旧', mode: 'basic', answers: [{interval: 7, correct: true, time: +now}] },
    { id: '新', mode: 'chromatic', answers: [{pitch: 7, correct: false, time: +now+1}, {pitch: 0, correct: true, time: +now+2}] }
  ]
  const interval = summarize(rows, now)
  const pitch = summarize(rows, now, 'pitch')
  assert.equal(interval.rate, 100)
  assert.equal(pitch.rate, 50)
  assert.equal(pitch.counts[0].correct, 1)
  assert.equal(pitch.counts[7].correct, 0)
  assert.equal(interval.rows[0].id, '旧')
  assert.equal(pitch.rows.length, 1)
  assert.equal(pitch.last.pitch, 0)
})

test('跨日和未完成轮次按实际答题日期统计，连续答对在错误后重置', () => {
  const now = new Date(2026, 10, 26, 9)
  const before = new Date(2026, 10, 25, 23).getTime()
  const answer = (time, correct) => ({ time, correct, interval: 7 })
  const stats = summarize([
    { id: 'a', mode: 'basic', answers: [answer(before, true), answer(+now, false)] },
    { id: 'b', mode: 'basic', answers: [answer(+now + 1000, true)] },
  ], now)
  assert.deepEqual(stats.counts[7], { total: 3, correct: 2 })
  assert.equal(stats.today, 2)
  assert.equal(stats.streak, 1)
  assert.equal(stats.rate, 67)
  assert.equal(stats.last.time, +now + 1000)
})
