import { topics, type Topic } from '../engine/curriculum.ts'

export type PracticeKind = '听辨' | '乐理读写' | '乐理自检' | '模唱达标' | '视唱自检' | '配和声比较'
type CourseRecord = { topic: Topic | 'vocal' | 'sight' | 'rhythm' | 'theory'; lesson?: number; kind: PracticeKind; correct?: boolean }
const prefix = 'yinchang.course.v1.'
const unsaved = new Map<string, CourseRecord>()
export function recordPractice(row: CourseRecord) {
  const key = prefix + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  try { localStorage.setItem(key, JSON.stringify(row)) }
  catch { unsaved.set(key, row); return false }
  return true
}
export function readPractice(): CourseRecord[] {
  const rows = [...unsaved.values()]
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue
      try {
        const row = JSON.parse(localStorage.getItem(key)!)
        if (row && (Object.prototype.hasOwnProperty.call(topics, row.topic) || ['vocal', 'sight', 'rhythm', 'theory'].includes(row.topic))
          && ['听辨', '乐理读写', '乐理自检', '模唱达标', '视唱自检', '配和声比较'].includes(row.kind)) rows.push(row)
      } catch { /* 跳过损坏的单条记录。 */ }
    }
  } catch { /* 浏览器禁用存储时仍展示本次练习。 */ }
  return rows
}
