import type { Locator } from 'vitest/browser';

/** Texto atual de um elemento (vazio enquanto ele não existe), para `expect.poll`. */
export const textOf = (locator: Locator) => () => locator.query()?.textContent ?? '';
