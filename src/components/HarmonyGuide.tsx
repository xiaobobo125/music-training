import { useState } from 'react'
import { chordQualities, diatonicChord, intervalDefinitions, scaleModeNames, scaleModesFor, spellChord, spellScale, tonalities } from '../engine/harmonyTheory.ts'

const scaleHints = {
  major: '自然大调的相邻音依次相隔全、全、半、全、全、全、半音。',
  naturalMinor: '自然小调的相邻音依次相隔全、半、全、全、半、全、全音。',
  harmonicMinor: '将自然小调的第七级升高半音，就得到和声小调。',
  harmonicMajor: '将自然大调的第六级降低半音，就得到和声大调。',
  melodicMinor: '传统旋律小调上行时，升高自然小调的第六、七级。下行时还原为自然小调。下表采用上行的音。',
  melodicMajor: '传统旋律大调上行采用自然大调，下行时降低第六、七级。下表取下行的音，按一至七级列出。',
}

export function HarmonyGuide() {
  const [keyId, setKeyId] = useState('major:C')
  const [form, setForm] = useState(0)
  const key = tonalities.find(item => item.mode + ':' + item.tonic === keyId) ?? tonalities[0]
  const modes = scaleModesFor(key)
  const mode = modes[form]
  const scale = spellScale(key, mode)
  const signature = key.signature === 0 ? '无升降号' : Math.abs(key.signature) + ' 个' + (key.signature > 0 ? '升号' : '降号')
  const fifth = diatonicChord(scale, 4, 4)

  return <section className="panel harmony-guide">
    <h2>调性与和弦速查</h2>
    <div className="harmony-guide-controls">
      <label>调性<select value={keyId} onChange={event => setKeyId(event.target.value)}>
        {tonalities.map(item => <option key={item.mode + item.tonic} value={item.mode + ':' + item.tonic}>
          {item.tonic}{item.mode === 'major' ? ' 大调' : ' 小调'}
        </option>)}
      </select></label>
      <label>音阶形式<select value={form} onChange={event => setForm(Number(event.target.value))}>
        {modes.map((item, i) => <option key={item} value={i}>{scaleModeNames[item]}</option>)}
      </select></label>
    </div>
    <p className="harmony-scale"><strong>{key.tonic} {scaleModeNames[mode]}</strong><span>调号　{signature}</span></p>
    <p>{scaleHints[mode]}</p>
    <ol className="harmony-guide-scale" aria-label="音阶的七个音级">
      {scale.map((note, i) => <li key={i}><small>{i + 1} 级</small><strong>{note.name}</strong></li>)}
    </ol>
    <h3>从音级推导和弦</h3>
    <p>从本调的第五级 {scale[4].name} 起，每隔一个音取一个音。按 5、7、2 级得到 {fifth.notes.slice(0, 3).map(note => note.name).join('–')}，再取 4 级的 {scale[3].name}，组成 {fifth.label}（{fifth.quality}）。</p>
    <p>表中罗马数字指出根音在哪一级。大写表示和弦含大三度，小写表示含小三度，° 表示减，ø 表示半减，+ 表示增。</p>
    <div className="harmony-guide-table">
      <table><caption>各级三和弦与七和弦</caption>
        <thead><tr><th scope="col">音级</th><th scope="col">三和弦</th><th scope="col">七和弦</th></tr></thead>
        <tbody>{scale.map((_, degree) => <tr key={degree}>
          <th scope="row">{degree + 1} 级</th>
          {[3, 4].map(size => {
            const chord = diatonicChord(scale, degree, size)
            return <td key={size}><strong>{chord.roman} · {chord.label}</strong><small>{chord.quality}</small>
              <span>{chord.notes.map(note => note.name).join('–')}</span></td>
          })}
        </tr>)}</tbody>
      </table>
    </div>
    <p><strong>读和弦公式时，把根音当作 1。</strong> 按根音上的大调音阶取度数，再按升降号调整。例如 G 大调的第七音是 F♯，G7 的公式是 1–3–5–♭7，把 F♯ 降到 F，组成音就是 G–B–D–F。</p>
    <details><summary>常见和弦公式 · {chordQualities.length} 种</summary>
      <p>以当前主音 {key.tonic} 作根音，看每种公式如何改变组成音。9、11、13 分别是高八度的 2、4、6。九、十一、十三和弦按完整三度叠置列音，其他加音与变化和弦按标记取音。</p>
      <div className="harmony-formula-list">{chordQualities.map(chord => <div key={chord.symbol + chord.name}>
        <strong>{key.tonic + chord.symbol}</strong><span>{chord.name}</span><small>{chord.formula}</small>
        <small>{spellChord(scale[0], chord).map(note => note.name).join('–')}</small>
      </div>)}</div>
    </details>
    <details><summary>音程名称与半音数</summary>
      <p>先按字母数度数，再数半音判性质。例如 C–F♯ 和 C–G♭ 都有六个半音，前一组跨四个字母，是增四度，后一组跨五个字母，是减五度。</p>
      <div className="harmony-formula-list">{intervalDefinitions.map(interval => <div key={interval.name}>
        <strong>{interval.name}</strong><span>{interval.semitones} 个半音</span>
      </div>)}</div>
    </details>
    <nav className="harmony-guide-links" aria-label="和弦与音程专项">
      <a href="#course/5/chordConstruction">和弦名称推导组成音</a>
      <a href="#course/5/chordRecognition">组成音反推名称</a>
      <a href="#course/5/diatonicChords">调内级数和弦</a>
      <a href="#course/5/intervalRelations">音程听辨与构写</a>
    </nav>
  </section>
}
