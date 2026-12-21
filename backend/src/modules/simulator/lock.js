export function createInProcessLock() {
  const active = new Map();

  return {
    async acquire(key, ownerId) {
      const current = active.get(key);
      if (current && current !== ownerId) {
        return false;
      }
      active.set(key, ownerId);
      return true;
    },
    async release(key, ownerId) {
      if (active.get(key) === ownerId) {
        active.delete(key);
      }
    },
    isLocked(key) {
      return active.has(key);
    },
  };
}
