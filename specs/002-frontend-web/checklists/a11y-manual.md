# Registro do checklist manual de acessibilidade (SC-007)

**Feature**: [spec.md](../spec.md) | **Roteiro**: [quickstart.md §5](../quickstart.md#5-checklist-manual-de-acessibilidade-sc-007)

Complementa a verificação automatizada (`pnpm test:e2e --grep @a11y`: axe WCAG 2.2 AA e
rolagem horizontal nas 9 telas, em 360 px e 1280 px, incluindo prévias abertas e tabelas dos
gráficos). Os itens abaixo são os que o axe não cobre: ordem de foco, anúncios do leitor de
tela, zoom 200 % e leitura por toque.

## Como registrar

- Uma linha por item verificado em cada tela. Itens do quickstart §5: **Teclado** (T1–T7),
  **Leitor de tela** (L1–L12) e **Visual** (V1–V4), na ordem em que aparecem lá.
- `Resultado`: `ok` ou `falha`. Em `falha`, descreva o que foi observado em `Observação` e abra
  a correção antes de declarar a rodada concluída.
- Telas: Login, Cadastro, Dashboard, Depósito, Compra, Venda, Posição, Extrato, Mercado.

## Rodadas

| Data | SO | Navegador | Leitor de tela | Tela | Item | Resultado | Observação |
|------|----|-----------|----------------|------|------|-----------|------------|
| | | | | | | | |

## Rodadas pendentes

- Pendente: VoiceOver (macOS, Safari) nas 9 telas — mínimo exigido por T141.
- Pendente: NVDA (Windows, Chrome) nas 9 telas.
- Pendente: Teclado em Chrome e Safari, 360 px e desktop, com zoom 200 %.
