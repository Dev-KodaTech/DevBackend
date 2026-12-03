/** Junta classes condicionais sem dependência extra. */
export const cx = (...classes: (string | false | null | undefined)[]): string =>
  classes.filter(Boolean).join(' ');

/** Bloco de número em destaque (rótulo + valor) dentro de um cartão. */
export const TILE = 'flex min-w-0 flex-col gap-1 rounded-lg bg-surface p-4';

/** Grupo de opções exclusivas em trilho (períodos, gráfico/tabela). */
export const SEGMENT_GROUP = 'flex w-fit gap-0.5 rounded-lg bg-divider/60 p-0.5';

export const FOCUS_RING =
  'outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-focus-ring';

/** Opção de um `SEGMENT_GROUP` (ToggleButton do RAC: estado em `data-selected`). */
export const SEGMENT_TOGGLE = cx(
  'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-muted',
  'data-hovered:text-foreground data-selected:bg-background data-selected:text-foreground data-selected:shadow-xs',
  FOCUS_RING,
);
