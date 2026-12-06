import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons } from '../src/engine/theoryLessons.ts'
import { readingLessons, shuffledLessonRound } from '../src/engine/theoryTraining.ts'

test('混练每轮抽遍已学练习课，跨轮避开上一课', (t) => {
  const random = t.mock.method(Math, 'random', () => 0.999)
  for (const limit of [2, 3, 8, 100, 175]) {
    const pool = lessons.slice(0, limit).filter(lesson => !readingLessons[lesson.number])
    const first = shuffledLessonRound(pool)
    assert.deepEqual(first, pool)
    for (const previous of first) {
      const round = shuffledLessonRound(pool, previous.number)
      assert.deepEqual(round.map(lesson => lesson.number).sort((a, b) => a-b), pool.map(lesson => lesson.number))
      if (pool.length > 1) assert.notEqual(round[0].number, previous.number)
    }
  }
  const pool = lessons.slice(1, 7)
  const first = shuffledLessonRound(pool)
  random.mock.mockImplementation(() => 0)
  assert.notDeepEqual(shuffledLessonRound(pool, first.at(-1).number), first)
})
