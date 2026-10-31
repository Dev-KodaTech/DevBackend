import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import type { Plugin, ResolvedConfig, Rolldown } from 'vite';

type OutputBundle = Rolldown.OutputBundle;
type OutputChunk = Rolldown.OutputChunk;

/**
 * SC-008: as telas são chunks lazy, e o roteador só os pede depois que o entry baixa e executa
 * (~400 ms de cascata no perfil 150 ms RTT / 1,6 Mbps). Este plugin emite um script clássico
 * pequeno (externo, por causa da CSP `script-src 'self'`) que, assim que chega, adiciona
 * `<link rel="modulepreload">` só para os chunks da tela da URL inicial, em paralelo com o entry.
 */

/** Caminho da rota → módulo da tela (relativo à raiz do projeto). */
export type RouteScreens = Readonly<Record<string, string>>;

export const ROUTE_PRELOAD_NAME = 'route-preload';

const isChunk = (output: OutputBundle[string] | undefined): output is OutputChunk =>
  output?.type === 'chunk';

/** Arquivo do chunk e de todos os seus imports estáticos, recursivamente. */
const staticClosure = (bundle: OutputBundle, fileName: string, into = new Set<string>()) => {
  if (into.has(fileName)) return into;
  into.add(fileName);
  const chunk = bundle[fileName];
  if (isChunk(chunk)) chunk.imports.forEach((file) => staticClosure(bundle, file, into));
  return into;
};

const runtime = (map: Record<string, string[]>): string =>
  `(()=>{const m=${JSON.stringify(map)};` +
  `const f=m[location.pathname.replace(/(.)\\/$/,'$1')];if(!f)return;` +
  `for(const h of f){const l=document.createElement('link');` +
  `l.rel='modulepreload';l.crossOrigin='';l.href=h;document.head.appendChild(l);}})();\n`;

export const routePreload = (screens: RouteScreens): Plugin => {
  let config: ResolvedConfig;
  return {
    name: 'bitcoins:route-preload',
    apply: 'build',
    enforce: 'post',
    configResolved(resolved) {
      config = resolved;
    },
    generateBundle(_options, bundle) {
      const chunks = Object.values(bundle).filter(isChunk);
      const entry = chunks.find((chunk) => chunk.isEntry);
      if (entry === undefined) this.error('route-preload: build sem entry');
      // O entry e seus imports estáticos já vêm do index.html; aqui só o que é da tela.
      const initial = staticClosure(bundle, entry.fileName);

      const map: Record<string, string[]> = {};
      for (const [path, screen] of Object.entries(screens)) {
        const id = resolve(config.root, screen);
        const chunk = chunks.find((candidate) => candidate.facadeModuleId === id);
        if (chunk === undefined) this.error(`route-preload: sem chunk para ${path} (${screen})`);
        map[path] = [...staticClosure(bundle, chunk.fileName)]
          .filter((file) => !initial.has(file))
          .map((file) => config.base + file);
      }

      const source = runtime(map);
      const hash = createHash('sha256').update(source).digest('hex').slice(0, 8);
      const fileName = `${config.build.assetsDir}/${ROUTE_PRELOAD_NAME}-${hash}.js`;
      this.emitFile({ type: 'asset', fileName, source });

      const html = bundle['index.html'];
      if (html?.type !== 'asset' || typeof html.source !== 'string') {
        this.error('route-preload: index.html ausente no bundle');
      }
      // Antes do entry: `defer` executa na ordem do documento, logo que o script chega.
      const tag = `<script defer src="${config.base}${fileName}"></script>\n    `;
      html.source = html.source.replace('<script type="module"', `${tag}<script type="module"`);
    },
  };
};
