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

export type CueMatch = { start: number; end: number };

/** Fold accents and case while retaining UTF-16 offsets into the exact cue. */
function foldedText(value: string) {
  let text = '';
  const spans: CueMatch[] = [];
  let offset = 0;
  for (const character of value) {
    const end = offset + character.length;
    const folded = character.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    if (!folded && spans.length) {
      // Include a decomposed combining mark in the preceding highlight.
      const previous = spans[spans.length - 1];
      previous.end = end;
    }
    text += folded;
    for (let i = 0; i < folded.length; i++) spans.push({ start: offset, end });
    offset = end;
  }
  return { text, spans };
}

/** Literal, accent-insensitive phrase matching; ranges never replace cue text. */
export function matchDemoCue(value: string, query: string): CueMatch[] {
  const needle = foldedText(query.trim()).text;
  if (!needle) return [];
  const { text, spans } = foldedText(value);
  const result: CueMatch[] = [];
  let from = 0;
  for (let at = text.indexOf(needle, from); at >= 0; at = text.indexOf(needle, from)) {
    const first = spans[at], last = spans[at + needle.length - 1];
    const previous = result[result.length - 1];
    if (previous && first.start < previous.end) previous.end = Math.max(previous.end, last.end);
    else result.push({ start: first.start, end: last.end });
    from = at + needle.length;
  }
  return result;
}
