import registry from '../../content/cookbook/recipes.json';
import { withBasePath } from '@/lib/basePath';
import { SITE_URL } from '@/lib/site';
import { paneShown, togglePane } from '@/lib/viewerParams';

// The Cookbook: small dummy TEI files, one TEI feature each, listed in content/cookbook/recipes.json.
// To add a recipe, put the TEI at public/cookbook/<id>.xml and describe it in the registry; the pages, the static DTS
// endpoint (scripts/build-cookbook.mjs) and the tests all read the registry.

type Localized = { ja: string; en: string };
export type Locale = keyof Localized;

export interface RecipeCheck {
  /** CSS selector that must match in the viewer */
  selector: string;
  /** the matched element contains this text */
  text?: string;
  /** computed CSS values the matched element must have */
  css?: Record<string, string>;
  /** number of matches (default: at least one) */
  count?: number;
  /** only check that the element exists in the DOM (empty elements have no visible box) */
  attached?: boolean;
}

export interface Recipe {
  id: string;
  category: string;
  /** TEI Guidelines chapter code, e.g. CO for chapter 3 */
  chapter: string;
  /** TEI elements shown, linked to the reference pages */
  elements: string[];
  title: Localized;
  summary: Localized;
  /** options of /viewer for this recipe (the default style is always used) */
  viewer: { dir?: 'v' | 'h'; panes?: string; id?: string };
  /** what proves in the viewer that the feature is displayed */
  expect: RecipeCheck[];
  status: 'supported' | 'unsupported';
  note?: Localized;
}

export interface RecipeCategory {
  id: string;
  /** TEI Guidelines chapter code; omitted when the category has no single chapter of its own */
  chapter?: string;
  title: Localized;
}

export const CATEGORIES = registry.categories as RecipeCategory[];
export const RECIPES = registry.recipes as unknown as Recipe[];

export const recipeById = (id: string): Recipe | undefined => RECIPES.find((r) => r.id === id);
export const recipesOf = (category: string): Recipe[] => RECIPES.filter((r) => r.category === category);

const GUIDELINES = 'https://tei-c.org/release/doc/tei-p5-doc/en/html';
export const chapterUrl = (chapter: string): string => `${GUIDELINES}/${chapter}.html`;
export const elementUrl = (element: string): string => `${GUIDELINES}/ref-${element}.html`;

/** Path of the TEI file, from the site root (no base path) */
export const xmlPathOf = (r: Recipe): string => `/cookbook/${r.id}.xml`;
/** Link to the TEI file inside the site */
export const xmlHrefOf = (r: Recipe): string => withBasePath(xmlPathOf(r));

const withXmlPane = (panes?: string): string => {
  const current = panes ?? null;
  return (paneShown(current, 'xml') ? current : togglePane(current, 'xml')) ?? '';
};

/** The viewer needs an absolute URL for ?u=. `origin` is the site's origin (the page's own origin once mounted) */
export function viewerHrefOf(r: Recipe, origin: string = SITE_URL): string {
  const q = [`u=${encodeURIComponent(origin + withBasePath(xmlPathOf(r)))}`];
  if (r.viewer.dir) q.push(`dir=${r.viewer.dir}`);
  // Recipes open with the XML pane so the markup can be compared with the display (the recipe's own panes stay)
  q.push(`panes=${withXmlPane(r.viewer.panes)}`);
  if (r.viewer.id) q.push(`id=${encodeURIComponent(r.viewer.id)}`);
  return `/viewer?${q.join('&')}`;
}

/** The static DTS endpoint's entry point (built by scripts/build-cookbook.mjs) */
export const dtsEntryUrl = (origin: string = SITE_URL): string => origin + withBasePath('/cookbook/dts/index.json');

/** /dts opened on the Cookbook entry point, optionally on one recipe or category */
export function dtsHrefOf(origin: string = SITE_URL, node?: string): string {
  const base = dtsEntryUrl(origin);
  const q = [`base=${encodeURIComponent(base)}`];
  if (node) q.push(`url=${encodeURIComponent(base.replace(/index\.json$/, `collection/${node}.json`))}`);
  return `/dts?${q.join('&')}`;
}
