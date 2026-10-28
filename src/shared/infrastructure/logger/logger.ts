import { pino, type DestinationStream, type Logger } from 'pino';

import type { LogLevel } from '../config/env.js';

const REDACTED_PATHS = [
  'req.headers.authorization',
  '*.password',
  '*.token',
  '*.accessToken',
  '*.passwordHash',
];

export function createLogger(level: LogLevel, destination?: DestinationStream): Logger {
  const options = { level, redact: { paths: REDACTED_PATHS, censor: '[Redacted]' } };
  return destination === undefined ? pino(options) : pino(options, destination);
}
