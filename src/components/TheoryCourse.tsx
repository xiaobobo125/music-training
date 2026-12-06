import { useEffect, useRef, useState } from 'react'
import { lessons, parseTheoryPage, theoryUnits, type Lesson } from '../engine/theoryLessons.ts'
import { drawTheoryTask, makeTheoryTask, readingLessons, shuffled, shuffledLessonRound, type TheoryTask } from '../engine/theoryTraining.ts'
import { playScore, stopSound } from '../engine/audioEngine.ts'
import type { Tone } from '../engine/curriculum.ts'
import { recordPractice } from '../services/courseRecords.ts'
import { StaffScore } from './StaffScore.tsx'
import { Icon } from './Visual.tsx'

function Source({ lesson }: { lesson: Lesson }) {
  return <div className="theory-source"><span>讲义第 {lesson.start}–{lesson.end} 页</span>
    <a className="lesson-source" href={lesson.video} target="_blank" rel="noreferrer">看第 {lesson.number} 课视频 ↗</a></div>
}

function Exercise({ lesson, task, day=1, next, retry, review }: {
  lesson: Lesson; task?: TheoryTask; day?:number; next: (correct?: boolean) => void; retry?: () => void; review: boolean
}) {
  const [q] = useState(() => task ?? makeTheoryTask(lesson.number,undefined,day))
  const [input,setInput] = useState<string[]>([])
  const [pass,setPass] = useState(0)
  const [heard,setHeard] = useState<string[]>([])
  const [playing,setPlaying] = useState('')
  const [notice,setNotice] = useState('')
  const [done,setDone] = useState(false)
  const submitted = useRef(false)
  const generation = useRef(0)
  useEffect(()=>()=>{generation.current++; stopSound()},[])
  async function play(id:string, notes:Tone[]) {
    const token = ++generation.current
    setPlaying(id)
    setNotice('')
    try {
      await playScore(notes)
      if (token === generation.current) setHeard(previous=>[...new Set([...previous,id])])
    } catch { if (token === generation.current) setNotice('播放中断，请再试一次。') }
    finally { if (token === generation.current) setPlaying('') }
  }
  function player(id:string, title:string, notes:Tone[]) {
    return <button type="button" key={id} className="course-player" disabled={!!playing} onClick={()=>void play(id,notes)}>
      <Icon name="play" size={13}/>{playing === id ? '正在播放' : title}</button>
  }
  const matches = (values:string[]) => values.length === q.answer.length && values.every((v,i)=>v === q.answer[i])
  const correct = matches(input)
  const samplesReady = !q.samples || q.samples.every((_,i)=>heard.includes('sample'+i))
  function finish(values:string[]) {
    if (submitted.current) return
    submitted.current = true
    setInput(values)
    setDone(true)
    if (!recordPractice({ topic:'theory', lesson:lesson.number, kind:q.self ? '乐理自检' : '乐理读写', correct:q.self ? undefined : matches(values) }))
      setNotice('浏览器无法保存，本次记录仅在当前页面可见。')
  }
  const currentPass = q.passes?.[pass]
  return <section className="panel course-question">
    {review && <h2>第 {lesson.number} 课 · {lesson.title}</h2>}
    <p className="question-prompt">{q.prompt}</p>
    {q.score && <div className="sight-score theory-score">{q.score}</div>}
    {q.staff && <StaffScore staff={q.staff}/>}
    {currentPass && <p>第 {pass+1} 遍 · {currentPass.label}　{currentPass.guide}</p>}
    <div className="practice-actions">
      {q.samples?.map((audio,i)=>player('sample'+i,q.samples!.length === 2 ? '试听' + ['甲','乙'][i] : '听参考音',audio))}
      {!done && currentPass && player('pass'+pass,'听本遍示范',currentPass.audio)}
      {q.demo && (done || q.self) && player('demo',q.self ? '听示范核对' : '听答案',q.demo)}
    </div>
    {q.fields ? <div className="practice-actions">{q.fields.map((field,i)=><label key={field.label} className="instrument-picker">{field.label}
      <select disabled={done} value={input[i] ?? ''} onChange={e=>{const values=[...input];values[i]=e.target.value;setInput(values)}}>
        <option value="">请选择</option>{field.choices.map(s=><option key={s}>{s}</option>)}</select>
      {done && <small>{input[i] === q.answer[i] ? '答对' : '正确答案为 ' + q.answer[i]}</small>}</label>)}</div> :
      <>{q.sequence && <p className="answer-sequence" aria-live="polite">{input.join(' → ') || '等待输入'}</p>}
      <div className={q.keyboard ? 'course-keys' : 'options'}>{q.options.map((s,i)=><button key={s} disabled={done || !!playing || !samplesReady}
        aria-label={q.keyboard ? '琴键 '+s : undefined}
        style={q.keyboard ? {left:([0,.69,1,1.69,2,3,3.69,4,4.69,5,5.69,6][i]*100/7)+'%'} : undefined}
        className={[(q.keyboard ? ([1,3,6,8,10].includes(i)?'black-key':'white-key'):''),done && !q.sequence && q.answer.includes(s) ? 'answer-right' : ''].join(' ')}
        onClick={()=>q.sequence ? setInput([...input,s]) : finish([s])}>{q.keyboard && !done ? i===0 ? 'C':'' : s}</button>)}</div></>}
    {!done && <div className="practice-actions">
      {q.sequence && <button className="back" disabled={!input.length} onClick={()=>setInput(input.slice(0,-1))}>撤回一步</button>}
      {(q.sequence || q.fields) && <button className="primary" disabled={!input.length || (!!q.fields && !q.fields.every((_,i)=>input[i]))} onClick={()=>finish(input)}>提交答案</button>}
      {q.self && <button className="primary" disabled={!!playing || !samplesReady || !heard.includes(currentPass ? 'pass'+pass : 'demo')}
        onClick={()=>q.passes && pass < q.passes.length-1 ? setPass(pass+1) : finish([])}>
        {q.passes && pass < q.passes.length-1 ? '已核对，下一遍' : '已练完并自行核对'}</button>}
    </div>}
    {done && <div role="status" className={'course-feedback' + (!q.self && !correct ? ' retry':'')}>
      <strong>{q.self ? '已记录自检' : correct ? '回答正确' : '需要再练'}</strong>
      {!q.self && !correct && <p>你的答案　{input.join(' → ')}<br/>正确答案　{q.answer.join(' → ')}</p>}
      <p>{q.explanation}</p><Source lesson={lesson}/>
      <div className="practice-actions">
        {!q.self && !correct && retry && <button className="course-player" disabled={!!playing} onClick={retry}>本课再抽一题</button>}
        <button className="primary" disabled={!!playing} onClick={()=>next(q.self ? undefined : correct)}>{review ? '继续单元复习' : '下一道随机题'}</button>
      </div></div>}
    {notice && <p role="alert">{notice}</p>}
  </section>
}

function RandomPractice({ pool, unitUrl }: { pool: Lesson[]; unitUrl?: string }) {
  const [day,setDay] = useState(1)
  const history = useRef(new Map<number,string[]>())
  const [item,setItem] = useState(()=>{
    const [lesson,...remaining]=shuffledLessonRound(pool)
    const draw=drawTheoryTask(lesson.number,1,[])
    history.current.set(lesson.number,draw.recent)
    return {lesson,remaining,q:draw.q,serial:1}
  })
  const [ended,setEnded] = useState(false)
  function draw(lesson:Lesson, trainingDay=day, remaining=item.remaining) {
    const drawn=drawTheoryTask(lesson.number,trainingDay,history.current.get(lesson.number) ?? [])
    history.current.set(lesson.number,drawn.recent)
    setItem({lesson,remaining,q:drawn.q,serial:item.serial+1})
  }
  function next() {
    const [lesson,...remaining]=item.remaining.length ? item.remaining : shuffledLessonRound(pool,item.lesson.number)
    draw(lesson,day,remaining)
  }
  if (ended) return <section className="panel course-summary"><h2>本次随机练习已结束</h2>
    <button className="course-player" onClick={()=>{next();setEnded(false)}}>继续随机练习</button>
    <a href={unitUrl ?? '#course/theory'}>返回{unitUrl ? '本单元' : '乐理目录'}</a></section>
  return <>{!unitUrl && <h2>第 {item.lesson.number} 课 · {item.lesson.title}</h2>}
    <Source lesson={item.lesson}/>
    {item.lesson.number===2 && <label className="instrument-picker course-range">唱名训练日<select value={day} onChange={e=>{
      const value=Number(e.target.value);setDay(value);draw(item.lesson,value)
    }}>{Array.from({length:15},(_,i)=><option key={i} value={i+1}>第 {i+1} 天</option>)}</select></label>}
    <Exercise key={item.serial} lesson={item.lesson} task={item.q} next={next} retry={()=>draw(item.lesson)} review={false}/>
    <div className="practice-actions"><button className="back" onClick={()=>setEnded(true)}>结束练习</button>
      {unitUrl && item.lesson.number<lessons.length && !theoryUnits.some(u=>u.last===item.lesson.number) &&
        <a className="course-player" href={unitUrl+'/'+(item.lesson.number+1)}>下一课 →</a>}</div></>
}

export function TheoryCourse({ page }: { page: string }) {
  const {unit,lesson,review} = parseTheoryPage(page)!
  const unitIndex = unit ? theoryUnits.indexOf(unit)+1 : 0
  const root = '#course/theory', unitUrl = root+'/'+unitIndex
  const members = unit ? lessons.slice(unit.first-1,unit.last) : []
  const [queue,setQueue] = useState(()=>review ? shuffled(members.filter(l=>!readingLessons[l.number])) : lesson ? [lesson] : [])
  const [position,setPosition] = useState(0)
  const [limit,setLimit] = useState(2)
  const [reviewDay,setReviewDay] = useState(1)
  const [mix,setMix] = useState(false)
  const [results,setResults] = useState<(boolean|undefined)[]>([])
  const active = queue[position]
  function advance(correct?:boolean) {
    setResults([...results,correct]); setPosition(position+1)
  }
  const title = lesson ? lesson.title : review ? '单元复习' : unit?.name ?? '基础乐理第二季'
  return <div className="course-page course-stage">
    <a className="back course-back" href={lesson || review ? unitUrl : unit ? root : '#course'}><Icon name="back" size={14}/>返回{lesson || review ? '本单元' : unit ? '乐理目录' : '课程路线'}</a>
    <div className="course-heading"><span className="stage-icon tone-1"><Icon name="score" size={24}/></span>
      <div><small>{lesson ? '第 '+lesson.number+' 课 · '+unit!.name : unit ? '第 '+unit.first+'–'+unit.last+' 课' : '讲义配套训练'}</small><h1>{title}</h1></div></div>
    {!unit && <section className="panel"><h2>混合随机练</h2><label className="instrument-picker course-range">已学到
      <select value={limit} onChange={e=>{setLimit(Number(e.target.value));setMix(false)}}>
      {lessons.slice(1).map(l=><option key={l.number} value={l.number}>第 {l.number} 课 · {l.title}</option>)}</select></label>
      {mix ? <><RandomPractice pool={lessons.slice(0,limit).filter(l=>!readingLessons[l.number])}/><button className="back" onClick={()=>setMix(false)}>收起混合练习</button></> :
      <button className="primary" onClick={()=>setMix(true)}>从已学课次随机出题</button>}</section>}
    {!unit && !mix && theoryUnits.map((item,i)=><section key={item.first}>
      {[0,6,9].includes(i) && <h2>{i === 0 ? '上篇 · 把谱读出来' : i === 6 ? '下篇 · 从音程走向创作' : '拓展'}</h2>}
      <a href={root+'/'+(i+1)} className="stage-row"><span className="stage-copy"><small>第 {item.first}–{item.last} 课 · 讲义第 {lessons[item.first-1].start}–{lessons[item.last-1].end} 页</small>
      <strong>{item.name}</strong></span><span className="row-go"><Icon name="arrow" size={16}/></span></a></section>)}
    {unit && !lesson && !review && <><a className="review-entry" href={unitUrl+'/review'}><strong>单元混合复习</strong><b>开始复习 →</b></a>
      <div className="stage-exercises">{members.map(item=><a className="exercise-link" key={item.number} href={unitUrl+'/'+item.number}><span>
        <small>第 {item.number} 课 · {item.start}–{item.end} 页{readingLessons[item.number] ? ' · 导读':''}</small><strong>{item.title}</strong></span><Icon name="arrow" size={15}/></a>)}</div></>}
    {lesson && !readingLessons[lesson.number] ? <RandomPractice pool={[lesson]} unitUrl={unitUrl}/> : active && <><Source lesson={active}/>
      {review && <div className="course-progress"><span>复习 {position+1} / {queue.length}</span><progress aria-label="复习进度" value={position} max={queue.length}/></div>}
      {review && active.number===2 && <label className="instrument-picker course-range">唱名训练日<select value={reviewDay} onChange={e=>setReviewDay(Number(e.target.value))}>
        {Array.from({length:15},(_,i)=><option key={i} value={i+1}>第 {i+1} 天</option>)}</select></label>}
      {readingLessons[active.number] ? <section className="panel"><p>{readingLessons[active.number]}</p><button className="primary" onClick={()=>advance()}>完成导读</button></section> :
      <Exercise key={position+'-'+reviewDay} lesson={active} day={reviewDay} next={advance} review={review}/>}</>}
    {!!queue.length && !active && <section className="panel course-summary"><h2>{review ? '单元复习完成':'本课练习完成'}</h2>
      {review && <p>客观题答对 {results.filter(v=>v===true).length} / {results.filter(v=>v!==undefined).length}，自检 {results.filter(v=>v===undefined).length} 次。</p>}
      {review && results.some(v=>v===false) && <div className="course-links">{queue.map((l,i)=>results[i]===false &&
        <a key={l.number} href={unitUrl+'/'+l.number}>重练第 {l.number} 课 · 讲义 {l.start}–{l.end} 页</a>)}</div>}
      <div className="practice-actions">
        <button className="course-player" onClick={()=>{if(review) setQueue(shuffled(queue)); setPosition(0); setResults([])}}>{review ? '重新复习' : '再看导读'}</button>
        {lesson && lesson.number < unit!.last ? <a className="course-player" href={unitUrl+'/'+(lesson.number+1)}>下一课 →</a> :
          <a className="course-player" href={unitUrl}>返回单元目录</a>}</div></section>}
  </div>
}
