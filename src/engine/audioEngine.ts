import pianoUrl from './piano.wav?url'
import rhodesUrl from './rhodes.wav?url'
import guitarUrl from './guitar.wav?url'

export const instruments = {
  piano: { name: '三角钢琴', url: pianoUrl },
  rhodes: { name: '电钢琴', url: rhodesUrl },
  guitar: { name: '拱面吉他', url: guitarUrl },
}
export type Instrument = keyof typeof instruments

let context: AudioContext | undefined
const buffers = new Map<Instrument, Promise<AudioBuffer>>()
const roomImpulses = new WeakMap<AudioContext, AudioBuffer>()
let cancel: (() => void) | undefined
let generation = 0
const firstKey = 48
const noteDuration = 0.5
const roomDuration = 0.45

function getRoomImpulse(ctx: AudioContext) {
  const cached = roomImpulses.get(ctx)
  if (cached) return cached
  const length = Math.round(ctx.sampleRate * roomDuration)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
    const samples = impulse.getChannelData(channel)
    for (let i = 0; i < length; i++) {
      const decay = 1 - i / length
      samples[i] = (Math.random() * 2 - 1) * decay * decay * 0.005
    }
    for (const [delay, level] of [[0.014, 0.2], [0.029, 0.12], [0.043, 0.07]]) {
      const offset = Math.round(ctx.sampleRate * delay)
      if (offset < length) samples[offset] += level
    }
  }
  roomImpulses.set(ctx, impulse)
  return impulse
}

function loadInstrument(ctx: AudioContext, instrument: Instrument) {
  const cached = buffers.get(instrument)
  if (cached) return cached
  const loading = fetch(instruments[instrument].url).then(async response => {
    if (!response.ok) throw new Error('音色加载失败')
    return ctx.decodeAudioData(await response.arrayBuffer())
  }).catch(error => {
    buffers.delete(instrument)
    throw error
  })
  buffers.set(instrument, loading)
  return loading
}

export function stopSound() {
  generation++
  cancel?.()
}

export async function playNotes(first: number, second?: number, instrument: Instrument = 'piano') {
  const notes = [{ key: first, at: 0 }]
  if (second !== undefined) notes.push({ key: second, at: 0.8 })
  return playScore(notes, instrument)
}

// 默认播放原始琴键采样；指定时值的音符使用持续音，便于听清谱面的时值。
export async function playScore(notes: { key: number; at: number; duration?: number; volume?: number }[], instrument: Instrument = 'piano') {
  stopSound()
  const id = generation
  const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Audio) throw new Error('此浏览器无法播放音频')
  if (!context || context.state === 'closed') context = new Audio()
  const ctx = context
  if (ctx.state !== 'running') await ctx.resume()
  const buffer = await loadInstrument(ctx, instrument)
  if (id !== generation) throw new Error('播放已中断')
  if (ctx.state !== 'running') throw new Error('音频尚未就绪')

  await new Promise<void>((resolve, reject) => {
    const start = ctx.currentTime + 0.035
    const convolver = ctx.createConvolver()
    convolver.buffer = getRoomImpulse(ctx)
    const wet = ctx.createGain()
    wet.gain.value = 0.16
    convolver.connect(wet)
    wet.connect(ctx.destination)
    const envelopes: GainNode[] = []
    const nodes = notes.map(note => {
      const time = start + note.at
      if (note.duration !== undefined) {
        const tone = ctx.createOscillator()
        const gain = ctx.createGain()
        envelopes.push(gain)
        tone.type = 'triangle'
        tone.frequency.value = 440 * 2 ** ((note.key - 69) / 12)
        gain.gain.setValueAtTime(0, time)
        const volume = note.volume ?? .3
        gain.gain.linearRampToValueAtTime(volume, time + .008)
        gain.gain.setValueAtTime(volume, time + note.duration * .75)
        gain.gain.linearRampToValueAtTime(0, time + note.duration)
        tone.connect(gain).connect(ctx.destination)
        tone.start(time)
        tone.stop(time + note.duration)
        return tone
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      source.connect(convolver)
      // 每个琴键占连续的半秒，录音中已包含自然起音和收尾。
      const lastKey = firstKey + Math.round(buffer.duration / noteDuration) - 1
      const sampledKey = Math.min(lastKey, Math.max(firstKey, note.key))
      source.playbackRate.value = 2 ** ((note.key - sampledKey) / 12)
      source.start(time, (sampledKey - firstKey) * noteDuration, noteDuration)
      return source
    })
    let tailTimer: number | undefined
    function finish(error?: Error) {
      if (tailTimer !== undefined) window.clearTimeout(tailTimer)
      ctx.removeEventListener('statechange', onState)
      cancel = undefined
      for (const source of nodes) {
        source.onended = null
        if (error) source.stop()
        source.disconnect()
      }
      convolver.disconnect()
      wet.disconnect()
      for (const gain of envelopes) gain.disconnect()
      if (error) reject(error)
      else resolve()
    }
    function onState() {
      if (ctx.state !== 'running') finish(new Error('播放已中断'))
    }
    ctx.addEventListener('statechange', onState)
    cancel = () => finish(new Error('播放已中断'))
    nodes[nodes.length - 1].onended = () => {
      tailTimer = window.setTimeout(() => finish(), roomDuration * 1000)
    }
  })
}
