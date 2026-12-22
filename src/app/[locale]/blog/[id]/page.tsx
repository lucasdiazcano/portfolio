'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import Image from 'next/image';
import { Exhibit } from '@/features/observable/Exhibit';
import display from '@/features/observable/Observable.module.css';
import { Link, useRouter } from '@/i18n/routing';
import { getPostById, deletePost } from '../../actions/blog';
import { PortfolioNav, PortfolioFooter } from '../../components/PortfolioNav';
import { SafePostBody } from '../../components/SafePostBody';
import editorial from '../../components/Editorial.module.css';
import s from '../../components/FieldNotes.module.css';
import type { BlogEntry } from '../page';

export default function BlogPostPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale() === 'es' ? 'es' : 'en';
  const es = locale === 'es';
  const [result, setResult] = useState<{ route: string; entry: BlogEntry | null; failed?: true } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const id = Number(params.id);
    const route = params.id;
    if (Number.isSafeInteger(id) && id > 0 && /^\d+$/.test(route)) {
      getPostById(id).then(
        (entry) => { if (!cancelled) setResult({ route, entry }); },
        () => { if (!cancelled) setResult({ route, entry: null, failed: true }); },
      );
    } else {
      Promise.resolve().then(() => { if (!cancelled) setResult({ route, entry: null }); });
    }
    return () => { cancelled = true; };
  }, [params.id, attempt]);

  const current = result?.route === params.id ? result : null;
  const post = current?.entry;
  const date = post?.createdAt ? new Date(post.createdAt) : null;

  async function remove() {
    if (!post || !window.confirm(es ? '¿Querés eliminar esta entrada?' : 'Delete this entry?')) return;
    setDeleting(true);
    try {
      const response = await deletePost(post.id);
      if (response.success) router.push('/blog');
      else window.alert(es ? 'No se pudo eliminar la entrada.' : 'Could not delete the entry.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className={`${editorial.shell} ${s.shell}`}>
      <div className={editorial.wrap}>
        <PortfolioNav locale={locale} current={`/blog/${params.id}`} />
        <main id="portfolio-main" tabIndex={-1} className={`${s.content} ${s.reading}`}>
          <Link className={s.backLink} href="/blog"><span aria-hidden>←</span> {es ? 'Volver al archivo' : 'Back to the archive'}</Link>
          <div className={display.readerBand}><Exhibit id="archive" view="archive"/></div>
          {!current ? <p className={s.notice} role="status">{es ? 'Cargando entrada…' : 'Loading entry…'}</p> : current.failed ? <header className={s.articleHeading}>
            <p className={s.kicker}>{es?'Error de lectura':'Read error'}</p>
            <h1>{es?'No se pudo abrir la entrada':'Could not load the entry'}</h1>
            <button type="button" className={s.control} onClick={()=>{ setResult(null); setAttempt(n=>n+1); }}>{es?'Reintentar':'Try again'}</button>
          </header> : !post ? <header className={s.articleHeading}><p className={s.kicker}>404 / {es ? 'Archivo' : 'Archive'}</p><h1>{es ? 'Entrada no disponible' : 'Entry unavailable'}</h1></header> : <article>
            <header className={s.articleHeading}>
              <p className={s.kicker}>{es ? 'Cuaderno' : 'Field notes'} / {String(post.id).padStart(3, '0')}</p>
              <h1>{post.title}</h1>
              <div className={s.byline}><span>{es ? 'Archivo personal' : 'Personal archive'}</span>{date && <time dateTime={date.toISOString()}>{new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(date)}</time>}</div>
            </header>
            {post.image && <figure className={s.articleImage}><Image src={post.image} alt="" fill sizes="(max-width: 800px) 90vw, 860px" priority /></figure>}
            <div className={s.articleBody}><SafePostBody html={post.description} /></div>
            {process.env.NODE_ENV === 'development' && <div className={s.devPanel}><button type="button" className={s.control} disabled={deleting} onClick={remove}>{deleting ? (es ? 'Eliminando…' : 'Deleting…') : (es ? 'Eliminar entrada' : 'Delete entry')}</button></div>}
            <footer className={s.articleFooter}><Link className={s.backLink} href="/blog"><span aria-hidden>←</span> {es ? 'Más del cuaderno' : 'More field notes'}</Link></footer>
          </article>}
        </main>
        <PortfolioFooter locale={locale} />
      </div>
    </div>
  );
}
