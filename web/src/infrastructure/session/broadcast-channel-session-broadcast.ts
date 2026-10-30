import { z } from 'zod';
import type { SessionBroadcast } from '../../application/ports';

const CHANNEL = 'session';

const sessionMessage = z.object({ type: z.literal('logout') });

/** Propaga o encerramento da sessão entre abas da mesma origem (FR-060). */
export const createBroadcastChannelSessionBroadcast = (): SessionBroadcast => ({
  publish(message) {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage({ type: message.type });
    channel.close();
  },

  subscribe(handler) {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const parsed = sessionMessage.safeParse(event.data);
      if (parsed.success) handler(parsed.data);
    };
    return () => {
      channel.close();
    };
  },
});
