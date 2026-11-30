/** Serialize writes so each RPC reads the revision returned by the previous one. */
export function createSerialSave() {
  let pending: Promise<unknown> = Promise.resolve();
  return <T,>(write: () => Promise<T>): Promise<T> => {
    const next = pending.then(write, write);
    pending = next.catch(() => undefined);
    return next;
  };
}
