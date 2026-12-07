// Open modals register a closer here so the system back gesture can close the top one.
const stack: { id: number; close: () => void }[] = [];
let next = 1;

export function pushModal(close: () => void): () => void {
  const id = next++;
  stack.push({ id, close });
  return () => {
    const i = stack.findIndex((m) => m.id === id);
    if (i >= 0) stack.splice(i, 1);
  };
}

export function closeTopModal(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}
