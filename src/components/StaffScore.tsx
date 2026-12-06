import type { Staff } from '../engine/curriculum.ts'

export function StaffScore({ staff }: { staff: Staff }) {
  const baseline = staff.clef === '高音' ? 4 * 7 + 2 : 2 * 7 + 4
  const signature = staff.signature?.[0]
  const first = signature ? 85 : 66
  const width = Math.max(200, first + staff.notes.length * 44)
  return <svg className="course-staff" viewBox={'0 0 ' + width + ' 156'} role="img" aria-label={staff.clef + '谱表，' + (signature ? '调号 ' + signature : '无升降调号')}>
    {[0, 1, 2, 3, 4].map(n => <line key={n} x1="8" x2={width - 8} y1={96 - n * 10} y2={96 - n * 10} stroke="currentColor" />)}
    <text x="12" y={staff.clef === '高音' ? 92 : 84} fontSize="43">{staff.clef === '高音' ? '𝄞' : '𝄢'}</text>
    {signature && <text x="48" y={signature === 'F♯' ? (staff.clef === '高音' ? 61 : 71) : (staff.clef === '高音' ? 82 : 92)} fontSize="21">{signature.slice(1)}</text>}
    {staff.notes.map((note, i) => {
      const position = Number(note.slice(-1)) * 7 + 'CDEFGAB'.indexOf(note[0]) - baseline
      const y = 96 - position * 5, x = first + 44 * i
      const ledgers = []
      for (let k = -2; k >= position; k -= 2) ledgers.push(k)
      for (let k = 10; k <= position; k += 2) ledgers.push(k)
      const down = position >= 4
      return <g key={i}>{ledgers.map(k => <line key={k} x1={x-10} x2={x+10} y1={96-k*5} y2={96-k*5} stroke="currentColor" />)}
        <text x={x-18} y={y+5} fontSize="16">{note.slice(1,-1)}</text>
        <ellipse cx={x} cy={y} rx="6" ry="4" transform={'rotate(-16 ' + x + ' ' + y + ')'} fill="currentColor" />
        <line x1={x + (down ? -5 : 5)} x2={x + (down ? -5 : 5)} y1={y} y2={y + (down ? 29 : -29)} stroke="currentColor" />
      </g>
    })}
  </svg>
}
