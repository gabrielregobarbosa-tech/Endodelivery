export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function formatDate(value: string): string {
  if (!value) return '—';
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Query parameters are read only when an authenticated page opens. */
export function selectedDate(key: string) {
  if (typeof window === 'undefined') return '';
  const value = new URLSearchParams(window.location.search).get(key) || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  return localDate(new Date(value+'T12:00:00')) === value ? value : '';
}
