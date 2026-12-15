/**
 * Maps elapsed wall-clock time to a frame index.
 * It deliberately does not know about requestAnimationFrame or a display refresh rate.
 */
export function frameAtTime({ elapsedMs, fps, frameCount, mode = 'loop', startFrame = 0 }) {
  if (!Number.isFinite(elapsedMs)) throw new TypeError('elapsedMs must be finite');
  if (!Number.isFinite(fps) || fps <= 0) throw new RangeError('fps must be a positive finite number');
  if (!Number.isInteger(frameCount) || frameCount < 1) throw new RangeError('frameCount must be a positive integer');
  if (!Number.isInteger(startFrame) || startFrame < 0 || startFrame >= frameCount) throw new RangeError('startFrame must identify a frame in the sequence');
  if (!['loop', 'reverse', 'pingpong'].includes(mode)) throw new RangeError('unsupported playback mode');

  const step = Math.floor(Math.max(0, elapsedMs) * fps / 1000);
  if (frameCount === 1) return 0;
  if (mode === 'reverse') return (startFrame - (step % frameCount) + frameCount) % frameCount;
  if (mode === 'pingpong') {
    const period = frameCount * 2 - 2;
    const position = (startFrame + step) % period;
    return position < frameCount ? position : period - position;
  }
  return (startFrame + (step % frameCount)) % frameCount;
}
