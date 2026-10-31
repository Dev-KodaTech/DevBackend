import { useEffect } from 'react';
import { useSessionController } from '../app-context';

/** Maior atraso aceito por `setTimeout` (~24,8 dias); acima disso o timer dispara na hora. */
const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Detecta a expiração da sessão no instante exato (FR-008): timer até `expiresAt` e nova
 * checagem ao voltar à aba (`visibilitychange`, `focus`) ou ao restaurar do bfcache
 * (`pageshow` com `persisted`), quando timers podem ter ficado congelados.
 */
export const useSessionExpiry = (): void => {
  const sessionController = useSessionController();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (): void => {
      clearTimeout(timer);
      const ms = sessionController.msUntilExpiry();
      if (ms === null) return;
      timer = setTimeout(
        () => {
          // Timer adiantado em relação ao relógio da sessão: reagenda para o restante.
          if (sessionController.ensureActive()) schedule();
        },
        Math.min(ms, MAX_TIMEOUT_MS),
      );
    };

    const check = (): void => {
      sessionController.ensureActive();
    };
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') check();
    };
    const onPageShow = (event: PageTransitionEvent): void => {
      if (event.persisted) check();
    };

    schedule();
    const unsubscribe = sessionController.onChange(schedule);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [sessionController]);
};
