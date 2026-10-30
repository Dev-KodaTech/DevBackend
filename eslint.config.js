import eslint from '@eslint/js';
import checkFile from 'eslint-plugin-check-file';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

const LIBRARIES = [
  'fastify',
  'fastify-*',
  '@fastify/*',
  'zod',
  'zod/*',
  '@prisma/*',
  'ioredis',
  'bullmq',
  'argon2',
  'nodemailer',
  '@date-fns/*',
  'date-fns',
  'date-fns/*',
  'uuid',
  'pino',
];

const restrictImports = (groups) => [
  'error',
  {
    patterns: groups.map(({ group, message }) => ({ group, message })),
  },
];

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      'dist/',
      'build/',
      'coverage/',
      'prisma/migrations/',
      'src/generated/',
      '**/*.min.js',
      // Cliente web: pacote independente com lint próprio (web/eslint.config.js)
      'web/',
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
  },
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'typeLike', format: ['PascalCase'] },
        { selector: ['function', 'method'], format: ['camelCase'] },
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
    files: ['**/*.js'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    plugins: { 'check-file': checkFile },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,js}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': [
        'error',
        { '{src,tests,scripts,prisma}/**/': 'KEBAB_CASE' },
      ],
    },
  },
  {
    files: ['src/**/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': restrictImports([
        { group: LIBRARIES, message: 'O domínio não importa bibliotecas.' },
        {
          group: ['**/application/**', '**/infrastructure/**', '**/interface/**'],
          message: 'O domínio não importa outras camadas.',
        },
      ]),
    },
  },
  {
    files: ['src/**/application/**/*.ts'],
    rules: {
      'no-restricted-imports': restrictImports([
        { group: LIBRARIES, message: 'A camada de aplicação depende só de portas e do domínio.' },
        {
          group: ['**/infrastructure/**', '**/interface/**'],
          message: 'A aplicação não importa infrastructure nem interface.',
        },
      ]),
    },
  },
  {
    files: ['src/**/interface/**/*.ts'],
    rules: {
      'no-restricted-imports': restrictImports([
        {
          group: ['**/infrastructure/**'],
          message: 'A interface não importa infrastructure; a ligação é feita em src/main.',
        },
      ]),
    },
  },
  prettier,
);
