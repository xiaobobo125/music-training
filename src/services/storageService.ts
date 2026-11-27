import { answerKey, groupOf, intervals, type Counts, type Group, type Mode, type Verdict } from '../engine/intervalGenerator.ts'

export type Answer = Verdict & { time: number }
export type RecordEntry = { id: string; mode: Mode; answers: Answer[] }
const prefix = 'yinchang.round.v1.'

export function readRounds(): RecordEntry[] {
  const rows: RecordEntry[] = []
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix)) rows.push(JSON.parse(localStorage.getItem(key)!))
  }
  return rows
}

export function saveRound(row: RecordEntry) {
  localStorage.setItem(prefix + row.id, JSON.stringify(row))
}

export function summarize(allRows: RecordEntry[], now = new Date(), group: Group = 'interval') {
  const rows = allRows.filter(row => groupOf(row.mode) === group)
  const counts: Counts[] = Array.from({ length: intervals.length + 1 }, () => ({ total: 0, correct: 0 }))
  const answers = rows.flatMap(r => r.answers).sort((a, b) => a.time - b.time)
  let correct = 0
  let streak = 0
  for (const a of answers) {
    const count = counts[answerKey(a)]
    count.total++
    if (a.correct) {
      count.correct++
      correct++
      streak++
    } else streak = 0
  }
  const today = rows.filter(r => r.answers.some(a => new Date(a.time).toDateString() === now.toDateString())).length
  const total = answers.length
  return { rows, counts, total, correct, rate: total ? Math.round(100 * correct / total) : null,
    streak, today, last: answers[total - 1] }
}
