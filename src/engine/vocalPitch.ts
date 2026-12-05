// 用周期差的第一个可信谷值估计基频，保留小数音高用于绘制滑音。
export function detectPitch(samples: Float32Array, rate: number): number | null {
  const stride = Math.max(1, Math.floor(rate / 11025))
  const maxLag = Math.ceil(rate / stride / 65)
  const size = Math.min(256, Math.floor(samples.length / stride) - maxLag)
  if (size < 64) return null
  let energy = 0
  for (let i = 0; i < size; i++) energy += samples[i * stride] ** 2
  if (energy / size < .00004) return null
  const difference = new Float32Array(maxLag + 1)
  let sum = 0
  for (let lag = 1; lag <= maxLag; lag++) {
    let error = 0
    for (let i = 0; i < size; i++) {
      error += (samples[i * stride] - samples[(i + lag) * stride]) ** 2
    }
    sum += error
    difference[lag] = sum ? error * lag / sum : 1
    const peak = lag - 1
    if (peak < Math.floor(rate / stride / 1050) || difference[peak] >= .14 || difference[lag] <= difference[peak]) continue
    const left = difference[peak - 1], mid = difference[peak], right = difference[lag]
    const period = peak + (left - right) / (2 * (left + right - 2 * mid))
    return 69 + 12 * Math.log2(rate / (stride * period * 440))
  }
  return null
}

export const pitchTolerance = .35
export function pitchFeedback(pitch: number, target: number) {
  if (Math.abs(pitch - target) <= pitchTolerance) return '唱准了'
  return pitch > target ? '偏高' : '偏低'
}

export type PitchPoint = { time: number; pitch: number | null }
export const secondsPerNote = 4

export function heldInTune(points: PitchPoint[], target: number, start: number) {
  let since: number | null = null
  let previous = -1
  for (const { time, pitch } of points) {
    if (time < start || time >= start + secondsPerNote) continue
    if (pitch === null || Math.abs(pitch - target) > pitchTolerance || time - previous > .18) since = null
    if (pitch !== null && Math.abs(pitch - target) <= pitchTolerance) {
      since ??= time
      if (time - since >= .5) return true
    }
    previous = time
  }
  return false
}
