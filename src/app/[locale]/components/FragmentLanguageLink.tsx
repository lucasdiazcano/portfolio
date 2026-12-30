'use client';

import { useSyncExternalStore, type SyntheticEvent } from 'react';
import type { FragmentRoute } from './fragmentLanguageRoutes';

const serverHash = () => '';
const readHash = () => window.location.hash;
const subscribers = new Set<() => void>();
function subscribe(notify: () => void) {
  subscribers.add(notify);
  window.addEventListener('hashchange', notify);
  window.addEventListener('popstate', notify);
  window.addEventListener('pageshow', notify);
  return () => {
    subscribers.delete(notify);
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('popstate', notify);
    window.removeEventListener('pageshow', notify);
  };
}

export function FragmentLanguageLink({ route, locale, anchors, className }: { route: FragmentRoute; locale: 'en' | 'es'; anchors: readonly string[]; className: string }) {
  const currentHash = useSyncExternalStore(subscribe, readHash, serverHash);
  const base = `/${locale}${route}`;
  const safe = (hash: string) => anchors.some((anchor) => '#' + anchor === hash) ? hash : '';
  // pushState/replaceState do not dispatch hashchange. Refresh the native
  // href at the point of use, including modifier and context-menu actions.
  const sync = (event: SyntheticEvent<HTMLAnchorElement>) => {
    event.currentTarget.setAttribute('href', base + safe(readHash()));
    // Synchronize React's snapshot as well as the native href. Otherwise a
    // later hashchange back to the prior snapshot could leave a stale DOM
    // attribute after a silent replaceState + interaction.
    subscribers.forEach((notify) => notify());
  };
  return (
    <a className={className} href={base + safe(currentHash)} hrefLang={locale} lang={locale}
      onFocus={sync} onPointerDown={sync} onClick={sync} onAuxClick={sync} onContextMenu={sync} data-fragment-language-link>
      <span aria-hidden="true">{locale.toUpperCase()}</span>{locale === 'es' ? 'Español' : 'English'}
    </a>
  );
}
