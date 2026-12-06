import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons, theoryUnits, parseTheoryPage } from '../src/engine/theoryLessons.ts'
import { drawTheoryTask, makeTheoryTask, readingLessons, taskKey } from '../src/engine/theoryTraining.ts'

test('课次覆盖全部书签，讲义连续，视频跳过辅助文件', () => {
  assert.equal(lessons.length,175)
  const covered = theoryUnits.flatMap(u=>lessons.slice(u.first-1,u.last))
  assert.deepEqual(covered,lessons)
  for (const [i,lesson] of lessons.entries()) {
    assert.equal(lesson.number,i+1)
    assert.equal(lesson.end,(lessons[i+1]?.start ?? 781)-1)
    assert.equal(new URL(lesson.video).searchParams.get('p'),String(lesson.number+(i<7?1:2)))
    const unit = 1+theoryUnits.findIndex(u=>lesson.number>=u.first && lesson.number<=u.last)
    assert.equal(parseTheoryPage('course/theory/'+unit+'/'+lesson.number).lesson.number,lesson.number)
  }
  assert.equal(parseTheoryPage('course/theory/1/42'),null)
  assert.equal(parseTheoryPage('course/theory/1/2/extra'),null)
  assert.equal(parseTheoryPage('course/theory/10/review').review,true)
})

test('每个非导读课能独立作答或用实际示范自检', () => {
  for (const lesson of lessons.filter(l=>!readingLessons[l.number])) {
    for (let step=0;step<12;step++) {
      const q = makeTheoryTask(lesson.number,step)
      assert.ok(q.prompt,lesson.title)
      if (q.self) assert.ok(q.demo?.length || q.passes?.length,lesson.title)
      else {
        assert.ok(q.answer.length,lesson.title)
        q.answer.forEach((a,i)=>assert.ok((q.fields?.[i].choices??q.options).includes(a),lesson.title+' '+a))
      }
      for (const note of [q.demo??[],...(q.samples??[]),...(q.passes??[]).map(p=>p.audio)].flat()) {
        assert.ok(Number.isFinite(note.key) && Number.isFinite(note.at))
        if(note.duration!==undefined) assert.ok(note.duration>0)
      }
    }
  }
})

test('第42课分项评分与换拍号，第2课按天扩大唱名集合',()=>{
  const q=makeTheoryTask(42,0)
  const [, top, bottom] = q.prompt.match(/(\d+)\/(\d+)/)
  assert.deepEqual(q.answer,[bottom==='4'?'四分音符':'八分音符',top+' 拍'])
  assert.equal(q.fields.length,2)
  const count=makeTheoryTask(42,1)
  const [,denom,unit]=count.prompt.match(/\d+\/(\d+) 中，一个(二|四|八)分音符/)
  assert.deepEqual(count.answer,[String(Number(denom)/({二:2,四:4,八:8}[unit]))])
  for (const [day,size] of [[1,3],[2,4],[4,5],[7,6],[11,7],[15,7]])
    assert.equal(new Set(makeTheoryTask(2,0,day).answer).size,size)
})

test('每个练习课连续抽题时，变化来自题面、谱例或音频',(t)=>{
  let value=0
  const random=t.mock.method(Math,'random',()=>{
    value=(value+.61803398875)%1
    return value
  })
  for (const lesson of lessons.filter(l=>!readingLessons[l.number])) {
    const first=drawTheoryTask(lesson.number,1,[])
    const next=drawTheoryTask(lesson.number,1,first.recent)
    assert.notEqual(taskKey(next.q),taskKey(first.q),'第 '+lesson.number+' 课')
  }
  random.mock.restore()
})

test('反复走谱按顺序、同谱分三遍、和弦重排保留正确低音',()=>{
  assert.deepEqual(makeTheoryTask(87,1).answer,['1','2','3','2','4'])
  assert.deepEqual(makeTheoryTask(88,1).answer,['1','2','3','4','2','3'])
  const q=makeTheoryTask(115)
  assert.equal(q.passes.length,3)
  assert.deepEqual(q.passes[1].audio,q.passes[2].audio)
  assert.equal(new Set(q.passes[0].audio.map(n=>n.key)).size,1)
  for(const n of [152,153]) {
    const example=makeTheoryTask(n)
    const pitches=example.samples[0].map(t=>t.key)
    assert.deepEqual([...pitches].sort((a,b)=>a-b),pitches)
    assert.equal(new Set(pitches.map(p=>p%12)).size,3)
    assert.equal(pitches[0]%12,pitches[3]%12)
  }
})
