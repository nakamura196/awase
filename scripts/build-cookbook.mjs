#!/usr/bin/env node
// Builds a static DTS 1.0 endpoint for the Cookbook recipes from content/cookbook/recipes.json.
// Output: public/cookbook/dts/ (gitignored; run by predev, prebuild, pretest and prelint).
//
// Static hosting cannot read query strings, so every URI template is path style:
//   entry       <base>/cookbook/dts/index.json
//   collection  collection{/id}.json   (root: collection.json, then collection/<category>.json, collection/<recipe>.json)
//   navigation  navigation{/resource}.json
//   document    <base>/cookbook/{resource}.xml
// Ids are plain slugs so that {/id} expansion needs no encoding.
//
// Every URI the files contain is root-relative and includes the site's base path (/awase on GitHub Pages, as in
// next.config.mjs). A root-relative URI means the same thing wherever it is resolved from (the file it appears in, as the
// DTS spec says, or the entry URL, as Awase's DTS browser does), so it is right in collection/core.json and index.json alike.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = resolve(ROOT, 'content/cookbook/recipes.json');
const OUT = resolve(ROOT, 'public/cookbook/dts');
const CONTEXT = 'https://dtsapi.org/context/v1.0.json';
const ROOT_ID = 'cookbook';
const BASE_PATH = process.env.GITHUB_PAGES === 'true' ? '/awase' : '';
const LICENSE = 'https://creativecommons.org/publicdomain/zero/1.0/';

const dc = (title, description) => ({
  title: [{ lang: 'ja', value: title.ja }, { lang: 'en', value: title.en }],
  description: [{ lang: 'ja', value: description.ja }, { lang: 'en', value: description.en }],
  license: [LICENSE],
});

/** Returns { relativePath: jsonObject } for the whole endpoint. */
export function buildEndpoint(registry, basePath = BASE_PATH) {
  const files = {};
  const dts = `${basePath}/cookbook/dts`;
  const recipeNode = (r) => ({
    '@id': r.id,
    '@type': 'Resource',
    title: r.title.en,
    description: r.summary.en,
    dublinCore: dc(r.title, r.summary),
    totalParents: 1,
    totalChildren: 0,
    collection: `${dts}/collection/${r.id}.json`,
    navigation: `${dts}/navigation/${r.id}.json`,
    document: `${basePath}/cookbook/${r.id}.xml`,
  });
  const categoryNode = (c) => {
    const recipes = registry.recipes.filter((r) => r.category === c.id);
    return {
      '@id': c.id,
      '@type': 'Collection',
      title: c.title.en,
      dublinCore: { title: [{ lang: 'ja', value: c.title.ja }, { lang: 'en', value: c.title.en }] },
      totalParents: 1,
      totalChildren: recipes.length,
      collection: `${dts}/collection/${c.id}.json`,
    };
  };
  const rootNode = {
    '@id': ROOT_ID,
    '@type': 'Collection',
    title: 'Awase Cookbook',
    description: 'Small dummy TEI P5 files, one TEI feature each, organised by TEI Guidelines chapter.',
    dublinCore: { title: [{ value: 'Awase Cookbook' }], license: [LICENSE] },
    totalParents: 0,
    totalChildren: registry.categories.length,
    collection: `${dts}/collection.json`,
  };
  const head = { '@context': CONTEXT, dtsVersion: '1.0' };

  files['index.json'] = {
    '@context': CONTEXT,
    dtsVersion: '1.0',
    '@id': `${dts}/index.json`,
    '@type': 'EntryPoint',
    collection: `${dts}/collection{/id}.json`,
    navigation: `${dts}/navigation{/resource}.json`,
    document: `${basePath}/cookbook/{resource}.xml`,
  };
  const root = { ...head, ...rootNode, member: registry.categories.map(categoryNode) };
  files['collection.json'] = root;
  files[`collection/${ROOT_ID}.json`] = root;
  for (const c of registry.categories) {
    files[`collection/${c.id}.json`] = {
      ...head,
      ...categoryNode(c),
      member: registry.recipes.filter((r) => r.category === c.id).map(recipeNode),
      parent: [rootNode],
    };
  }
  for (const r of registry.recipes) {
    const cat = registry.categories.find((c) => c.id === r.category);
    const citeTypes = r.citeTypes ?? [];
    const nested = citeTypes.reduceRight((inner, citeType) => [{ '@type': 'CiteStructure', citeType, ...(inner ? { citeStructure: inner } : {}) }], undefined);
    files[`collection/${r.id}.json`] = {
      ...head,
      ...recipeNode(r),
      parent: [categoryNode(cat)],
      ...(nested ? { citationTrees: [{ '@type': 'CitationTree', citeStructure: nested }] } : {}),
    };
    files[`navigation/${r.id}.json`] = {
      ...head,
      '@id': `${dts}/navigation/${r.id}.json`,
      '@type': 'Navigation',
      resource: recipeNode(r),
      member: (r.units ?? []).map((u) => ({
        '@type': 'CitableUnit',
        identifier: u.ref,
        level: u.level,
        ...(u.parent ? { parent: u.parent } : {}),
        citeType: u.citeType,
      })),
    };
  }
  return files;
}

export function readRegistry() {
  return JSON.parse(readFileSync(SRC, 'utf8'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = buildEndpoint(readRegistry());
  rmSync(OUT, { recursive: true, force: true });
  for (const [rel, json] of Object.entries(files)) {
    const file = resolve(OUT, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(json, null, 1) + '\n', 'utf8');
  }
  console.log(`cookbook: ${Object.keys(files).length} DTS files → public/cookbook/dts/`);
}
