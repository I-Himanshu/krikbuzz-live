import { EventEmitter } from 'node:events';

export function createInMemoryEventBus() {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(0);

  return {
    async publish(channel, message) {
      emitter.emit(channel, message);
    },
    async subscribe(channel, handler) {
      emitter.on(channel, handler);
      return () => {
        emitter.off(channel, handler);
      };
    },
    async close() {
      emitter.removeAllListeners();
    },
  };
}
