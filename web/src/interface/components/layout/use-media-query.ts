import { useCallback, useSyncExternalStore } from 'react';

/** `true` enquanto a media query casa; acompanha mudanças de largura da janela. */
export const useMediaQuery = (query: string): boolean => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => {
        list.removeEventListener('change', onChange);
      };
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
};

/** Mesmo ponto de quebra `md` dos tokens (`--breakpoint-md`, 768 px). */
export const MD_UP = '(min-width: 48rem)';
