'use client';
import { useSyncExternalStore } from 'react';
import { LoaderCircle } from 'lucide-react';

let count = 0;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function update(delta: number) {
  count += delta;
  listeners.forEach(listener => listener());
}
export async function working<T>(task: () => Promise<T>): Promise<T> {
  update(1);
  try { return await task(); } finally { update(-1); }
}
export function Activity() {
  const active = useSyncExternalStore(subscribe, () => count > 0, () => false);
  return active ? <div className="ed-wheel" role="status" aria-label="Carregando"><LoaderCircle className="spin" /></div> : null;
}
