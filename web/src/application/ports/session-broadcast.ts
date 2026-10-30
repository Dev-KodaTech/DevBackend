export interface SessionMessage {
  readonly type: 'logout';
}

/** Canal entre abas; nunca transporta dado sensível. */
export interface SessionBroadcast {
  publish(message: SessionMessage): void;
  /** Devolve a função que cancela a assinatura. */
  subscribe(handler: (message: SessionMessage) => void): () => void;
}
