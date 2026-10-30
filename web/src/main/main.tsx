import './zod-config';
import '../interface/theme/tokens.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nProvider } from 'react-aria-components';
import { buildContainer } from './container';

const { router, queryClient, sessionController } = buildContainer();
sessionController.subscribeToOtherTabs();

const root = document.getElementById('root');
if (root === null) throw new Error('#root ausente em index.html');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="pt-BR">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>
  </StrictMode>,
);
