import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { assertSameOrigin, HttpError, readJson, routeError } from "@/lib/http";
import { isoDate, ownPatient, parseBody, requiredText, text } from "../patients/_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fields = z.object({
  patient_id: z.string().uuid().nullable(),
  service_date: isoDate,
  description: requiredText(200),
  clinic: text(200),
  amount_cents: z.number().int().min(1).max(99999999),
  paid_cents: z.number().int().nonnegative(),
});
const identity = z.object({ id: z.string().uuid(), revision: z.number().int().positive() });
const validPayment = (v: z.infer<typeof fields>) => v.paid_cents <= v.amount_cents;
const message = "O valor recebido excede o total.";
const missing = () => new HttpError(409, "Lançamento indisponível ou alterado. Atualize a página.");

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const query = new URL(request.url).searchParams;
    const month = parseBody(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), query.get("month"));
    const range = [user.id, month + "-01", month + "-31"];
    const db = getDb();
    const entries = await db.prepare(`SELECT c.id, c.patient_id, p.name AS patient_name, c.service_date,
      c.description, c.clinic, c.amount_cents, c.paid_cents, c.revision
      FROM charges c LEFT JOIN patients p ON p.id = c.patient_id AND p.user_id = c.user_id
      WHERE c.user_id = ? AND c.service_date BETWEEN ? AND ?
      ORDER BY c.service_date DESC, c.created_at DESC`).all(...range);
    const headers = { "Cache-Control": "private, no-store" };
    if (query.get("overview") !== "1") return Response.json({ entries }, { headers });
    const [visits, appointments] = await Promise.all([
      db.prepare("SELECT patient_id, tooth FROM visits WHERE user_id = ? AND attended_at BETWEEN ? AND ?").all(...range),
      db.prepare(`SELECT a.id, a.date, a.time, a.clinic, a.procedure, a.status, a.patient_id, p.name AS patient_name
        FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id AND p.user_id = a.user_id
        WHERE a.user_id = ? AND a.date BETWEEN ? AND ? AND a.status <> 'cancelled'
        ORDER BY a.date, a.time`).all(...range),
    ]);
    const teeth = new Set(visits.flatMap(v => String(v.tooth).match(/\b[1-4][1-8]\b/g)?.map(t => v.patient_id + ":" + t) ?? []));
    return Response.json({
      name: user.name, entries, appointments,
      patients: new Set(visits.map(v => v.patient_id)).size, teeth: teeth.size,
    }, { headers });
  } catch (error) { return routeError(error); }
}

async function write(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const body = await readJson(request);
    const target = request.method === "POST" ? null : parseBody(identity, body);
    if (request.method === "DELETE" && target) {
      const result = await getDb().prepare("DELETE FROM charges WHERE id = ? AND user_id = ? AND revision = ?")
        .run(target.id, user.id, target.revision);
      if (!result.changes) throw missing();
      return Response.json({ deleted: true });
    }
    const v = parseBody(fields.refine(validPayment, message), body);
    const id = target?.id ?? randomUUID();
    await getDb().transaction(async db => {
      if (v.patient_id) await ownPatient(v.patient_id, user.id, db, true);
      const values = [v.patient_id, v.service_date, v.description, v.clinic, v.amount_cents, v.paid_cents];
      if (target) {
        const result = await db.prepare(`UPDATE charges SET patient_id=?, service_date=?, description=?,
          clinic=?, amount_cents=?, paid_cents=?, revision=revision+1 WHERE id=? AND user_id=? AND revision=?`)
          .run(...values, id, user.id, target.revision);
        if (!result.changes) throw missing();
      } else {
        await db.prepare(`INSERT INTO charges (patient_id,service_date,description,clinic,amount_cents,paid_cents,id,user_id,created_at)
          VALUES (?,?,?,?,?,?,?,?,?)`).run(...values, id, user.id, new Date().toISOString());
      }
    });
    return Response.json({ id }, { status: target ? 200 : 201 });
  } catch (error) { return routeError(error); }
}

export { write as POST, write as PATCH, write as DELETE };
