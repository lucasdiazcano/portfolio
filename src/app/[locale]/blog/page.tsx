'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Exhibit } from '@/features/observable/Exhibit';
import display from '@/features/observable/Observable.module.css';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { PortfolioNav, PortfolioFooter } from '../components/PortfolioNav';
import BlogForm from '../components/BlogForm';
import { deletePost, getPosts } from '../actions/blog';
import editorial from '../components/Editorial.module.css';
import s from '../components/FieldNotes.module.css';

export interface BlogEntry {
  id: number;
  title: string;
  description: string;
  image: string | null;
  createdAt: Date | null;
}

function ArchiveCard({ post, featured, locale, onDelete }: { post: BlogEntry; featured: boolean; locale: 'es' | 'en'; onDelete: (id: number) => void }) {
  const es = locale === 'es';
  const [deleting, setDeleting] = useState(false);
  const when = post.createdAt ? new Date(post.createdAt) : null;
  const excerpt = post.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const max = featured ? 215 : 130;

  async function remove() {
    if (!window.confirm(es ? '¿Querés eliminar esta entrada?' : 'Delete this entry?')) return;
    setDeleting(true);
    try {
      const result = await deletePost(post.id);
      if (result.success) onDelete(post.id);
      else window.alert(es ? 'No se pudo eliminar la entrada.' : 'Could not delete the entry.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <article className={featured ? s.featurePost : s.archiveRow}>
      <Link href={`/blog/${post.id}`} className={s.cardLink}>
        {featured && <div className={s.postArt}>
          {post.image ? <Image src={post.image} alt="" fill sizes="(max-width: 700px) 90vw, 48vw" /> : <div className={s.cardGlyph} aria-hidden><span>LD / LOG</span><strong>{String(post.id).padStart(3, '0')}</strong></div>}
        </div>}
        <div className={s.postCopy}>
          <p className={s.kicker}>{featured && (es ? 'Última publicación / ' : 'Latest entry / ')}{when ? <time dateTime={when.toISOString()}>{new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(when)}</time> : es ? 'Sin fecha' : 'Undated'}</p>
          <h3>{post.title}</h3>
          {excerpt && <p className={s.excerpt}>{excerpt.slice(0, max)}{excerpt.length > max ? '…' : ''}</p>}
          <span className={s.readLabel}>{es ? 'Leer entrada' : 'Read entry'} <span aria-hidden>↗</span></span>
        </div>
      </Link>
      {process.env.NODE_ENV === 'development' && <button type="button" className={s.control} onClick={remove} disabled={deleting}>{deleting ? (es ? 'Eliminando…' : 'Deleting…') : (es ? 'Eliminar entrada' : 'Delete entry')}</button>}
    </article>
  );
}

export default function BlogPage() {
  const locale = useLocale() === 'es' ? 'es' : 'en';
  const es = locale === 'es';
  const t = useTranslations('blog');
  const [posts, setPosts] = useState<BlogEntry[]>([]);
  const [state, setState] = useState<'loading' | 'complete' | 'failed'>('loading');
  const [showForm, setShowForm] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getPosts().then(
      (data) => { if (!cancelled) { setPosts(data); setState('complete'); } },
      () => { if (!cancelled) setState('failed'); },
    );
    return () => { cancelled = true; };
  }, [attempt]);

  async function refreshAfterCreate() {
    setShowForm(false);
    try {
      const data = await getPosts();
      setPosts(data);
      setState('complete');
    } catch {
      setState('failed');
    }
  }

  return (
    <div className={`${editorial.shell} ${s.shell}`}>
      <div className={editorial.wrap}>
        <PortfolioNav locale={locale} current="/blog" />
        <main id="portfolio-main" tabIndex={-1} className={s.content}>
          <header className={s.archiveIntro}>
            <div><p className={s.kicker}>03 / {es ? 'Archivo personal' : 'Personal archive'}</p><h1 className={s.title}>{es ? 'Cuaderno' : 'Field notes'}<span>.</span></h1><p className={s.lead}>{t('description')}</p></div>
            <div className={s.archiveStat}><span>{state === 'complete' ? String(posts.length).padStart(2, '0') : '—'}</span><span className={s.kicker}>{es ? 'Entradas' : 'Entries'}</span></div>
          </header>
          <div className={display.readerBand}><Exhibit id="archive" view="archive"/></div>
          {process.env.NODE_ENV === 'development' && <div className={s.devPanel}>
            <button type="button" className={s.control} onClick={() => setShowForm(!showForm)} aria-expanded={showForm} aria-controls="new-entry-form">{showForm ? (es ? 'Cancelar' : 'Cancel') : (es ? 'Nueva entrada' : 'New entry')}</button>
            {showForm && <div id="new-entry-form"><BlogForm onCancel={() => setShowForm(false)} onSuccess={refreshAfterCreate} /></div>}
          </div>}
          {state === 'loading' ? <p className={s.notice} role="status">{es ? 'Cargando entradas…' : 'Loading entries…'}</p> : state === 'failed' ? <div className={s.notice}><p role="status">{es ? 'No se pudo abrir el archivo.' : 'The archive couldn’t be loaded.'}</p><button className={s.control} type="button" onClick={() => { setState('loading'); setAttempt(value=>value+1); }}>{es ? 'Reintentar' : 'Try again'}</button></div> : !posts.length ? <p className={s.notice}>{es ? 'No hay entradas disponibles por ahora.' : 'No entries available yet.'}</p> : <>
            <section aria-labelledby="latest"><h2 id="latest" className={s.sectionLabel}>{es ? 'En portada' : 'On the cover'}</h2><ArchiveCard key={posts[0].id} post={posts[0]} featured locale={locale} onDelete={(id) => setPosts((items) => items.filter((post) => post.id !== id))} /></section>
            {posts.length > 1 && <section className={s.previous} aria-labelledby="previous"><h2 id="previous" className={s.sectionLabel}>{es ? 'Entradas anteriores' : 'Earlier entries'}</h2><div className={s.archiveRows}>{posts.slice(1).map((post) => <ArchiveCard key={post.id} post={post} featured={false} locale={locale} onDelete={(id) => setPosts((items) => items.filter((item) => item.id !== id))} />)}</div></section>}
          </>}
        </main>
        <PortfolioFooter locale={locale} />
      </div>
    </div>
  );
}
