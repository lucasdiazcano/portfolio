import { useLocale } from 'next-intl';
import Image from 'next/image';
import { useId } from 'react';
import { artifacts, type ArtifactId } from './artifacts';
import s from './Observable.module.css';

export function Exhibit({ id, hero = false, priority = false, view }: { id: ArtifactId; hero?: boolean; priority?: boolean; view?: 'case' | 'profile' | 'archive' }) {
  const instructions = useId();
  const es = useLocale() === 'es';
  const spec = artifacts[id];
  const name = 'name' in spec ? spec.name : spec.tag;
  return <div className={`${s.field} ${hero ? s.heroField : ''}`} data-observable={id} data-observable-view={view} data-composition={hero ? 'hero' : 'object'}
    style={{ '--exhibit-light': spec.light, '--exhibit-key': spec.key } as React.CSSProperties}>
    <span className={s.tick} /><span className={s.axis} /><span className={s.aura} />
    {hero && id === 'identity' ? <picture>
      <source media="(max-width: 680px)" srcSet="/observable/identity-narrow.webp" />
      <Image className={s.poster} src="/observable/identity.webp" alt="" fill loading="eager" fetchPriority="high"
        sizes="100vw" unoptimized />
    </picture> : <Image className={s.poster} src={`/observable/${id}.webp`} alt="" fill priority={priority}
      sizes="(max-width: 750px) 100vw, 58vw" unoptimized />}
    {!hero && <span className={s.fieldLabel} aria-hidden="true">{artifacts[id].tag}</span>}
    <button className={s.orbitControl} type="button" data-object-orbit
      aria-label={es ? `Girar modelo 3D: ${name}` : `Rotate 3D model: ${name}`}
      aria-describedby={instructions}>
      <span aria-hidden="true"><b>↻</b> {es ? 'Arrastrá para girar' : 'Drag to rotate'}</span>
    </button>
    {hero && id === 'identity' && <button className={s.prismControl} type="button" data-prism-pause
      aria-pressed="false" aria-label={es ? 'Pausar la metamorfosis de Prisma' : 'Pause Prisma’s metamorphosis'}>
      <span aria-hidden="true"><b>Ⅱ</b><i>▶</i> <span data-prism-counter>01 / 20</span></span>
    </button>}
    <span id={instructions} className={s.visuallyHidden}>{es ? 'Arrastrá o usá las flechas. Inicio restablece la vista.' : 'Drag or use the arrow keys. Home resets the view.'}</span>
  </div>;
}
