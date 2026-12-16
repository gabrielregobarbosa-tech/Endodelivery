export type QuoteLine = {
  id: string;
  tooth: string;
  description: string;
  amount_cents: number;
  state: "pending" | "ongoing" | "completed";
};
export type Quote = {
  id: string;
  patient_id: string;
  patient_name: string;
  issued_on: string;
  valid_until: string;
  approved_at: string | null;
  revision: number;
  terms: string;
  items: QuoteLine[];
};

export const arches = [
  "18 17 16 15 14 13 12 11 21 22 23 24 25 26 27 28".split(" "),
  "48 47 46 45 44 43 42 41 31 32 33 34 35 36 37 38".split(" "),
];
export const totalCents = (items: Pick<QuoteLine,"amount_cents">[]) =>
  items.reduce((sum,line) => sum + line.amount_cents, 0);

// Crown above the roots, in a 24 x 36 viewBox. Reverse vertically for upper teeth.
const molar = "M2 6 Q3 1 8 3 Q12 5 16 3 Q22 1 22 8 C22 13 20 15 21 21 Q22 29 19 34 Q17 35 16 29 C15 22 12 17 10 22 Q8 25 7 32 Q5 37 4 31 Q2 25 3 19 C4 15 1 11 2 6 Z";
const premolar = "M5 7 Q6 1 10 3 Q12 5 15 3 Q20 2 19 9 C18 16 16 18 16 25 Q16 35 13 34 C11 33 12 24 10 22 L8 29 Q6 32 6 26 C7 17 4 13 5 7 Z";
const canine = "M5 8 L11 2 Q12 1 14 3 L19 8 C20 12 16 16 15 22 L13 33 Q12 36 11 33 C9 23 9 20 6 14 Q4 11 5 8 Z";
const incisor = "M6 5 Q6 3 9 3 H15 Q18 3 18 5 C18 12 15 17 14 25 Q13 35 11 34 C9 33 10 23 8 17 Q6 12 6 5 Z";
export function toothPath(number:string) {
  const n = Number(number[1]);
  return n >= 6 ? molar : n >= 4 ? premolar : n === 3 ? canine : incisor;
}
