import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// SC-008 (.specify/bugs/bundle-budget-redesign): o shell não pode alcançar, por imports estáticos,
// componentes que só as telas lazy usam. Um barrel em components/ui fazia isso e levava ~29 kB gzip
// (react-aria de TextField, Table, Dialog…) ao chunk inicial. Analisa o código-fonte, sem build.

const WEB = resolve(import.meta.dirname, '../..');
const ENTRY = resolve(WEB, 'src/main/main.tsx');
const UI = resolve(WEB, 'src/interface/components/ui');

/** Componentes usados só dentro das telas carregadas sob demanda. */
const SCREEN_ONLY = ['text-field', 'amount-field', 'table', 'dialog'].map((name) =>
  resolve(UI, `${name}.tsx`),
);

// `import … from '…'` e `export … from '…'` de valores; `import type` some no build. `import()` é lazy.
const STATIC_IMPORT = /^\s*(?:import|export)\s+(?!type\s)[^;]*?\bfrom\s*'([^']+)'/gm;
const SIDE_EFFECT_IMPORT = /^\s*import\s*'([^']+)'/gm;

const resolveRelative = (from: string, specifier: string): string | undefined => {
  const base = resolve(dirname(from), specifier);
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find(
    (candidate) => /\.tsx?$/.test(candidate) && existsSync(candidate),
  );
};

const staticGraph = (entry: string): Set<string> => {
  const visited = new Set<string>();
  const pending = [entry];
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (visited.has(file)) continue;
    visited.add(file);
    const source = readFileSync(file, 'utf8');
    for (const match of [
      ...source.matchAll(STATIC_IMPORT),
      ...source.matchAll(SIDE_EFFECT_IMPORT),
    ]) {
      const specifier = match[1];
      if (specifier === undefined || !specifier.startsWith('.')) continue;
      const target = resolveRelative(file, specifier);
      if (target !== undefined) pending.push(target);
    }
  }
  return visited;
};

describe('grafo estático do entry', () => {
  const graph = staticGraph(ENTRY);

  it('alcança o shell (sanidade da análise)', () => {
    expect(graph.has(resolve(WEB, 'src/interface/components/layout/header.tsx'))).toBe(true);
    expect(graph.has(resolve(UI, 'button.tsx'))).toBe(true);
  });

  it('não passa por barrel de components/ui', () => {
    const barrels = [...graph].filter((file) => /components\/ui\/index\.tsx?$/.test(file));
    expect(barrels.map((file) => relative(WEB, file))).toEqual([]);
  });

  it('não alcança componentes usados só pelas telas lazy', () => {
    SCREEN_ONLY.forEach((file) => expect(existsSync(file), file).toBe(true));
    const offenders = SCREEN_ONLY.filter((file) => graph.has(file));
    expect(offenders.map((file) => relative(WEB, file))).toEqual([]);
  });
});
