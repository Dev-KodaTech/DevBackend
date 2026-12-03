import eslint from '@eslint/js';
import checkFile from 'eslint-plugin-check-file';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Tabela de imports proibidos por camada: specs/002-frontend-web/research.md §17.
const UI_LIBRARIES = [
  'react',
  'react/*',
  'react-*',
  'react-*/*',
  '@tanstack/*',
  'zustand',
  'zustand/*',
  'react-aria-components',
  'react-aria-components/*',
  'recharts',
  'recharts/*',
];

const ZOD = ['zod', 'zod/*'];

const layer = (name) => [`**/${name}`, `**/${name}/**`];

const MAIN = {
  group: layer('main'),
  message: 'Só src/main faz a composição; ninguém importa main.',
};

const restrictImports = (groups) => [
  'error',
  {
    patterns: [...groups, MAIN],
  },
];

const INTERFACE_GROUPS = [
  {
    group: layer('infrastructure'),
    message: 'A interface não importa infrastructure; a ligação é feita em src/main.',
  },
  {
    // Um barrel importado pelo shell leva todos os componentes (e o react-aria deles) para o
    // chunk inicial e estoura o orçamento do SC-008 (.specify/bugs/bundle-budget-redesign).
    regex: '(^|/)components/ui(/index)?$|^\\.{1,2}/ui(/index)?$',
    message: 'Importe cada componente de UI pelo próprio arquivo (ex.: ../ui/button), sem barrel.',
  },
];

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      'dist/',
      'coverage/',
      'playwright-report/',
      'test-results/',
      'tests/public/',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/only-throw-error': 'error',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'typeLike', format: ['PascalCase'] },
        { selector: 'method', format: ['camelCase'] },
        // Funções em PascalCase são componentes React; as demais (inclusive hooks) em camelCase.
        { selector: 'function', format: ['camelCase', 'PascalCase'] },
        {
          selector: 'variable',
          types: ['boolean'],
          format: ['PascalCase'],
          prefix: ['is', 'has', 'should', 'can', 'was'],
        },
      ],
    },
  },
  {
    files: ['src/**/*.tsx', 'tests/component/**/*.tsx'],
    ...jsxA11y.flatConfigs.strict,
    languageOptions: {
      ...jsxA11y.flatConfigs.strict.languageOptions,
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'tests/component/**/*.{ts,tsx}'],
    ...reactHooks.configs.flat['recommended-latest'],
  },
  {
    files: ['**/*.js'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    plugins: { 'check-file': checkFile },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx,js}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { '{src,tests,scripts}/**/': 'KEBAB_CASE' }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/main/**'],
    rules: {
      'no-restricted-imports': restrictImports([]),
    },
  },
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictImports([
        { regex: '^[^.]', message: 'O domínio não importa pacotes npm.' },
        {
          group: [...layer('application'), ...layer('infrastructure'), ...layer('interface')],
          message: 'O domínio não importa outras camadas.',
        },
      ]),
    },
  },
  {
    files: ['src/application/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictImports([
        {
          group: [...UI_LIBRARIES, ...ZOD],
          message: 'A camada de aplicação depende só de portas e do domínio.',
        },
        {
          group: [...layer('infrastructure'), ...layer('interface')],
          message: 'A aplicação não importa infrastructure nem interface.',
        },
      ]),
    },
  },
  {
    files: ['src/infrastructure/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictImports([
        {
          group: UI_LIBRARIES,
          message: 'A infraestrutura não depende de bibliotecas de interface.',
        },
        { group: layer('interface'), message: 'A infraestrutura não importa interface.' },
      ]),
    },
  },
  {
    files: ['src/interface/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictImports(INTERFACE_GROUPS),
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'A interface acessa a API só pelas portas (hooks de query).' },
      ],
    },
  },
  {
    files: ['src/interface/session/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictImports([
        ...INTERFACE_GROUPS,
        {
          group: layer('queries'),
          message: 'O store de sessão não guarda dado de API (sem interface/queries).',
        },
      ]),
    },
  },
  {
    files: ['src/interface/queries/result-bridge.ts'],
    rules: {
      // Único ponto que converte Result em rejeição para o TanStack Query (plan.md, Princípio III).
      '@typescript-eslint/only-throw-error': 'off',
    },
  },
  prettier,
);
