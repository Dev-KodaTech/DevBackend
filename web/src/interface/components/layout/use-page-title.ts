import { useEffect } from 'react';
import { APP_NAME } from '../../i18n/messages';

/** Título da aba: `{título da tela} · Bitcoins`. */
export const usePageTitle = (title: string): void => {
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);
};
