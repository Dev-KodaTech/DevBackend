/** UUIDs v7 determinísticos, válidos pelo `format: uuid` do OpenAPI da 001. */
export const uuid = (n: number): string =>
  `0192f0c4-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
