import { FragmentLanguageLink } from '../components/FragmentLanguageLink';
import { isFragmentRoute } from '../components/fragmentLanguageRoutes';
import styles from '../components/StationChrome.module.css';

// The detailed case/archive server routes opt in with an exact list of their
// own anchors. Other routes never import the client hash subscription.
export function CaseLanguage({ route, locale, anchors }: { route: string; locale: 'en' | 'es'; anchors: readonly string[] }) {
  if (!isFragmentRoute(route)) throw new Error(`Unsupported case language route: ${route}`);
  return <FragmentLanguageLink route={route} locale={locale === 'en' ? 'es' : 'en'} anchors={anchors} className={styles.language} />;
}
