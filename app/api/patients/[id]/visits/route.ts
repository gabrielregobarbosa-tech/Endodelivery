import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { HttpError, assertSameOrigin, readJson, routeError } from "@/lib/http";
import { ownPatient, ownVisit, parseBody, visitSchema, visitDto } from "../../_shared";

export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { id: patientId } = await context.params;
    const value = parseBody(visitSchema, await readJson(request));
    const id = randomUUID();
    await getDb().transaction(async db => {
      await ownPatient(patientId, user.id, db, true);
      let number = 1;
      let itemId = value.quote_item_id ?? null;
      if (value.previous_visit_id) {
        const previous = await ownVisit(value.previous_visit_id, user.id, db, true);
        if (previous.patient_id !== patientId || previous.tooth !== value.tooth)
          throw new HttpError(400, "A sessão precisa pertencer ao mesmo paciente e dente.");
        if (previous.completion !== "ongoing")
          throw new HttpError(409, "A sessão anterior não está em andamento.");
        if (String(previous.attended_at) > value.attended_at)
          throw new HttpError(400, "A data não pode ser anterior à última sessão.");
        const next = await db.prepare("SELECT id FROM visits WHERE previous_visit_id = ? AND user_id = ?").get(previous.id, user.id);
        if (next) throw new HttpError(409, "Já existe uma sessão posterior. Atualize a ficha.");
        itemId = previous.quote_item_id ? String(previous.quote_item_id) : null;
        number = Number(previous.session_number) + 1;
      } else if (itemId) {
        const item = await db.prepare(`SELECT i.tooth FROM quote_items i JOIN quotes q ON i.quote_id=q.id
          WHERE i.id=? AND q.user_id=? AND q.patient_id=? AND q.approved_at IS NOT NULL`).get(itemId,user.id,patientId);
        if (!item) throw new HttpError(404, "Procedimento aprovado não encontrado.");
        if (item.tooth !== value.tooth || value.completion === "unspecified")
          throw new HttpError(400, "Confira o dente e a situação do tratamento.");
        if (await db.prepare("SELECT id FROM visits WHERE user_id=? AND quote_item_id=?").get(user.id,itemId))
          throw new HttpError(409, "Tratamento já iniciado. Atualize a lista.");

      }
      await db.prepare(`INSERT INTO visits (id, user_id, patient_id, attended_at, tooth, treatment, cement,
        irrigant, notes, canals, created_at, completion, medication, previous_visit_id, session_number, quote_item_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, user.id, patientId, value.attended_at, value.tooth, value.treatment, value.cement, value.irrigant,
          value.notes, JSON.stringify(value.canals), new Date().toISOString(), value.completion,
          value.completion === "ongoing" ? value.medication : "", value.previous_visit_id, number, itemId);
    });
    return Response.json({ visit: visitDto(await ownVisit(id, user.id)) }, { status: 201 });
  } catch (error) { return routeError(error); }
}
