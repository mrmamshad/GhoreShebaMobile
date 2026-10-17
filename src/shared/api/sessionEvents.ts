type SessionExpiredListener = () => void;

const listeners = new Set<SessionExpiredListener>();

export const sessionEvents = {
  onSessionExpired(listener: SessionExpiredListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  emitSessionExpired(): void {
    listeners.forEach(listener => {
      try {
        listener();
      } catch {
        // Listeners must never throw across the event bus.
      }
    });
  },
};
