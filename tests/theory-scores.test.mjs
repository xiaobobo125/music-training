import test from 'node:test'
import assert from 'node:assert/strict'
import { makeTheoryTask } from '../src/engine/theoryTraining.ts'

test('反复记号更换小节位置后，答案仍按谱面的记号走',()=>{
  const routes = {
    87:['123234','12324','1234345','123435','1234523456','123452346'],
    88:['123412','123423','12345123','1234534','1234561234','1234562345'],
  }
  for (const [lesson,expected] of Object.entries(routes)) {
    const scores = new Set()
    expected.forEach((route,step)=>{
      const q = makeTheoryTask(Number(lesson),step)
      assert.equal(q.answer.join(''),route)
      const numbers = [...q.score].filter(c=>'①②③④⑤⑥'.includes(c)).map(c=>String('①②③④⑤⑥'.indexOf(c)+1))
      assert.deepEqual(q.options,numbers)
      scores.add(q.score)
    })
    assert.equal(scores.size,expected.length)
  }
})

test('七个本音的装饰音采用相邻音级，答案指向正确的试听',()=>{
  const scale = [59,60,62,64,65,67,69,71,72]
  for (let step=0;step<7;step++) {
    const [low,main,high] = scale.slice(step,step+3)
    const expected = [[main,high,main],[high,main,low,main],[main,high,main,high,main,high,main],[high,main]]
    for (const [index,keys] of expected.entries()) {
      const q = makeTheoryTask(95+index,step)
      const selected = ['甲','乙'].indexOf(q.answer[0])
      assert.deepEqual(q.samples[selected].map(t=>t.key),keys)
      assert.notDeepEqual(q.samples[1-selected].map(t=>t.key),keys)
      assert.equal(q.repeatKey,makeTheoryTask(95+index,step+7).repeatKey)
      assert.notEqual(q.repeatKey,makeTheoryTask(95+index,step+1).repeatKey)
    }
  }
})
