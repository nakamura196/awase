import { readFileSync } from 'node:fs';
import path from 'node:path';
import { notFound } from 'next/navigation';
import CookbookRecipeContent from '@/components/page/CookbookRecipeContent';
import { setRequestLocale } from 'next-intl/server';
import { LOCALES, alternatesFor } from '@/lib/site';
import { RECIPES, recipeById } from '@/lib/cookbook';
import type { Metadata } from 'next';

export default async function CookbookRecipePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!recipeById(id)) notFound();
  // The page shows the TEI source, so read it at build time
  const source = readFileSync(path.join(process.cwd(), 'public', 'cookbook', `${id}.xml`), 'utf8');
  return <CookbookRecipeContent id={id} source={source} />;
}

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => RECIPES.map((r) => ({ locale, id: r.id })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  const r = recipeById(id);
  if (!r) return {};
  const lang = locale === 'en' ? 'en' : 'ja';
  return {
    title: r.title[lang],
    description: r.summary[lang],
    alternates: alternatesFor(locale, `cookbook/${id}/`),
  };
}
