import { careerFactLabels, type CareerRecord } from './careerRegistry';
import styles from './Career.module.css';

export function CareerCaseFacts({ entry, locale }: {entry: CareerRecord; locale: 'es' | 'en'}) {
  const labels = careerFactLabels[locale];
  return <dl className={styles.facts} data-career-facts={entry.id}>
    {(['context','contribution','method'] as const).map(field =>
      <div key={field}>
        <dt>{labels[field]}</dt>
        <dd>{entry[field][locale]}</dd>
      </div>
    )}
  </dl>;
}
