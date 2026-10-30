import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBroadcastChannelSessionBroadcast } from '../../../src/infrastructure/session/broadcast-channel-session-broadcast';
import { createBrowserSessionStorage } from '../../../src/infrastructure/session/browser-session-storage';

class MemoryStorage implements Storage {
  readonly items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  clear() {
    this.items.clear();
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
}

describe('BrowserSessionStorage', () => {
  const session = { token: 'jwt', expiresAt: 1_800_000_000_000 };

  it('save + load fazem round-trip na chave "session"', () => {
    const memory = new MemoryStorage();
    const storage = createBrowserSessionStorage(() => memory);
    expect(storage.save(session)).toEqual({ isOk: true, value: undefined });
    expect(JSON.parse(memory.getItem('session') ?? '')).toEqual(session);
    expect(storage.load()).toEqual(session);
  });

  it('load sem sessão devolve null', () => {
    expect(createBrowserSessionStorage(() => new MemoryStorage()).load()).toBeNull();
  });

  it.each(['{inválido', '{"token":1}', '{"token":"x"}', '"texto"'])(
    'load com %j devolve null e remove a chave',
    (raw) => {
      const memory = new MemoryStorage();
      memory.setItem('session', raw);
      expect(createBrowserSessionStorage(() => memory).load()).toBeNull();
      expect(memory.getItem('session')).toBeNull();
    },
  );

  it('save com QuotaExceededError devolve StorageUnavailable sem lançar', () => {
    const memory = new MemoryStorage();
    vi.spyOn(memory, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    expect(createBrowserSessionStorage(() => memory).save(session)).toEqual({
      isOk: false,
      error: { kind: 'StorageUnavailable' },
    });
  });

  it('armazenamento inacessível não lança', () => {
    const storage = createBrowserSessionStorage(() => {
      throw new DOMException('negado', 'SecurityError');
    });
    expect(storage.load()).toBeNull();
    expect(storage.save(session).isOk).toBe(false);
    expect(() => {
      storage.clear();
    }).not.toThrow();
  });

  it('clear é idempotente', () => {
    const memory = new MemoryStorage();
    const storage = createBrowserSessionStorage(() => memory);
    storage.save(session);
    storage.clear();
    storage.clear();
    expect(memory.getItem('session')).toBeNull();
  });
});

describe('BroadcastChannelSessionBroadcast', () => {
  const opened: BroadcastChannel[] = [];
  afterEach(() => {
    opened.splice(0).forEach((channel) => {
      channel.close();
    });
  });

  const nextTick = () => new Promise((resolve) => setTimeout(resolve, 20));

  it('entrega { type: "logout" } publicado por outra instância', async () => {
    const handler = vi.fn();
    const unsubscribe = createBroadcastChannelSessionBroadcast().subscribe(handler);
    createBroadcastChannelSessionBroadcast().publish({ type: 'logout' });
    await nextTick();
    expect(handler).toHaveBeenCalledExactlyOnceWith({ type: 'logout' });
    unsubscribe();
  });

  it('ignora mensagens fora do schema', async () => {
    const handler = vi.fn();
    const unsubscribe = createBroadcastChannelSessionBroadcast().subscribe(handler);
    const raw = new BroadcastChannel('session');
    opened.push(raw);
    raw.postMessage({ type: 'login', token: 'x' });
    raw.postMessage('logout');
    raw.postMessage(null);
    await nextTick();
    expect(handler).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('unsubscribe fecha o canal', async () => {
    const handler = vi.fn();
    const close = vi.spyOn(BroadcastChannel.prototype, 'close');
    const unsubscribe = createBroadcastChannelSessionBroadcast().subscribe(handler);
    unsubscribe();
    expect(close).toHaveBeenCalled();
    close.mockRestore();
    createBroadcastChannelSessionBroadcast().publish({ type: 'logout' });
    await nextTick();
    expect(handler).not.toHaveBeenCalled();
  });
});
