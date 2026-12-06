import { useEffect, useRef, useState } from 'react'
import { answerAudio, compareAnswer, courseStages, levels, makeQuestion, topics, type Tone, type Topic } from '../engine/curriculum.ts'
import { StaffScore } from './StaffScore.tsx'
import { parseTheoryPage } from '../engine/theoryLessons.ts'
import { TheoryCourse } from './TheoryCourse.tsx'
import { playScore, stopSound } from '../engine/audioEngine.ts'
import { readPractice, recordPractice, type PracticeKind } from '../services/courseRecords.ts'
import { DailyPractice, practiceModules, type Practice } from './DailyPractice.tsx'
import { Icon } from './Visual.tsx'

const application = { title: '和声与实际应用', lessons: '和声第 1–30 课选练', topics: ['cadence', 'arranging'] as Topic[] }
const stages = [...courseStages, application]
const stageIcons = ['rhythm', 'score', 'headphones', 'mic', 'full', 'note'] as const
const stageName = (i: number) => i < 5 ? '阶段' + '一二三四五'[i] : '进阶应用'
const activityNotes: Record<Topic | Practice | 'pitch' | 'interval', string> = {
  direction: '听两个音的高低变化', keys: '在琴键、音名与音级之间转换', beats: '用休止符补全一小节',
  written: '辨认音程，写出冠音', rhythmRead: '听节奏型，读演奏记号', staff: '结合谱号与调号认音',
  scales: '补全音阶，辨认调式', simultaneous: '辨认同时响起的两个音', melody: '逐音写下听到的旋律',
  transpose: '给出起音，按谱唱出短句', quality: '从齐奏中听出和弦性质', inversion: '听低音，判断和弦转位',
  structure: '找出根音、低音与转位', cadence: '听辨乐句收尾的和声走向', arranging: '为同一旋律比较两种配法',
  transcription: '写下短句的速度、音级与时值', vocal: '跟随参考音练习音准', rhythm: '为听到的节奏选谱',
  sight: '看简谱唱两小节旋律', pitch: '辨认自然音与黑键', interval: '判断两个音之间的距离',
}
const related: Partial<Record<number, Practice[]>> = { 0: ['vocal', 'rhythm'], 1: ['sight'], 2: ['vocal'] }
const theoryTopics: Topic[] = ['keys', 'beats', 'written', 'staff', 'scales', 'structure']
const theoryLessons: Partial<Record<Topic, [number, string]>> = {
  keys: [5, '音名与钢琴键盘'], beats: [42, '拍号与时值'], written: [122, '音程度数与构成'],
  rhythmRead: [60, '打拍子与节奏型'], staff: [101, '五线谱与谱号'], scales: [162, '大小调式'],
  structure: [143, '三和弦的构成'], inversion: [146, '三和弦转位'],
}
export type CoursePage = 'course' | `course/${string}`
const own = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key)
export function isCoursePage(page: string): page is CoursePage {
  if (parseTheoryPage(page)) return true
  const [base, section, activity, ...rest] = page.split('/')
  if (base !== 'course' || rest.length) return false
  if (section === undefined) return true
  if (section === 'free') return !!activity && own(topics, activity)
  const index = Number(section) - 1
  if (String(index + 1) !== section || !stages[index]) return false
  return activity === undefined || activity === 'review' || stages[index].topics.includes(activity as Topic) || !!related[index]?.includes(activity as Practice)
}

function QuestionCard({ topic, level, next, reviewing }: { topic: Topic; level: number; next: (correct?: boolean) => void; reviewing: boolean }) {
  const [q] = useState(() => makeQuestion(topic, level))
  const [input, setInput] = useState<string[]>([])
  const [beats, setBeats] = useState<number[]>([])
  const [duration, setDuration] = useState(1)
  const [tempo, setTempo] = useState<number>()
  const [done, setDone] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [heard, setHeard] = useState(false)
  const [demoHeard, setDemoHeard] = useState(false)
  const [error, setError] = useState('')
  const [notation, setNotation] = useState('五线谱')
  const version = useRef(0)
  const submitted = useRef(false)
  useEffect(() => () => { version.current++; stopSound() }, [])
  async function play(events: Tone[], after?: () => void) {
    const id = ++version.current
    setError('')
    setPlaying(true)
    try { await playScore(events); if (version.current === id) after?.() }
    catch { if (version.current === id) setError('播放已中断，请再播放一次。') }
    finally { if (version.current === id) setPlaying(false) }
  }
  const result = compareAnswer(q, input, beats, tempo)
  const editable = !done && !playing && (!q.audio || heard)
  function finish(answer = input) {
    if (submitted.current) return
    submitted.current = true
    const kind: PracticeKind = q.selfCheck ? (topic === 'arranging' ? '配和声比较' : '视唱自检')
      : theoryTopics.includes(topic) || (topic === 'rhythmRead' && level === 1) ? '乐理读写' : '听辨'
    if (!recordPractice({ topic, kind, correct: q.selfCheck ? undefined : compareAnswer(q, answer, beats, tempo).correct }))
      setError('浏览器无法保存记录，本次成绩仅在当前页面可见。')
    setDone(true)
  }
  function choose(value: string) {
    if (!editable) return
    if (!q.inputScale) { setInput([value]); finish([value]); return }
    if (input.length >= (q.freeLength ? 12 : q.answer.length)) return
    setInput([...input, value]); setBeats([...beats, duration])
  }
  const playButton = (label: string, events: Tone[], after?: () => void) => <button className={'course-player' + (events === q.audio && !done ? ' main-player' : '')} disabled={playing}
    onClick={() => void play(events, after)}><Icon name="play" size={13} />{label}</button>
  return <section className="panel course-question">
    {reviewing && <h2>{topics[topic]}</h2>}<p className="question-prompt">{q.prompt}</p>
    {topic === 'transpose' && <label className="instrument-picker">读谱方式<select value={notation} onChange={e => setNotation(e.target.value)}>
      {['五线谱', '主音音级', '固定唱名'].map(n => <option key={n}>{n}</option>)}</select></label>}
    {q.staff && notation === '五线谱' && <StaffScore staff={q.staff} />}
    {notation === '主音音级' && <p className="sight-score">{q.answer.join('　')}</p>}
    {notation === '固定唱名' && <p className="sight-score">{q.staff?.notes.map(note =>
      note.slice(1,-1) + ['do','re','mi','fa','sol','la','si']['CDEFGAB'.indexOf(note[0])]).join('　')}</p>}
    <div className="practice-actions">
      {q.reference && playButton(topic === 'transpose' ? '听起音' : topic === 'arranging' ? '听原旋律' : '听主音', q.reference)}
      {q.audio && playButton(heard ? '重听题目' : '播放题目', q.audio, () => setHeard(true))}
      {q.selfCheck && q.demo && playButton('听完整示范', q.demo, () => setDemoHeard(true))}
      {q.comparisons?.map(c => (done || q.selfCheck) && <span key={c.label}>{playButton(c.label, c.audio, () => setDemoHeard(true))}</span>)}
    </div>
    {q.inputScale && <div className="answer-sequence"><strong>我的答案</strong><p aria-live="polite">{input.map((s, i) => s + (q.rhythm ? '（' + beats[i] + '拍）' : '')).join('　') || '等待输入音级'}</p>
      {q.tempo && <label>估计速度 <select value={tempo ?? ''} disabled={!editable} onChange={e => setTempo(Number(e.target.value))}><option value="" disabled>选择拍速</option>
        {[60, 80, 100].map(n => <option key={n} value={n}>{n} 拍／分</option>)}</select>　</label>}
      {q.rhythm && <label>下一音时值 <select disabled={!editable} value={duration} onChange={e => setDuration(Number(e.target.value))}>
        {[.5, 1, 1.5].map(v => <option key={v} value={v}>{v} 拍</option>)}</select></label>}</div>}
    <div className={q.keyboard ? 'course-keys' : 'options'}>{q.options.map((option, i) =>
      <button key={option} aria-label={q.keyboard ? '琴键 ' + option : undefined}
        style={q.keyboard ? { left: ([0, .69, 1, 1.69, 2, 3, 3.69, 4, 4.69, 5, 5.69, 6][i] * 100 / 7) + '%' } : undefined}
        className={[
          q.keyboard ? ([1,3,6,8,10].includes(i) ? 'black-key' : 'white-key') : '',
          done && !q.selfCheck && !q.inputScale && q.answer.includes(option) ? 'answer-right' :
          done && !q.inputScale && input.includes(option) ? (q.selfCheck ? 'selected-choice' : 'answer-wrong') : '',
        ].join(' ')}
        disabled={!editable || (!!q.selfCheck && !demoHeard)} onClick={() => choose(option)}>{option}</button>)}</div>
    {q.inputScale && !done && <div className="practice-actions">
      <button className="back" disabled={!editable || !input.length} onClick={() => {setInput(input.slice(0,-1)); setBeats(beats.slice(0,-1))}}>撤回上一音</button>
      <button className="primary" disabled={!editable || (!!q.tempo && !tempo) || (q.freeLength ? !input.length : input.length !== q.answer.length)} onClick={() => finish()}>提交听写</button></div>}
    {q.selfCheck && !q.options.length && !done && <button className="primary" disabled={playing || !demoHeard} onClick={() => finish()}>已唱完并核对</button>}
    {done && <div className={'course-feedback' + (!q.selfCheck && !result.correct ? ' retry' : '')} role="status">
      <strong>{q.selfCheck ? topic === 'arranging' ? '已选择' + input[0] : '已完成视唱自检' : result.correct ? '回答正确' : '需要再练'}</strong>
      {!q.selfCheck && !result.correct && <p>你的答案　{input.join('–')}<br />正确答案　{q.answer.join('–')}</p>}
      <p>{q.explanation}</p>
      {q.inputScale && result.differences.length > 0 && <p>核对第 {result.differences.map(n => n+1).join('、')} 音。</p>}
      {q.rhythm && <p>速度　{q.tempo} 拍／分　·　正确时值　{q.rhythm.join('、')} 拍</p>}
      {q.comparisons?.map(c => c.description && <p key={c.label}>{c.description}</p>)}
      <div className="practice-actions">
        {q.inputScale && playButton('回放我的答案', answerAudio(q, input, beats))}
        {(q.demo || q.audio) && playButton('回放标准答案', (q.demo ?? q.audio)!)}
        <button className="primary" disabled={playing} onClick={() => next(q.selfCheck ? undefined : result.correct)}>{reviewing ? '继续阶段复习' : '再练一题'}</button>
      </div></div>}
    {playing && <small role="status">正在播放</small>}{error && <p role="alert">{error}</p>}
  </section>
}

function Session({ pool, reviewing, stage }: { pool: Topic[]; reviewing: boolean; stage: number }) {
  const [index, setIndex] = useState(0)
  const topic = pool[index % pool.length]
  const defaultLevel = (t: Topic) => stage === 3 && t === 'melody' ? 2 : 0
  const [level, setLevel] = useState(defaultLevel(topic))
  const [results, setResults] = useState<(boolean | undefined)[]>([])
  if (reviewing && index >= pool.length) return <section className="panel course-summary"><span className="summary-check"><Icon name="check" size={24} /></span><h2>本阶段复习完成</h2>
    <p>客观题答对 {results.filter(v => v === true).length} / {results.filter(v => v !== undefined).length}，完成自检或比较 {results.filter(v => v === undefined).length} 项。</p>
    <button className="continuous-entry" onClick={() => { setIndex(0); setLevel(defaultLevel(pool[0])); setResults([]) }}>重新复习</button></section>
  return <>{reviewing ? <div className="course-progress"><span>第 {index + 1} / {pool.length} 项</span><progress aria-label="阶段复习进度" value={index} max={pool.length} /></div> : levels[topic] && <label className="instrument-picker course-range">练习范围
    <select value={level} onChange={e => setLevel(Number(e.target.value))}>{levels[topic]!.map((s, i) => <option key={s} value={i}>{s}</option>)}</select></label>}
    <QuestionCard key={topic + '-' + level + '-' + index} topic={topic} level={level} reviewing={reviewing} next={correct => {
      if (reviewing) { setResults([...results, correct]); setLevel(defaultLevel(pool[(index + 1) % pool.length])) }
      setIndex(index + 1)
    }} /></>
}

export function CoursePractice({ page }: { page: CoursePage }) {
  if (parseTheoryPage(page)) return <TheoryCourse page={page}/>
  const [, section, activity] = page.split('/')
  const index = Number(section) - 1
  const stage = stages[index]
  const back = activity && stage ? '#course/' + section : section && section !== 'free' ? '#course' : '#home'
  const reviewing = activity === 'review'
  const native = !!activity && own(practiceModules, activity)
  const lesson = theoryLessons[activity as Topic]
  const title = activity ? reviewing ? '阶段复习' : native ? practiceModules[activity as Practice] : topics[activity as Topic] : stage?.title ?? '按课程练'
  function activityLink(id: keyof typeof activityNotes, label: string, href: string) {
    return <a className="exercise-link" key={id} href={href}><span><strong>{label}</strong><small>{activityNotes[id]}</small></span><Icon name="arrow" size={16} /></a>
  }
  return <div className={'course-page ' + (!section ? 'course-index' : activity ? 'course-session' : 'course-stage')}>
    <a className="back course-back" href={back}><Icon name="back" size={14} />{activity && stage ? '返回本阶段' : back === '#course' ? '返回课程路线' : '返回训练台'}</a>
    {!section ? <div className="course-library">
      <div className="course-cover">
        <div className="cover-type"><span>按课程练</span><h1>视唱练耳<br />与基础乐理</h1></div>
        <div className="record-art" aria-hidden="true"><span /></div>
        <div className="cover-meta"><Icon name="score" size={16} />读谱、听辨与和声应用</div>
      </div>
      <div className="course-directory"><h2>基础乐理</h2>
        <a className="stage-row" href="#course/theory"><span className="stage-icon tone-1"><Icon name="score" size={22}/></span>
          <span className="stage-copy"><small>按讲义与视频课号学习</small><strong>基础乐理第二季</strong></span><span className="row-go"><Icon name="arrow" size={16}/></span></a>
        <h2>视唱练耳与和声</h2>
        {stages.map((item, i) => <a className="stage-row" href={'#course/' + (i+1)} key={item.title}>
          <span className={'stage-icon tone-' + i}><Icon name={stageIcons[i]} size={22} /></span>
          <span className="stage-copy"><small>{stageName(i)} · {item.lessons}</small><strong>{item.title}</strong></span>
          <span className="row-go"><Icon name="arrow" size={16} /></span></a>)}
      </div>
      <div className="course-sources"><span>配套视频</span>
        <a href="https://www.bilibili.com/video/BV12G4y1T75F" target="_blank" rel="noreferrer">视唱练耳 ↗</a>
        <a href="https://www.bilibili.com/video/BV14p4y1e7TV" target="_blank" rel="noreferrer">基础乐理 ↗</a>
        <a href="https://www.bilibili.com/video/BV1sx4y1R7Lr" target="_blank" rel="noreferrer">和声 ↗</a>
      </div>
    </div> : <div className="course-heading">
      <span className={'stage-icon tone-' + (stage ? index : 0)}><Icon name={stage ? stageIcons[index] : 'note'} size={24} /></span>
      <div>{stage && <small>{stageName(index)} · {activity ? stage.title : stage.lessons}</small>}<h1>{title}</h1></div>
    </div>}
    {lesson && <a className="lesson-source" href={'https://www.bilibili.com/video/BV14p4y1e7TV/?p=' + (lesson[0] + (lesson[0] >= 8 ? 2 : 1))} target="_blank" rel="noreferrer">
      <Icon name="score" size={15} />乐理第 {lesson[0]} 课 · {lesson[1]} ↗</a>}
    {stage && !activity && <><div className="stage-exercises">{stage.topics.map(t => activityLink(t, topics[t], '#' + page + '/' + t))}
        {related[index]?.map(t => activityLink(t, practiceModules[t], '#' + page + '/' + t))}
        {index === 1 && activityLink('pitch', '单音辨认', '#pitch')}
        {index === 0 && activityLink('interval', '旋律音程听辨', '#interval')}
      </div><a className="review-entry" href={'#' + page + '/review'}><span><strong>阶段复习</strong><small>串练本阶段的 {stage.topics.length} 项专项练习</small></span><b>开始复习 <Icon name="arrow" size={15} /></b></a></>}
    {native && <DailyPractice module={activity as Practice} embedded goHome={() => { location.hash = back }} />}
    {activity && !native && <Session pool={reviewing ? stage.topics : [activity as Topic]} reviewing={reviewing} stage={index} />}
  </div>
}

export function CourseLinks({ items }: { items: Topic[] }) {
  return <div className="course-links">{items.map(t => <a key={t} href={'#course/free/' + t}>{topics[t]}</a>)}</div>
}

export function CourseStatistics() {
  const rows = readPractice()
  return <section className="panel"><h2>课程与专项练习</h2>
    {(['听辨', '乐理读写', '乐理自检', '模唱达标', '视唱自检', '配和声比较'] as const).map(kind => {
      const group = rows.filter(r => r.kind === kind)
      return <div className="history-row" key={kind}><strong>{kind}</strong><span>{kind === '听辨' || kind === '乐理读写'
        ? group.length ? '答对 ' + group.filter(r => r.correct).length + ' / ' + group.length + ' · ' + Math.round(100 * group.filter(r => r.correct).length / group.length) + '%' : '尚未作答'
        : group.length + ' 次'}</span></div>
    })}</section>
}
