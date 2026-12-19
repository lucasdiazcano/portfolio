import Image from 'next/image';
import { artifacts, type ArtifactId } from './artifacts';
import s from './Observable.module.css';

export function Exhibit({ id, hero = false, priority = false, view }: { id: ArtifactId; hero?: boolean; priority?: boolean; view?: 'case' | 'profile' | 'archive' }) {
  return <div className={`${s.field} ${hero ? s.heroField : ''}`} data-observable={id} data-observable-view={view} data-composition={hero ? 'hero' : 'object'} aria-hidden="true">
    <span className={s.tick} /><span className={s.axis} /><span className={s.aura} />
    <Image className={s.poster} src={`/observable/${id}.webp`} alt="" fill priority={priority} sizes={hero ? '100vw' : '(max-width: 750px) 100vw, 58vw'} unoptimized />
    {!hero && <span className={s.fieldLabel}>{artifacts[id].tag}</span>}
  </div>;
}
