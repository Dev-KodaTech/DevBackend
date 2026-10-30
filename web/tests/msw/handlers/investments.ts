import {
  dailyVolume,
  positionDefault,
  purchaseSuccess,
  redemptionWithReinvestment,
} from '../fixtures';
import { json, route } from '../route';

export const investmentHandlers = [
  route('GET /v1/investments', () => json(positionDefault)),
  route('POST /v1/purchases', () => json(purchaseSuccess, 201)),
  route('POST /v1/redemptions', () => json(redemptionWithReinvestment, 201)),
  route('GET /v1/volume/daily', () => json(dailyVolume)),
];
