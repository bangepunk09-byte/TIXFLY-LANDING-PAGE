import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Calendar, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CmsBlogArticle, CmsBlogCategory } from '../data/cms';
import { ScrollReveal } from '../components/ScrollReveal';
import { SmoothImage } from '../components/SmoothImage';
import { useCmsData } from '../hooks/useCmsData';
import { useLanguage } from '../lib/i18n';

type BlogCategory = 'All' | CmsBlogCategory;

const BLOG_CATEGORIES: BlogCategory[] = ['All', 'Ticketing', 'Operations', 'Growth', 'Product'];

export function BlogPage() {
  const cms = useCmsData();
  const { isId } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<BlogCategory>('All');
  const [activeArticle, setActiveArticle] = useState<CmsBlogArticle | null>(null);

  const filteredArticles = useMemo(() => {
    if (selectedCategory === 'All') return cms.blogArticles;
    return cms.blogArticles.filter((a) => a.category === selectedCategory);
  }, [cms.blogArticles, selectedCategory]);

  if (activeArticle) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[112px]">
        <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => setActiveArticle(null)}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Kembali ke Blog' : 'Back to Blog'}</span>
          </button>

          <div className="mt-8 overflow-hidden rounded-[24px] border border-border">
            <SmoothImage
              src={activeArticle.image}
              alt={activeArticle.imageAlt}
              referrerPolicy="no-referrer"
              wrapperClassName="w-full"
              className="aspect-[16/9] w-full object-cover"
            />
          </div>

          <div className="mt-8">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted">
              <span className="rounded-full bg-soft-purple px-3 py-1 text-brand dark:text-white">
                {activeArticle.category}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {activeArticle.date}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {activeArticle.readTime}
              </span>
            </div>

            <h1 className="mt-4 text-[clamp(1.9rem,3.6vw,2.75rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink">
              {activeArticle.title}
            </h1>
            <p className="mt-3 text-sm font-medium text-muted">
              By {activeArticle.author}
            </p>

            <div className="mt-8 space-y-5 border-t border-border pt-8 text-base leading-relaxed text-ink/90">
              {activeArticle.content.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-12 rounded-[22px] border border-border bg-surface2/60 p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  {isId ? 'Siap menyelenggarakan event berikutnya?' : 'Ready to run your next event?'}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {isId
                    ? 'Hitung estimasi pendapatan atau jelajahi event aktif di TixFly.'
                    : 'Estimate your payout or explore live events on TixFly.'}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2.5 sm:mt-0 sm:shrink-0">
                <Link
                  to="/#revenue-calculator"
                  className="inline-flex h-10 items-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
                >
                  {isId ? 'Kalkulator' : 'Calculator'}
                </Link>
                <Link
                  to="/create-event"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-semibold text-white transition-colors hover:bg-brand-hover"
                >
                  <span>{isId ? 'Buat Event' : 'Create Event'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </article>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[112px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h1 className="text-[clamp(2.15rem,4vw,3.35rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
              TixFly Blog
            </h1>
            <p className="mt-3 text-base text-muted sm:text-lg">
              {isId
                ? 'Panduan praktis seputar ticketing event, kelancaran operasional gate, dan cara meningkatkan penjualan tiket.'
                : 'Practical playbooks on event ticketing, smooth gate operations, and selling out faster.'}
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface2/80 p-1">
            {BLOG_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`relative h-9 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    active ? 'text-white' : 'text-ink/80 hover:text-brand'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="blog-category-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-brand shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{category}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredArticles.map((article, idx) => (
            <ScrollReveal key={article.id} delay={Math.min((idx % 6) * 0.05, 0.25)} className="h-full">
              <article
                onClick={() => {
                  setActiveArticle(article);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="tixfly-card group flex h-full cursor-pointer flex-col overflow-hidden"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-surface2">
                  <SmoothImage
                    src={article.image}
                    alt={article.imageAlt}
                    referrerPolicy="no-referrer"
                    wrapperClassName="h-full w-full"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted">
                    <span className="font-bold text-brand dark:text-lime">{article.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{article.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.readTime}</span>
                  </div>

                  <h2 className="mt-2.5 text-lg font-bold leading-snug tracking-tight text-ink transition-colors group-hover:text-brand line-clamp-2">
                    {article.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted line-clamp-3">
                    {article.excerpt}
                  </p>

                  <div className="mt-auto pt-5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand dark:text-white transition-transform group-hover:translate-x-0.5">
                      <span>{isId ? 'Baca Artikel' : 'Read Article'}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </main>
  );
}
