// pnpm contract:sync [--check]
// Copia o OpenAPI da API da 001 (GET /docs/json) para tests/contract/openapi-001.json, que valida
// as fixtures do MSW. Com --check, só compara com a cópia versionada (usado no CI).
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const API_URL = process.env.API_URL ?? 'http://localhost:3000';
const TARGET = fileURLToPath(new URL('../tests/contract/openapi-001.json', import.meta.url));
const isCheck = process.argv.includes('--check');

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function sortKeys(value: Json): Json {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys(value[key] as Json)]),
    );
  }
  return value;
}

async function fetchSpec(): Promise<string> {
  const url = `${API_URL}/docs/json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`GET ${url} respondeu ${response.status}`);
  const spec = (await response.json()) as Json;
  return `${JSON.stringify(sortKeys(spec), null, 2)}\n`;
}

async function readCurrent(): Promise<string | undefined> {
  try {
    return await readFile(TARGET, 'utf8');
  } catch {
    return undefined;
  }
}

async function main(): Promise<number> {
  const latest = await fetchSpec();

  if (isCheck) {
    if ((await readCurrent()) !== latest) {
      console.error('cópia do OpenAPI desatualizada: rode pnpm contract:sync');
      return 1;
    }
    console.log('cópia do OpenAPI em dia');
    return 0;
  }

  await writeFile(TARGET, latest);
  console.log(`OpenAPI gravado em ${TARGET}`);
  return 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
