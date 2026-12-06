import { makeQuestion, noteNumber, pianoNames, tune, type Staff, type Tone } from './curriculum.ts'
import { intervalEndLabel, names } from './intervalGenerator.ts'
import { theoryChecks } from './theoryChecks.ts'
import { theoryExamples } from './theoryExamples.ts'
import type { Lesson } from './theoryLessons.ts'

export const readingLessons: Record<number, string> = {
  1: '想一想你的目标是读谱、唱歌还是创作，再进入第 2 课练唱名。',
  100: '对照两种记谱方式，下一课从五线谱的线、间与谱号开始。',
  175: '按自己的学习目标回看未涉及的概念；第 781 页是课程寄语。',
}
export type TheoryTask = {
  prompt: string; options: string[]; answer: string[]; explanation: string
  repeatKey?: string
  sequence?: boolean; fields?: { label: string; choices: string[] }[]; score?: string; staff?: Staff; self?: boolean
  keyboard?: boolean; demo?: Tone[]; samples?: Tone[][]; passes?: { label: string; guide: string; audio: Tone[] }[]
}
const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]
export function shuffled<T>(values: T[]) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const previous = result[i]
    result[i] = result[j]
    result[j] = previous
  }
  return result
}
export function shuffledLessonRound(pool: Lesson[], previousNumber?: number) {
  const round = shuffled(pool)
  if (round.length > 1 && round[0].number === previousNumber) {
    const index = 1 + Math.floor(Math.random() * (round.length - 1))
    const first = round[0]
    round[0] = round[index]
    round[index] = first
  }
  return round
}
function choice(prompt: string, answer: string, others: string[], explanation: string): TheoryTask {
  return { prompt, answer: [answer], options: shuffled([...new Set([answer, ...others])]), explanation }
}
const syllables = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si']
const white = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const meters = ['二分音符', '四分音符', '八分音符']
function meterTask(step: number): TheoryTask {
  const top = pick([2,3,4,6]), bottom = pick([4,8]), unit = bottom === 4 ? meters[1] : meters[2]
  const signature = top + '/' + bottom
  const explanation = '按拍号标出的单位计数，分母 ' + bottom + ' 表示' + unit + '，每小节有 ' + top + ' 个这样的单位。'
  if (step % 3 === 1) {
    const value = pick([2,4,8])
    return choice(signature+' 中，一个'+meters[[2,4,8].indexOf(value)]+'等于几个拍号单位？',String(bottom/value),['0.5','1','2','4'],explanation)
  }
  if (step % 3 === 2) return choice('用'+unit+'作单位，每小节有 '+top+' 个单位，应该写哪个拍号？',
    signature,[top+'/'+(bottom===4?8:4),(top===3?2:3)+'/'+bottom],explanation)
  return { prompt: '读拍号 ' + signature + '，分别选择计数单位和每小节的单位数。',
    fields: [{label:'一拍的单位',choices:meters}, {label:'每小节单位数',choices:['2 拍','3 拍','4 拍','6 拍']}], options: [],
    answer: [unit, top + ' 拍'], explanation }
}

const beatFigures: [number, string, number[]][] = [
  [60, '♩', [1]], [61, '𝄽', [-1]], [62, '♪ ♪', [.5,.5]], [63, '♬ ♬', [.25,.25,.25,.25]],
  [64, '♪ ♬', [.5,.25,.25]], [64, '♬ ♪', [.25,.25,.5]], [65, '♪· 𝅘𝅥𝅯', [.75,.25]], [65, '𝅘𝅥𝅯 ♪·', [.25,.75]],
  [66, '𝅘𝅥𝅯 ♪ 𝅘𝅥𝅯', [.25,.5,.25]], [67, '♪ 𝄾', [.5,-.5]], [68, '♩· ♪', [1.5,.5]], [69, '♪ ♩ ♪', [.5,1,.5]],
  [70, '三连音〔♪ ♪ ♪〕', [1/3,1/3,1/3]], [71, '三连音〔♩ ♪〕', [2/3,1/3]], [72, '♪ ♪⌒♪ ♪', [.5,1,.5]],
]
function beatTask(n: number): TheoryTask {
  const compound = n === 74 || n === 75
  const library = compound ? [[74,'♪ ♪ ♪',[.5,.5,.5]], [75,'♩ ♪',[1,.5]]] as typeof beatFigures : beatFigures
  const available = library.filter(([from]) => from <= n)
  const newest = available.filter(([from]) => from === Math.max(...available.map(item => item[0])))
  const group = pick(newest)
  const fill = compound ? available : available.filter(item => item[2].reduce((a,b)=>a+Math.abs(b),0) === 1 && item[0] !== 61)
  const figures = shuffled([group, ...Array.from({length:compound ? 1 : n===60 ? pick([1,2,3]) : 3},()=>pick(fill))])
  const bpm = pick([60,72,84,96])
  const beat = 60/bpm
  let at = beat
  const demo: Tone[] = [{key:72, at:0, duration:.1}]
  for (const [, , values] of figures) for (const v of values) {
    if (v > 0) demo.push({key:60, at, duration:v * beat * .93})
    at += Math.abs(v) * beat
  }
  demo.push({key:72, at, duration:.1})
  return { prompt: '按四分音符每分钟 '+bpm+' 拍读谱打拍，遇到休止保持拍子，再听示范核对。', self:true, options:[], answer:[],
    score: (compound ? n === 75 ? '6/8　' : '3/8　' : '') + figures.map(f=>f[1]).join(compound && n === 74 ? '　│　' : '　'),
    demo, explanation: '高音标记开始和结束。各节奏组的时值依次为 ' + figures.map(f=>f[2].map(v=> {
      const value = compound ? 2*Math.abs(v) : Math.abs(v)
      return (v < 0 ? '休' : '') + (value === 1/3 ? '⅓' : value === 2/3 ? '⅔' : value)
    }).join('、')).join(' ／ ') + (compound ? ' 个八分音符单位。' : ' 拍。') }
}
function walking(n: number, step: number): TheoryTask {
  const [count, sign] = [[4,2],[5,3],[6,2]][Math.floor(step/2)%3]
  const bars = Array.from({length:count},(_,i)=>i+1)
  const score = bars.map(i=>'①②③④⑤⑥'[i-1])
  const alternate = step % 2 === 1
  let route: number[]
  if (n === 87) {
    const end = count-1
    score[sign-1] = '‖: '+score[sign-1]
    if (alternate) {
      score[end-1] = '〔一房 '+score[end-1]
      score[count-1] = '〔二房 '+score[count-1]
    }
    score[end-1] += ' :‖'
    route = [...bars.slice(0,end), ...bars.slice(sign-1,alternate ? end-1 : end), count]
  } else {
    const fine = count-(alternate ? 1 : 2)
    if (alternate) score[sign-1] = '𝄋 '+score[sign-1]
    score[fine-1] += ' Fine'
    score[count-1] += alternate ? ' D.S. al Fine' : ' D.C. al Fine'
    route = [...bars,...bars.slice(alternate ? sign-1 : 0,fine)]
  }
  return { prompt:'从第一小节开始，按实际演奏顺序点小节（含重复）。', score:score.join('　'), sequence:true,
    options:bars.map(String), answer:route.map(String), explanation:'演奏顺序为 ' + route.join(' → ') + '。' }
}

const calculationLessons = [9,40,43,44,56,58,59,110,116,171]
function numberTask(n: number): TheoryTask {
  if (n === 9 || n === 171) {
    const base=pick([110,130,150,165,196,220,250,330,440])
    const multiple=n===9 ? pick([.5,2]) : pick([2,3,4,5])
    const prompt=n===9 ? base+' 赫兹的'+(multiple===2?'上方':'下方')+'八度是多少赫兹？' :
      '基频为 '+base+' 赫兹，第 '+multiple+' 分音的频率是多少赫兹？'
    return choice(prompt,String(base*multiple),[base,base*1.5,base*3,base*4].map(String),
      '频率为 '+base+' × '+multiple+' = '+base*multiple+' 赫兹。')
  }
  if ([40,56,58,59,110].includes(n)) {
    const bpm=pick([48,60,72,80,90,96,100,120,144])
    const seconds=pick([5,10,15,20,25,30].filter(s=>Number.isInteger(s*bpm/60)))
    const beats=seconds*bpm/60
    const reverse=n===56 || n===110
    const prompt=reverse ? seconds+' 秒均匀奏出 '+beats+' 个四分音符单位，四分音符每分钟多少个？' :
      '每分钟 '+bpm+' 拍。持续 '+seconds+' 秒，相当于几拍的时长？'
    const answer=reverse?bpm:beats
    return choice(prompt,String(answer),[answer*2,answer+4,answer+2].map(String),
      '每分钟 '+bpm+' 拍，'+seconds+' 秒对应 '+bpm+' × '+seconds+' ÷ 60 = '+beats+' 拍。')
  }
  const denominator=pick([4,8])
  const note=pick([2,4,8]), factor=n===43?1.5:n===44?1.75:1
  const amount=pick([1,2,3,4])
  const name=(n===43?'附点':n===44?'复附点':'')+meters[[2,4,8].indexOf(note)]
  const total=amount*factor*denominator/note
  return choice('以'+(denominator===4?'四':'八')+'分音符为一拍，'+amount+' 个'+name+'一共占几拍？',
    String(total),[total*2,total/2,total+1].map(String),'每个占 '+factor*denominator/note+' 拍，合计 '+total+' 拍。')
}
function sightReading(): TheoryTask {
  const notes = Array.from({length:4},()=>pick(['D4','E4','F4','G4','A4']))
  notes[1] = 'F4'
  const sounding = notes.map(n=>n === 'F4' ? 'F♯4' : n)
  const keys = sounding.map(noteNumber)
  return {prompt:'4/4 拍，每音一拍。同一条谱分三遍练，完成一遍后再进入下一遍。', options:[],answer:[],self:true,
    staff:{clef:'高音',signature:['F♯'],notes}, passes:[
      {label:'读节奏',guide:'只读“哒”，保持四拍均匀。',audio:tune(keys.map(()=>60))},
      {label:'念音名',guide:'只念音名，留意调号：' + sounding.map(n=>n.slice(0,-1)).join('、') + '。',audio:tune(keys)},
      {label:'按谱唱',guide:'先独立唱，再播放示范核对。',audio:tune(keys)},
    ],explanation:'分别核对拍子、调号中的升降音，以及整句音高。' }
}
function voicing(n: number): TheoryTask {
  const triad = pick([['C4','E4','G4'],['F3','A3','C4'],['G3','B3','D4']])
  const bass = pick([0,1,2])
  const order = [bass,(bass+2)%3,(bass+1)%3,bass]
  const pitches: number[] = []
  for (const i of order) {
    let key = noteNumber(triad[i])
    while (pitches.length && key <= pitches[pitches.length-1]) key += 12
    pitches.push(key)
  }
  const labels = order.map(i=>triad[i][0])
  const positions = ['原位','第一转位','第二转位']
  return {...choice('从低到高为 ' + labels.join('–') + '。听过' + (n === 153 ? '分解奏法' : '齐奏') + '后，根据最低音判断转位。',
    positions[bass], positions, '删去重复音，仍是 ' + triad.map(s=>s[0]).join('–') + '；低音是 ' + labels[0] + '。'),
    samples:[n === 153 ? tune(pitches) : pitches.map(key=>({key,at:0}))] }
}

export function makeTheoryTask(n: number, step = Math.floor(Math.random()*6), day = 1): TheoryTask {
  if (n === 2) {
    const size = day <= 1 ? 3 : day <= 3 ? 4 : day <= 6 ? 5 : day <= 10 ? 6 : 7
    const pool = shuffled([1,2,3,4,5,6,7]).slice(0,size)
    const phrase = shuffled([...pool,pick(pool),pick(pool)])
    return {prompt:'先念出这串数字，再按顺序点选唱名。',score:phrase.join('　'),options:syllables,sequence:true,
      answer:phrase.map(i=>syllables[i-1]),explanation:'第 ' + day + ' 天使用 ' + size + ' 个不同的音。'}
  }
  if (n === 5 || n === 6) {
    const i = Math.floor(Math.random()*7)
    return {prompt:n === 5 ? '在琴键上找出 '+white[i]+'。最左边的白键是 C。' : '1=C，点出简谱 '+(i+1)+' 所在的琴键。',
      options:pianoNames,answer:[white[i]],keyboard:true,explanation:'七个白键按 C、D、E、F、G、A、B 排列。',demo:[{key:noteNumber(white[i]+'4'),at:0}]}
  }
  if (n === 24 || n === 142) {
    const root = pick([53,55,57,60]), d = n === 24 ? 0 : pick([3,4,5,7])
    return {prompt:n === 24 ? '播放参考音并模唱，再播放一次自行对照。' : '播放根音，向上构唱' + names[d] + '，再听目标音核对。',
      answer:[],options:[],self:true,samples:[[{key:root,at:0}]], demo:[{key:root+d,at:0}],explanation:'核对持续音的音高是否稳定。'}
  }
  if (n === 42) return meterTask(step)
  if ([47,165,166,146,112,131,132].includes(n)) {
    const q = n === 47 ? makeQuestion('beats') : n === 146 ? makeQuestion('structure') : n === 112 ? makeQuestion('staff') :
      n === 165 || n === 166 ? makeQuestion('scales', n === 165 ? 1 : 2) : makeQuestion('written', step%2)
    return q
  }
  if ((n >= 60 && n <= 72) || [74,75,79,111].includes(n)) return beatTask(n)
  if (n === 85 || n === 86) {
    const first = n === 85 ? '渐强' : '渐快', other = n === 85 ? '渐弱' : '渐慢'
    const rising = pick([true,false]), key = pick([55,60,62,65,67]), targetRises = step % 2 === 0
    const mark = n === 85 ? (targetRises ? 'cresc.' : 'dim.') : (targetRises ? 'accel.' : 'rit.')
    const sample = (up:boolean) => {
      let at = 0
      return [0,1,2,3,4].map(i=>{
        const index = up ? i : 4-i
        const event = {key, at, duration:.16, volume:n === 85 ? .06 + index*.075 : .26}
        at += n === 86 ? .65 - index*.09 : .45
        return event
      })
    }
    return {...choice('试听两段，哪一段符合谱面 ' + mark + '？',rising===targetRises?'甲':'乙',['甲','乙'],
      '目标是' + (targetRises ? first : other) + '，另一段为' + (targetRises ? other : first) + '。'),
      samples:[sample(rising),sample(!rising)],repeatKey:mark+key}
  }
  if (n === 87 || n === 88) return walking(n,step)
  if (n >= 95 && n <= 98) {
    const scale = [59,60,62,64,65,67,69,71,72]
    const [lower, main, upper] = scale.slice(step%7,step%7+3)
    const note = pianoNames[main%12]
    const patterns = [[main,upper,main],[upper,main,lower,main],[main,upper,main,upper,main,upper,main],[upper,main]]
    const index = n-95
    const sample = (i:number)=>tune(patterns[i],patterns[i].map((_,k)=>k===patterns[i].length-1 ? 1 : .25))
    const order = shuffled([index,pick([0,1,2,3].filter(i=>i!==index))])
    return {...choice('在 C 自然大调中，'+note+' 带有'+['上波音','从上助音开始的顺回音','颤音','上方短倚音'][index]+'。两段奏法哪段符合？',
      order[0]===index?'甲':'乙',['甲','乙'],'本音为 '+note+'。示例音序为 '+patterns[index].map(k=>pianoNames[k%12]).join('–')+'。'),
      samples:order.map(sample),repeatKey:'装饰音-'+n+'-'+main}
  }
  if (n === 102 || n === 103) {
    const octave = n === 102 ? '4' : '3', note = pick(white)
    return {...choice('读出谱面音名。',note,white,'实际音高为 ' + note + octave + '。'),
      staff:{clef:n === 102 ? '高音':'低音',notes:[note+octave]},demo:[{key:noteNumber(note+octave),at:0}]}
  }
  if (n === 115) return sightReading()
  if (n === 169) {
    const systems = ['C D E G A','F G A C D','G A B D E']
    const collection = pick(systems), pool = collection.split(' ')
    const degree = step % 5, tonic = pool[degree]
    const modes = ['宫','商','角','徵','羽']
    const notes = Array.from({length:5},(_,i)=>pool[(degree+i)%5])
    const contour = pick([[0,1,2,3,4,3,2,1,0],[0,2,1,0,3,4,2,1,0]])
    const pitch = noteNumber(tonic+'4')
    const pitches = notes.map(note=>pitch+(noteNumber(note+'4')-pitch+12)%12)
    return {prompt:'读或听这条旋律，依次选出五声音阶、主音和调式。留意乐句从哪个音出发，又回到哪里。',
      score:contour.map(i=>notes[i]).join(' '),fields:[{label:'五声音阶（从宫音起）',choices:systems},{label:'主音',choices:white},{label:'调式',choices:modes}],options:[],
      answer:[collection,tonic,modes[degree]],explanation:'用音属于 '+pool[0]+' 宫系统，乐句从 '+tonic+' 出发并收束在该音，因此是 '+tonic+' '+modes[degree]+'调式。',
      samples:[tune(contour.map(i=>pitches[i]))]}
  }
  if (n >= 123 && n <= 129) {
    const distances = [[1,2],[3,4],[8,9],[10,11],[0,12],[5,7],[3,6]][n-123]
    const d = pick(distances), root = pick(['C4','D4','F4'])
    const end = n === 129 ? (d===3 ? {C:'D♯4',D:'E♯4',F:'G♯4'} : {C:'G♭4',D:'A♭4',F:'C♭5'})[root[0] as 'C'|'D'|'F'] :
      d ? intervalEndLabel(noteNumber(root),d) : root
    const correct = n === 129 ? d === 3 ? '增二度':'减五度' : names[d] || '纯一度'
    return {...choice('从左到右，先数度数再判性质。',correct,n === 129 ? ['增二度','小三度','减五度','增四度'] : distances.map(x=>names[x] || '纯一度'),
      root + ' 到 ' + end + ' 相隔 ' + d + ' 个半音。'),staff:{clef:'高音',notes:[root,end]},demo:tune([noteNumber(root),noteNumber(end)])}
  }
  if (n === 152 || n === 153) return voicing(n)
  if (n === 172 || n === 173) {
    const examples = n === 172 ? [['C','G'],['G','D'],['D','A'],['F','C']] : [['C','B♭'],['D','C'],['E','D'],['G','F']]
    const [from,to] = pick(examples)
    return choice(n===172 ? '五度圈中，从 '+from+' 大调朝升号增加方向走一步，得到哪个大调？' :
      '降 B 单簧管的记谱音为 '+from+'，实际发声的音名是什么？',to,examples.map(pair=>pair[1]),
      from+(n===172?' 上行纯五度为 ':' 下行大二度为 ')+to+'。')
  }
  if (!theoryChecks[n]) throw new Error('该课为阅读课或课号无效')
  if (step % 3 === 1 && calculationLessons.includes(n)) return numberTask(n)
  if (step % 6 !== 0) {
    return exampleTask(n,pick(theoryExamples[n][1]),step % 2 === 1)
  }
  const [prompt, answer, ...others] = theoryChecks[n]
  return choice(prompt,answer,others,'要点：' + answer + '。')
}

function exampleTask(n:number, pair:[string,string], reverse:boolean): TheoryTask {
  const [topic,pairs] = theoryExamples[n]
  const [example,result] = pair
  const explanation = example+'：'+result+'。'
  const uniqueResult = pairs.filter(p=>p[1]===result).length===1
  const q = reverse && uniqueResult
    ? choice(topic+'：哪项符合“'+result+'”？',example,pairs.map(p=>p[0]),explanation)
    : choice(topic+'：'+example+'，对应哪一项？',result,pairs.map(p=>p[1]),explanation)
  return {...q, repeatKey:JSON.stringify(pair)}
}

// 同一实例的正问和反问共用标识。谱例和听辨题按实际材料比较。
export function taskKey(q:TheoryTask) {
  return q.repeatKey ?? JSON.stringify([q.prompt,q.score,q.staff,q.demo,q.samples,q.passes])
}

export function drawTheoryTask(n:number, day:number, recent:string[]) {
  const examples = theoryExamples[n]
  const candidates = examples
    ? [makeTheoryTask(n,0,day), ...examples[1].map(pair=>exampleTask(n,pair,Math.random()<.5))]
    : Array.from({length:24},(_,i)=>makeTheoryTask(n,i,day))
  const withCalculation = examples && calculationLessons.includes(n)
  if (withCalculation) candidates.push(numberTask(n),numberTask(n))
  const unique = new Map(candidates.map(q=>[taskKey(q),q]))
  let fresh = [...unique.keys()].filter(key=>!recent.includes(key))
  let history = recent
  if (!fresh.length) {
    if (examples && !withCalculation) {
      // 固定实例全部练过后重新随机，首题避开上一轮末题。
      fresh = [...unique.keys()].filter(key=>key!==recent[recent.length-1])
      history = []
    } else {
      fresh = [recent.find(key=>unique.has(key))!]
    }
  }
  const key = pick(fresh)
  const next = [...history.filter(seen=>seen!==key),key]
  return { q:unique.get(key)!, recent:examples && !withCalculation ? next : next.slice(-8) }
}
