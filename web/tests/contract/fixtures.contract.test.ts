import SwaggerParser from '@apidevtools/swagger-parser';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormatsModule, { type FormatsPlugin } from 'ajv-formats';
import { beforeAll, describe, expect, it } from 'vitest';
import { ENDPOINTS, FIXTURE_REGISTRY, type FixtureEntry } from '../msw/fixtures';

// Fidelidade do mock (Princípio IV): cada fixture do MSW é validada contra a cópia do OpenAPI
// da 001 — nunca contra os schemas do próprio cliente.

interface OpenApiDocument {
  paths: Record<
    string,
    Partial<
      Record<
        string,
        { responses?: Record<string, { content?: Record<string, { schema?: object }> }> }
      >
    >
  >;
}

let openapi: OpenApiDocument;
const ajv = new Ajv2020({ strict: false, allErrors: true });
// ajv-formats é CommonJS: sob ESM o default importado é o objeto do módulo.
const addFormats = (addFormatsModule as unknown as { default: FormatsPlugin }).default;
addFormats(ajv);

beforeAll(async () => {
  openapi = (await SwaggerParser.dereference(
    'tests/contract/openapi-001.json',
  )) as unknown as OpenApiDocument;
});

const schemaFor = ({ path, method, status, contentType }: FixtureEntry): object | undefined =>
  openapi.paths[path]?.[method]?.responses?.[String(status)]?.content?.[contentType]?.schema;

describe('fixtures do MSW × OpenAPI da 001', () => {
  it.each(
    FIXTURE_REGISTRY.map(
      (entry) => [entry.method.toUpperCase(), entry.path, entry.status, entry.name, entry] as const,
    ),
  )('%s %s %i (%s)', (_method, _path, _status, _name, entry) => {
    const schema = schemaFor(entry);
    expect(schema, 'combinação inexistente no OpenAPI').toBeDefined();
    const validate = ajv.compile(schema ?? {});
    const isValid = validate(entry.body);
    expect(validate.errors ?? [], JSON.stringify(validate.errors)).toEqual([]);
    expect(isValid).toBe(true);
  });

  it.each(ENDPOINTS)('%s %s tem fixture de sucesso e de problem+json', (method, path) => {
    const entries = FIXTURE_REGISTRY.filter((e) => e.method === method && e.path === path);
    expect(entries.some((e) => e.status < 300 && e.contentType === 'application/json')).toBe(true);

    const hasProblemResponse = Object.values(openapi.paths[path]?.[method]?.responses ?? {}).some(
      (response) => response.content?.['application/problem+json'] !== undefined,
    );
    if (hasProblemResponse) {
      expect(entries.some((e) => e.contentType === 'application/problem+json')).toBe(true);
    }
  });

  it('cobre exatamente os 11 endpoints de negócio', () => {
    const covered = new Set(FIXTURE_REGISTRY.map((e) => `${e.method} ${e.path}`));
    expect([...covered].sort()).toEqual(ENDPOINTS.map(([m, p]) => `${m} ${p}`).sort());
  });
});
