'use client';
import { useSyncExternalStore } from 'react';
import { LoaderCircle } from 'lucide-react';

let count = 0;
let visible = false;
let hide: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function update(delta: number) {
  count += delta;
  clearTimeout(hide);
  const notify = () => listeners.forEach(listener => listener());
  if (count > 0) {
    visible = true;
    notify();
  } else {
    // Keep fast transitions visible without delaying navigation or blocking taps.
    hide = setTimeout(() => { visible = false; notify(); }, 180);
  }
}
export async function working<T>(task: () => Promise<T>): Promise<T> {
  update(1);
  try { return await task(); } finally { update(-1); }
}
export function Activity() {
  const active = useSyncExternalStore(subscribe, () => visible, () => false);
  return active ? <div className="ed-wheel" role="status" aria-label="Carregando"><LoaderCircle className="spin" /></div> : null;
}
