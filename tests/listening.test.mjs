import test from 'node:test'
import assert from 'node:assert/strict'
import { makeLesson, renderLesson, sampleRate } from '../src/engine/listening.ts'

test('固定开头逐轮增长，末音由中央 C 到高音 C，每组两遍', () => {
  const lesson = makeLesson()
  const degrees = [0, 1, 2, 3, 4, 5, 6, 7]
  let beat = 0
  for (const degree of degrees) {
    for (const last of degrees) {
      const phrase = [...degrees.slice(0, degree + 1), last]
      for (const repeat of [1, 2]) {
        for (const index of phrase.keys()) {
          assert.deepEqual(lesson[beat++], { phrase, index, repeat })
        }
      }
    }
  }
  assert.equal(beat, 704)
  assert.equal(lesson.length, beat)
})

test('音轨从第一组直接起拍，同一钢琴音库按乐谱和速度播放', () => {
  const piano = Array.from({ length: 8 }, (_, n) => Float32Array.of((n + 1) / 10))
  const lesson = makeLesson().slice(0, 32)
  for (const tempo of [40, 72, 180]) {
    const pcm = new Int16Array(renderLesson(lesson, piano, tempo), 44)
    const frames = sampleRate * 60 / tempo
    assert.equal(pcm.length, Math.round(32 * frames))
    const expected = [0,0,0,0, 0,1,0,1, 0,2,0,2, 0,3,0,3, 0,4,0,4, 0,5,0,5, 0,6,0,6, 0,7,0,7]
    for (const [beat, n] of expected.entries()) {
      assert.equal(pcm[Math.round(beat * frames)], Math.round(32767 * piano[n][0] * .85 / 110))
    }
  }
})
