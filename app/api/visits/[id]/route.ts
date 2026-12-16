import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { HttpError, assertSameOrigin, readJson, routeError } from "@/lib/http";
import { removeImage } from "@/lib/storage";
import { ownPatient, bodyObject, ownVisit, parseBody, visitDto, visitSchema } from "../../patients/_shared";

type Context = { params: Promise<{ id: string }> };
export const runtime = "nodejs";

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { id } = await context.params;
    const input = bodyObject(await readJson(request));
    const original = await ownVisit(id, user.id);
    await getDb().transaction(async db => {
      await ownPatient(String(original.patient_id), user.id, db, true);
      const existing = visitDto(await ownVisit(id, user.id, db, true));
      const value = parseBody(visitSchema, { ...existing, ...input, previous_visit_id: existing.previous_visit_id });
      const next = await db.prepare("SELECT attended_at FROM visits WHERE previous_visit_id = ? AND user_id = ?").get(id, user.id);
      if ((next || existing.previous_visit_id || existing.quote_item_id) && existing.tooth !== value.tooth)
        throw new HttpError(400, "O dente está vinculado ao tratamento.");
      if (next && (value.completion !== "ongoing" || value.attended_at > String(next.attended_at)))
        throw new HttpError(400, "Confira a data e a conclusão. Já existe uma sessão posterior.");
      if (existing.previous_visit_id) {
        const parent = await ownVisit(String(existing.previous_visit_id), user.id, db);
        if (value.attended_at < String(parent.attended_at)) throw new HttpError(400, "Confira a data da sessão anterior.");
      }
      await db.prepare(`UPDATE visits SET attended_at = ?, tooth = ?, treatment = ?, cement = ?, irrigant = ?,
        notes = ?, canals = ?, completion = ?, medication = ? WHERE id = ? AND user_id = ?`)
        .run(value.attended_at, value.tooth, value.treatment, value.cement, value.irrigant, value.notes,
          JSON.stringify(value.canals), value.completion, value.completion === "ongoing" ? value.medication : "", id, user.id);
    });
    return Response.json({ visit: visitDto(await ownVisit(id, user.id)) });
  } catch (error) { return routeError(error); }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { id } = await context.params;
    const db = getDb();
    await db.transaction(async (tx) => {
      await ownVisit(id, user.id, tx, true);
      if (await tx.prepare("SELECT id FROM visits WHERE previous_visit_id = ? AND user_id = ?").get(id, user.id))
        throw new HttpError(409, "Não é possível excluir uma sessão com continuação.");
      const files = await tx.prepare("SELECT filename FROM radiographs WHERE visit_id = ? AND user_id = ?").all(id, user.id) as { filename: string }[];
      for (const file of files) await removeImage(file.filename);
      await tx.prepare("DELETE FROM visits WHERE id = ? AND user_id = ?").run(id, user.id);
    });
    return Response.json({ deleted: true });
  } catch (error) { return routeError(error); }
}
