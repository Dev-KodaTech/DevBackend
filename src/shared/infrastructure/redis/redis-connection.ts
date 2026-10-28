import { Redis } from 'ioredis';

export type { Redis };

/** `maxRetriesPerRequest: null` é exigido pelo BullMQ. */
export function createRedisConnection(url: string): Redis {
  return new Redis(url, { maxRetriesPerRequest: null });
}

export type RedisConnectionOptions = {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db: number;
  maxRetriesPerRequest: null;
};

/**
 * Opções de conexão para o BullMQ, que embute a própria versão do ioredis e por isso não
 * reaproveita a instância de `createRedisConnection`.
 */
export function redisConnectionOptions(url: string): RedisConnectionOptions {
  const parsed = new URL(url);
  const database = Number(parsed.pathname.replace('/', ''));
  return {
    host: parsed.hostname,
    port: parsed.port === '' ? 6379 : Number(parsed.port),
    ...(parsed.username === '' ? {} : { username: decodeURIComponent(parsed.username) }),
    ...(parsed.password === '' ? {} : { password: decodeURIComponent(parsed.password) }),
    db: Number.isInteger(database) ? database : 0,
    maxRetriesPerRequest: null,
  };
}
