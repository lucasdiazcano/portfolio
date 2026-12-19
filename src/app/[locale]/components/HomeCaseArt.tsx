type Kind = 'wiel' | 'bank' | 'analysis' | 'core';

// Original vector emblems. No product data or third-party branding is implied.
export function HomeCaseArt({ kind }: { kind: Kind }) {
  if (kind === 'wiel') {
    return <svg viewBox="0 0 520 260" fill="none" aria-hidden="true">
      <path d="m73 78 205-51 169 105-201 53zM73 102l173 108 201-53M73 127l173 108 201-53" stroke="#6088aa" strokeWidth="1.3" />
      <path d="m93 86 30 20 12-8 15 17 18-38 15 65 18-22 13 28 13-58 23 24 18 12 13-21 14 32 18-66 21 89 18-34 20 15 17-24 16 9 24-7" stroke="#9fe0ff" strokeLinejoin="round" strokeWidth="3" />
      <path d="m330 48 90-22m-78 35 56-14M92 162l27 16m-33-5 28 18" stroke="#3f678a" strokeWidth="1.4" />
      <circle cx="313" cy="66" r="4" fill="#edf6ff" />
    </svg>;
  }
  if (kind === 'bank') {
    return <svg viewBox="0 0 300 152" fill="none" aria-hidden="true">
      <path d="m54 46 103-25 83 47-104 25zm0 20 82 48 104-26M54 86l82 47 104-26" stroke="#709bbd" strokeWidth="1.6" />
      <path d="m72 50 34 20 42-11 23 14 52-14" stroke="#a5dfff" strokeWidth="3" />
      <circle cx="148" cy="59" r="4" fill="#ebf7ff" />
    </svg>;
  }
  if (kind === 'analysis') {
    return <svg viewBox="0 0 300 152" fill="none" aria-hidden="true">
      <path d="M48 112h208M76 31v100" stroke="#7697b5" />
      <path d="m75 94 32-6 16-28 29 27 26-41 24 13 23-33" stroke="#afe4ff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M92 112V99m28 13V74m28 38V98m28 14V62m28 50V68m28 44V49" stroke="#416d97" strokeWidth="11" />
      <circle cx="178" cy="46" r="4" fill="#edf6ff" />
    </svg>;
  }
  return <svg viewBox="0 0 300 152" fill="none" aria-hidden="true">
    <path d="m98 44 58-15 54 31-59 15zm0 0v59l53 30 59-15V60m-59 15v58M68 89l30-8m112 12 31-8m-90 48 1 13M98 44 76 31m80-2V9" stroke="#81acd0" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="m118 48 36-9 36 20-39 10z" fill="#335e83" stroke="#9fe0ff" />
    <circle cx="241" cy="85" r="4" fill="#dcefff" /><circle cx="68" cy="89" r="3" fill="#9fe0ff" />
  </svg>;
}
