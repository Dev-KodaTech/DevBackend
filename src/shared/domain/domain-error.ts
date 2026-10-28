export type InvalidAmount = { readonly kind: 'InvalidAmount' };
export type InsufficientBalance = { readonly kind: 'InsufficientBalance' };
export type RedemptionExceedsAvailable = { readonly kind: 'RedemptionExceedsAvailable' };
export type InvalidDateRange = { readonly kind: 'InvalidDateRange' };

export type DomainError =
  InvalidAmount | InsufficientBalance | RedemptionExceedsAvailable | InvalidDateRange;

export const invalidAmount = (): InvalidAmount => ({ kind: 'InvalidAmount' });
export const insufficientBalance = (): InsufficientBalance => ({ kind: 'InsufficientBalance' });
export const redemptionExceedsAvailable = (): RedemptionExceedsAvailable => ({
  kind: 'RedemptionExceedsAvailable',
});
export const invalidDateRange = (): InvalidDateRange => ({ kind: 'InvalidDateRange' });
