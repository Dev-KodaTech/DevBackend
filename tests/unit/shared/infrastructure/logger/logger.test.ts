import { Writable } from 'node:stream';

import { describe, expect, it } from 'vitest';

import { createLogger } from '../../../../../src/shared/infrastructure/logger/logger.js';

const captureLines = () => {
  const lines: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      lines.push(JSON.parse(chunk.toString()) as Record<string, unknown>);
      callback();
    },
  });
  return { lines, stream };
};

describe('createLogger', () => {
  it('usa o nível informado', () => {
    const { stream } = captureLines();

    expect(createLogger('warn', stream).level).toBe('warn');
  });

  it('mascara credenciais e segredos na saída', () => {
    const { lines, stream } = captureLines();
    const logger = createLogger('info', stream);

    logger.info(
      {
        req: { headers: { authorization: 'Bearer eyJ.secret', host: 'localhost' } },
        body: { email: 'ana@example.com', password: 's3nh4-forte' },
        response: { token: 't', accessToken: 'eyJ.access' },
        account: { passwordHash: '$argon2id$...' },
      },
      'evento',
    );

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      msg: 'evento',
      req: { headers: { authorization: '[Redacted]', host: 'localhost' } },
      body: { email: 'ana@example.com', password: '[Redacted]' },
      response: { token: '[Redacted]', accessToken: '[Redacted]' },
      account: { passwordHash: '[Redacted]' },
    });
  });
});
