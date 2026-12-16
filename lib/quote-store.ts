import { getDb } from "@/lib/db";
import type { Quote, QuoteLine } from "./quotes";

export async function listQuotes(owner:string, patientId?:string, quoteId?:string) {
  const params = [owner];
  let filter = "q.user_id=?";
  if (patientId) { filter += " AND q.patient_id=?"; params.push(patientId); }
  if (quoteId) { filter += " AND q.id=?"; params.push(quoteId); }
  const rows = await getDb().prepare(`SELECT q.id, q.patient_id, p.name AS patient_name, q.issued_on, q.valid_until,
    q.terms, q.approved_at, q.revision, i.id AS item_id, i.tooth, i.description, i.amount_cents,
    CASE WHEN v.id IS NULL THEN 'pending' WHEN v.completion='completed' THEN 'completed' ELSE 'ongoing' END AS progress
    FROM quotes q JOIN patients p ON p.id=q.patient_id AND p.user_id=q.user_id
    JOIN quote_items i ON i.quote_id=q.id
    LEFT JOIN visits v ON v.quote_item_id=i.id AND v.user_id=q.user_id AND v.patient_id=q.patient_id
    WHERE ${filter} AND NOT EXISTS (SELECT 1 FROM visits n WHERE n.previous_visit_id=v.id AND n.user_id=q.user_id)
    ORDER BY q.created_at DESC,q.id,i.position`).all(...params);
  const result = new Map<string,Quote>();
  for (const row of rows) {
    const {item_id,tooth,description,amount_cents,progress,...header} = row;
    const id = String(row.id);
    if (!result.has(id)) result.set(id,{...header as Omit<Quote,"items">,items:[]});
    result.get(id)!.items.push({id:String(item_id),tooth:String(tooth),description:String(description),
      amount_cents:Number(amount_cents),state:progress as QuoteLine["state"]});
  }
  return Array.from(result.values());
}
