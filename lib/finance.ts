export type Charge = {
  id: string;
  patient_id: string | null;
  patient_name: string | null;
  service_date: string;
  description: string;
  clinic: string;
  amount_cents: number;
  paid_cents: number;
  revision: number;
};

export function cents(input: string) {
  const raw = input.trim().replace(/^R\$\s*/, "");
  if (!/^(?:\d{1,6}|\d{1,3}\.\d{3})(?:,\d{1,2})?$|^\d{1,6}\.\d{1,2}$/.test(raw)) return null;
  const value = /,|\.\d{3}$/.test(raw) ? raw.replace(".", "").replace(",", ".") : raw;
  return Math.round(Number(value) * 100);
}

export function balance(items: Pick<Charge, "amount_cents" | "paid_cents">[]) {
  const total = items.reduce((sum, entry) => sum + entry.amount_cents, 0);
  const paid = items.reduce((sum, entry) => sum + entry.paid_cents, 0);
  return { total, paid, due: total - paid };
}

export function shiftMonth(month: string, step: number) {
  const d = new Date(month + "-01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + step);
  return d.toISOString().slice(0, 7);
}
