import { noteLabel } from '../engine/intervalGenerator.ts'
import { pitchTolerance, secondsPerNote, type PitchPoint } from '../engine/vocalPitch.ts'

const keys = Array.from({ length: 49 }, (_, i) => 36 + i)
const whiteKeys = keys.filter(key => !noteLabel(key).includes('♯'))

export function PitchChart({ targets, points, current, select }: { targets: number[]; points: PitchPoint[]; current: number | null; select: (key: number) => void }) {
  const sung = points.flatMap(p => p.pitch === null ? [] : [p.pitch])
  const low = Math.min(...targets, Math.floor(Math.min(...sung))) - 4
  const high = Math.max(...targets, Math.ceil(Math.max(...sung))) + 4
  const total = 2 * secondsPerNote
  const start = Math.max(0, (points[points.length - 1]?.time ?? 0) - total)
  const end = start + total
  const x = (time: number) => 44 + (time - start) / total * 660
  const bands = []
  for (let segment = Math.floor(start / secondsPerNote); segment * secondsPerNote < end; segment++) {
    bands.push({ key: targets[segment % targets.length], from: Math.max(start, segment * secondsPerNote), to: Math.min(end, (segment + 1) * secondsPerNote) })
  }
  const y = (pitch: number) => 14 + (high - pitch) / (high - low) * 192
  let connected = false
  const trace = points.map(({ time, pitch }) => {
    if (pitch === null) { connected = false; return '' }
    const command = connected ? 'L' : 'M'
    connected = true
    return command + x(time).toFixed(1) + ' ' + y(pitch).toFixed(1)
  }).join(' ')
  const playing = current === null ? null : Math.round(current)
  return <div className="pitch-monitor">
    <div className="pitch-keys" role="group" aria-label="点击琴键选择目标音">
      {keys.map(key => {
        const dark = !whiteKeys.includes(key)
        const index = dark ? whiteKeys.indexOf(key - 1) + 1 : whiteKeys.indexOf(key)
        return <button type="button" key={key} aria-label={noteLabel(key)} aria-pressed={targets[0] === key}
          disabled={key + targets[targets.length - 1] - targets[0] > keys[keys.length - 1]} onClick={() => select(key)}
          className={'piano-key' + (dark ? ' dark' : '') + (targets.includes(key) ? ' target' : '') + (playing === key ? ' sung' : '')}
          style={{ left: (index - (dark ? .3 : 0)) * 100 / whiteKeys.length + '%', width: (dark ? .6 : 1) * 100 / whiteKeys.length + '%' }}>
          {!dark && (key % 12 === 0 || targets.includes(key)) ? noteLabel(key) : ''}
        </button>
      })}
    </div>
    <svg className="pitch-plot" viewBox="0 0 720 235" role="img" aria-label="人声音高随时间变化，蓝带为目标准音范围，黄线为本次模唱">
      {Array.from({ length: high - low + 1 }, (_, i) => low + i).map(key => <g key={key}>
        <line x1="44" x2="704" y1={y(key)} y2={y(key)} stroke="#26404b" />
        {(high - low < 16 || targets.includes(key) || key % 12 === 0 || key % 12 === 7) && <text x="36" y={y(key) + 4} textAnchor="end">{noteLabel(key)}</text>}
      </g>)}
      {Array.from({ length: Math.floor(end) - Math.ceil(start) + 1 }, (_, i) => Math.ceil(start) + i).map(i => <g key={i}>
        <line x1={x(i)} x2={x(i)} y1="8" y2="210" stroke="#233b45" />
        <text x={x(i)} y="229" textAnchor="middle">{i}秒</text>
      </g>)}
      {bands.map(({ key, from, to }, i) => <g key={i}>
        <rect x={x(from)} y={y(key + pitchTolerance)} width={x(to) - x(from)} height={y(key - pitchTolerance) - y(key + pitchTolerance)} fill="#127895" opacity=".65" />
        <line x1={x(from)} x2={x(to)} y1={y(key)} y2={y(key)} stroke="#60dfff" strokeDasharray="5 4" />
      </g>)}
      <path d={trace} fill="none" stroke="#ffd65a" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
      {current !== null && points.length > 0 && <circle cx={x(points[points.length - 1].time)} cy={y(current)} r="4" fill="#ffd65a" />}
    </svg>
    <div className="pitch-legend"><span>目标音</span><span>我的声音</span></div>
  </div>
}
