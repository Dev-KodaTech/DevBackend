import { z } from 'zod';

// A CSP do nginx proíbe eval. Sem `jitless`, o Zod sonda `new Function` ao construir cada
// schema de objeto, e a CSP reporta a violação (securitypolicyviolation) mesmo com o erro
// capturado. Este módulo MUST ser o primeiro import de main.tsx: os schemas são construídos
// na avaliação dos módulos, antes do corpo de main.tsx.
z.config({ jitless: true });
