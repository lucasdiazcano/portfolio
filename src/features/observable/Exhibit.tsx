import { useLocale } from 'next-intl';
import Image from 'next/image';
import { useId } from 'react';
import { artifacts, type ArtifactId } from './artifacts';
import s from './Observable.module.css';

export function Exhibit({ id, hero = false, priority = false, view, poster }: { id: ArtifactId; hero?: boolean; priority?: boolean; view?: 'case' | 'profile' | 'archive'; poster?: string }) {
  const instructions = useId();
  const es = useLocale() === 'es';
  const spec = artifacts[id];
  const profileMatter = view === 'profile' && id === 'identity';
  const name = profileMatter ? (es ? 'Escultura procedural de materia' : 'Procedural matter sculpture') : 'name' in spec ? spec.name : spec.tag;
  return <div className={`${s.field} ${hero ? s.heroField : ''}`} data-observable={id} data-observable-view={view} data-composition={hero ? 'hero' : 'object'}
    style={{ '--exhibit-light': spec.light, '--exhibit-key': spec.key } as React.CSSProperties}>
    <span className={s.tick} /><span className={s.axis} /><span className={s.aura} />
    {hero && id === 'identity' ? <picture>
      <source media="(max-width: 680px)" srcSet="/observable/matter-cloud-narrow.webp" />
      <Image className={s.poster} src="/observable/matter-cloud-wide.webp" alt="" fill loading="eager" fetchPriority="high"
        sizes="100vw" unoptimized />
    </picture> : <Image className={s.poster} src={poster ?? `/observable/${id}.webp`} alt="" fill priority={priority}
      sizes="(max-width: 750px) 100vw, 58vw" unoptimized />}
    {!hero && <span className={s.fieldLabel} aria-hidden="true">{profileMatter ? 'PRISMA / LIVE MATTER' : artifacts[id].tag}</span>}
    <button className={s.orbitControl} type="button" data-object-orbit
      aria-label={es ? `Girar modelo 3D: ${name}` : `Rotate 3D model: ${name}`}
      aria-describedby={instructions}>
      <span aria-hidden="true"><b>↻</b> {es ? 'Arrastrá para girar' : 'Drag to rotate'}</span>
    </button>
    <button className={s.orbitReset} type="button" data-object-reset
      aria-label={es ? `Restablecer orientación: ${name}` : `Reset orientation: ${name}`}
      title={es ? 'Restablecer orientación' : 'Reset orientation'}>
      <span aria-hidden="true">↺</span>
    </button>
    {(hero || profileMatter) && id === 'identity' && <button className={s.prismControl} type="button" data-prism-pause
      aria-pressed="false" aria-label={es ? 'Pausar la metamorfosis de Prisma' : 'Pause Prisma’s metamorphosis'}>
      <span aria-hidden="true"><b>Ⅱ</b><i>▶</i></span>
    </button>}
    <span id={instructions} className={s.visuallyHidden}>{es ? 'Arrastrá o usá las flechas. Inicio o el botón de restablecer recuperan la vista.' : 'Drag or use the arrow keys. Home or the reset button restores the view.'}</span>
  </div>;
}
