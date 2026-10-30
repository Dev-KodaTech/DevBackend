import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

// SC-008: chunk inicial ≤ 220 kB gzip; Recharts só em chunks carregados sob demanda.
// Roda sobre o build de produção (`pnpm test:budget` executa `vite build` antes).

const DIST = resolve(import.meta.dirname, '../../dist');
const BUDGET_BYTES = 220 * 1024;

interface ManifestChunk {
  file: string;
  name?: string;
  isEntry?: boolean;
  imports?: string[];
  dynamicImports?: string[];
  css?: string[];
}

type Manifest = Record<string, ManifestChunk>;

const manifestPath = resolve(DIST, '.vite/manifest.json');

const readManifest = (): Manifest => JSON.parse(readFileSync(manifestPath, 'utf8')) as Manifest;

const gzipSize = (file: string): number => gzipSync(readFileSync(resolve(DIST, file))).length;

/** Chaves do entry e de todos os imports estáticos, recursivamente. */
const staticGraph = (manifest: Manifest): string[] => {
  const entry = Object.entries(manifest).find(([, chunk]) => chunk.isEntry === true);
  if (entry === undefined) throw new Error('manifest sem entry');
  const visited = new Set<string>();
  const visit = (key: string) => {
    if (visited.has(key)) return;
    visited.add(key);
    manifest[key]?.imports?.forEach(visit);
  };
  visit(entry[0]);
  return [...visited];
};

const mentionsRecharts = (chunk: ManifestChunk, key: string): boolean =>
  /recharts/i.test(key) ||
  /recharts/i.test(chunk.name ?? '') ||
  /recharts/i.test(chunk.file) ||
  /recharts/i.test(readFileSync(resolve(DIST, chunk.file), 'utf8'));

describe('orçamento do bundle', () => {
  it('build de produção existe', () => {
    expect(existsSync(manifestPath), 'rode `pnpm test:budget` (vite build antes)').toBe(true);
  });

  it('index.html + entry + imports estáticos (com CSS) ≤ 220 kB gzip', () => {
    const manifest = readManifest();
    const files = new Set<string>(['index.html']);
    for (const key of staticGraph(manifest)) {
      const chunk = manifest[key];
      if (chunk === undefined) continue;
      files.add(chunk.file);
      chunk.css?.forEach((css) => files.add(css));
    }
    const total = [...files].reduce((sum, file) => sum + gzipSize(file), 0);
    expect(total, `inicial = ${(total / 1024).toFixed(1)} kB gzip`).toBeLessThanOrEqual(
      BUDGET_BYTES,
    );
  });

  it('recharts não está entre os imports estáticos do entry', () => {
    const manifest = readManifest();
    const offenders = staticGraph(manifest).filter((key) => {
      const chunk = manifest[key];
      return chunk !== undefined && mentionsRecharts(chunk, key);
    });
    expect(offenders).toEqual([]);
  });
});
