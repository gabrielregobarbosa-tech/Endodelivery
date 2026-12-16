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
        number = Number(previous.session_number) + 1;
      }
      await db.prepare(`INSERT INTO visits (id, user_id, patient_id, attended_at, tooth, treatment, cement,
        irrigant, notes, canals, created_at, completion, medication, previous_visit_id, session_number)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, user.id, patientId, value.attended_at, value.tooth, value.treatment, value.cement, value.irrigant,
          value.notes, JSON.stringify(value.canals), new Date().toISOString(), value.completion,
          value.completion === "ongoing" ? value.medication : "", value.previous_visit_id, number);
    });
    return Response.json({ visit: visitDto(await ownVisit(id, user.id)) }, { status: 201 });
  } catch (error) { return routeError(error); }
}
