import { setupWorker } from 'msw/browser';
import { handlers } from '../../msw/handlers';

/** Único worker do MSW dos testes de componente (iniciado em tests/component/setup.ts). */
export const worker = setupWorker(...handlers);
