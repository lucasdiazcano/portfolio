export type DemoCue = { start: number; end: number; text: string };

function timestamp(value: string): number | null {
  const m = /^(?:(\d+):)?(\d{2}):(\d{2})\.(\d{3})$/.exec(value);
  if (!m) return null;
  const [, hours, minutes, seconds, ms] = m;
  if (Number(minutes) > 59 || Number(seconds) > 59) return null;
  const time = (((Number(hours ?? 0) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000 + Number(ms)) / 1000;
  return Number.isFinite(time) ? time : null;
}

/** The local demo tracks are plain-text WebVTT; never interpret cue text as HTML. */
export function parseDemoCaptions(input: string): DemoCue[] {
  if (!/^\uFEFF?WEBVTT(?:\s|$)/.test(input)) return [];
  const blocks = input.replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n/);
  const result: DemoCue[] = [];
  for (const block of blocks.slice(1)) {
    const lines = block.split('\n');
    if (/^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0])) continue;
    const timeIndex = lines[0].includes('-->') ? 0 : 1;
    const match = /^(\S+)\s+-->\s+(\S+)(?:\s.*)?$/.exec(lines[timeIndex] ?? '');
    if (!match) continue;
    const start = timestamp(match[1]), end = timestamp(match[2]);
    const text = lines.slice(timeIndex + 1).join(' ').trim();
    if (start !== null && end !== null && end > start && text) result.push({ start, end, text });
  }
  return result.sort((a, b) => a.start - b.start);
}

export function displayCueTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
