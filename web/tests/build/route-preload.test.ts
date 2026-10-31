import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROTECTED_PATHS } from '../../src/interface/router/protected-paths';

// SC-008: o chunk da tela da URL inicial é pedido junto com o entry, não depois dele
// (scripts/vite-route-preload.ts). Roda sobre o build de produção.

const DIST = resolve(import.meta.dirname, '../../dist');
const ROUTES = [...PROTECTED_PATHS, '/login', '/cadastro'];

const html = (): string => readFileSync(resolve(DIST, 'index.html'), 'utf8');

const preloadFile = (): string => {
  const file = readdirSync(resolve(DIST, 'assets')).find((name) =>
    /^route-preload-.+\.js$/.test(name),
  );
  if (file === undefined) throw new Error('route-preload ausente em dist/assets');
  return file;
};

const preloadMap = (): Record<string, string[]> => {
  const source = readFileSync(resolve(DIST, 'assets', preloadFile()), 'utf8');
  const json = /const m=(\{.*?\});/.exec(source)?.[1];
  if (json === undefined) throw new Error('mapa de rotas não encontrado no route-preload');
  return JSON.parse(json) as Record<string, string[]>;
};

describe('pré-carregamento da tela inicial', () => {
  it('index.html carrega o route-preload (externo, CSP) antes do entry', () => {
    const page = html();
    const preload = page.indexOf(`<script defer src="/assets/${preloadFile()}"></script>`);
    const entry = page.indexOf('<script type="module"');
    expect(preload).toBeGreaterThanOrEqual(0);
    expect(preload).toBeLessThan(entry);
  });

  it.each(ROUTES)('%s pré-carrega o chunk da sua tela', (route) => {
    const files = preloadMap()[route];
    expect(files?.[0]).toMatch(/^\/assets\/.+-screen-.+\.js$/);
  });

  it('não repete o que o index.html já carrega', () => {
    const initial = [...html().matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(
      ([, file]) => file,
    );
    for (const files of Object.values(preloadMap())) {
      expect(files.filter((file) => initial.includes(file))).toEqual([]);
    }
  });

  it('recharts nunca é pré-carregado', () => {
    for (const files of Object.values(preloadMap())) {
      expect(files.filter((file) => /quote-chart|recharts/i.test(file))).toEqual([]);
    }
  });
});
