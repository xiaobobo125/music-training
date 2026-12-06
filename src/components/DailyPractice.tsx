import { useState } from 'react'
import { Icon } from './Visual.tsx'
import { VocalPractice } from './VocalPractice.tsx'
import { ScorePractice } from './ScorePractice.tsx'
import { recordPractice } from '../services/courseRecords.ts'

export const practiceModules = { vocal: '听音模唱', rhythm: '节奏听辨', sight: '看谱视唱' } as const
export type Practice = keyof typeof practiceModules
type Entry = { date: string; total: number; correct: number }
function today() { return new Date().toLocaleDateString('zh-CN') }
function read(key: string): Entry {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (saved?.date === today() && Number.isInteger(saved.total) && Number.isInteger(saved.correct)) return saved
  } catch { /* 本地存储不可用时仍可练习。 */ }
  return { date: today(), total: 0, correct: 0 }
}

export function DailyPractice({ module, goHome, embedded = false }: { module: Practice; goHome: () => void; embedded?: boolean }) {
  const key = 'yinchang.daily.' + module
  const [entry, setEntry] = useState(() => read(key))
  function complete(correct = false) {
    const date = today()
    const saved = read(key)
    const base = entry.date === date && entry.total > saved.total ? entry : saved
    const next = { date, total: base.total + 1, correct: base.correct + Number(correct) }
    setEntry(next)
    recordPractice({ topic: module, kind: module === 'rhythm' ? '听辨' : module === 'vocal' ? '模唱达标' : '视唱自检', correct: module === 'rhythm' ? correct : undefined })
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* 保留当前页面的计数。 */ }
  }
  return <section className="panel practice">
    <div className="exercise-top">{!embedded && <button className="back" onClick={goHome}><Icon name="back" size={16} />返回训练台</button>}
      <span>今日已练 {entry.date === today() ? entry.total : 0} 条{module === 'rhythm' && ' · 答对 ' + (entry.date === today() ? entry.correct : 0) + ' 条'}</span></div>
    {!embedded && <h1>{practiceModules[module]}</h1>}
    {module === 'vocal' ? <VocalPractice complete={complete} /> : <ScorePractice rhythm={module === 'rhythm'} complete={complete} />}
  </section>
}
