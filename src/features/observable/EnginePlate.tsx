import s from './Observable.module.css';
import type { CaseLocale } from './caseRegistry';

/** Deliberately schematic public diagrams, not recordings of private assets. */
export function EnginePlate({ kind, locale, instance = 'home' }: { kind: 'matter' | 'spatial'; locale: CaseLocale; instance?: string }) {
  const es = locale === 'es';
  const grid = `engine-grid-${kind}-${instance}`;
  const ray = `engine-ray-${kind}-${instance}`;
  return (
    <div className={s.schematicPlate} aria-hidden="true">
      <svg viewBox="0 0 480 340" fill="none" focusable="false">
        <defs>
          <pattern id={grid} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" stroke="rgba(241,247,254,0.06)" strokeWidth="1" />
          </pattern>
          <linearGradient id={ray} x1="64" y1="170" x2="416" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#87dbff" stopOpacity=".4" />
            <stop offset=".5" stopColor="#87dbff" />
            <stop offset="1" stopColor="#e8c48b" />
          </linearGradient>
        </defs>
        <rect width="480" height="340" fill={`url(#${grid})`} />
        <g stroke="rgba(241,247,254,.19)" strokeDasharray="4 6"><path d="M30 170H450M240 28V312" /></g>
        {kind === 'matter' ? <>
          {[55,83,111].map((r,i)=><ellipse key={r} cx="240" cy="170" rx={r} ry={r*.72} transform={`rotate(${-23+i*21} 240 170)`} stroke={i===1?'#e8c48b':'#87dbff'} strokeOpacity=".47" strokeWidth="1.4" />)}
          <path d="M46 212 C115 90 185 252 240 170 C295 90 365 250 434 128" stroke={`url(#${ray})`} strokeWidth="2" />
          <path d="M46 134 C122 208 187 96 240 170 C293 244 358 132 434 206" stroke="#87dbff" strokeOpacity=".45" strokeWidth="1.25" />
          <circle cx="240" cy="170" r="5" fill="#e8c48b" />
          <g fill="#bed5e6" fontSize="11" fontFamily="ui-monospace,monospace" letterSpacing="1"><text x="36" y="44">{es?'01 MODELO':'01 MODEL'}</text><text x="188" y="44">{es?'02 SOLUCIÓN':'02 SOLVER'}</text><text x="336" y="44">{es?'03 PRUEBA':'03 VERIFY'}</text></g>
        </> : <>
          <g stroke="#587c96" strokeWidth="1.3" strokeDasharray="3 4"><path d="M60 170H120M360 170H420" /><rect x="28" y="122" width="68" height="96" rx="2" /><path d="M49 150h26v39H49zM40 198h44" /></g>
          <g stroke="#87dbff" strokeWidth="1.5" fill="rgba(135,219,255,0.08)">
            <path d="M240 62 350 126 350 224 240 288 130 224 130 126Z" />
            <path d="M240 62v226M130 126l220 98M350 126 130 224M130 126l110 64 110-64M130 224l110-34 110 34M240 62l110 162M240 62 130 224" />
          </g>
          <path d="M240 62 350 126 240 190 130 126Z" fill="#87dbff" fillOpacity=".15" stroke="#e8c48b" strokeWidth="1.8" />
          <g fill="#e8c48b">{[[240,62],[350,126],[350,224],[240,288],[130,224],[130,126],[240,190]].map(([x,y])=><circle key={`${x},${y}`} cx={x} cy={y} r="3" />)}</g>
          <rect x="383" y="124" width="69" height="92" stroke="#e8c48b" strokeOpacity=".7" fill="#102135" />
          <path d="m398 149 5 5 10-13m-15 30 5 5 10-13m-15 30 5 5 10-13M419 149h22M419 171h22M419 193h22" stroke="#e8c48b" strokeWidth="1.4" />
          <g fill="#bed5e6" fontSize="10" fontFamily="ui-monospace,monospace" letterSpacing="1"><text x="26" y="44">{es?'01 FUENTE':'01 SOURCE'}</text><text x="190" y="44">{es?'02 MALLA':'02 MESH'}</text><text x="330" y="44">{es?'03 VALIDAR':'03 VALIDATE'}</text></g>
        </>}
      </svg>
      <p className={s.schematicTag}>{kind==='matter'?(es?'FIG · ESQUEMA COMPUTACIONAL':'FIG · COMPUTATIONAL SCHEMATIC'):(es?'FIG · ESQUEMA DE GEOMETRÍA':'FIG · GEOMETRY SCHEMATIC')}</p>
    </div>
  );
}
