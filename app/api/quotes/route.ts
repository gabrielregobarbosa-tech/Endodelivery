import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { HttpError, assertSameOrigin, readJson, routeError } from "@/lib/http";
import { listQuotes } from "@/lib/quote-store";
import { isoDate, requiredText, text, parseBody, ownPatient } from "../patients/_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const uuid = z.string().uuid();
const identity = z.object({id:uuid,revision:z.number().int().positive()});
const draft = z.object({
  patient_id: uuid, issued_on: isoDate, valid_until: z.union([isoDate,z.literal("")]), terms:text(2000),
  items:z.array(z.object({
    tooth:z.string().regex(/^[1-4][1-8]$/, "Dente inválido."),
    description:requiredText(160), amount_cents:z.number().int().min(1).max(99999999),
  })).min(1).max(64),
}).refine(v=> !v.valid_until || v.valid_until >= v.issued_on,"A validade deve ser igual ou posterior à emissão.");

export async function GET(request:Request) {
  try {
    const user = await requireUser();
    const param = new URL(request.url).searchParams.get("patient_id");
    const patient = param === null ? undefined : parseBody(uuid,param);
    if (patient) await ownPatient(patient,user.id);
    return Response.json({ quotes:await listQuotes(user.id,patient) },{headers:{"Cache-Control":"private, no-store"}});
  } catch (error) { return routeError(error); }
}

async function write(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const body = await readJson(request);
    const ref = request.method === "POST" ? null : parseBody(identity,body);
    const id = ref?.id ?? randomUUID();
    const now = new Date().toISOString();
    await getDb().transaction(async db=>{
      if (ref) {
        const existing = await db.prepare("SELECT patient_id FROM quotes WHERE id=? AND user_id=?").get(id,user.id);
        if (!existing) throw new HttpError(404,"Orçamento não encontrado.");
        await ownPatient(String(existing.patient_id),user.id,db,true);
        const where = " WHERE id=? AND user_id=? AND approved_at IS NULL AND revision=?";
        const args = [id,user.id,ref.revision];
        const conflict = new HttpError(409,"Orçamento alterado ou já aprovado. Atualize a página.");
        if (request.method === "DELETE") {
          if (!(await db.prepare("DELETE FROM quotes"+where).run(...args)).changes) throw conflict;
          return;
        }
        if (request.method === "PATCH") {
          if (!(await db.prepare("UPDATE quotes SET approved_at=?,revision=revision+1"+where).run(now,...args)).changes) throw conflict;
          return;
        }
        const value = parseBody(draft,body);
        if (existing.patient_id !== value.patient_id) throw new HttpError(400,"O paciente não pode ser alterado.");
        if (!(await db.prepare("UPDATE quotes SET issued_on=?,valid_until=?,terms=?,revision=revision+1"+where)
          .run(value.issued_on,value.valid_until,value.terms,...args)).changes) throw conflict;
        await db.prepare("DELETE FROM quote_items WHERE quote_id=?").run(id);
      }
      const value = parseBody(draft,body);
      if (!ref) {
        await ownPatient(value.patient_id,user.id,db,true);
        await db.prepare("INSERT INTO quotes (id,user_id,patient_id,issued_on,valid_until,terms,created_at) VALUES (?,?,?,?,?,?,?)")
          .run(id,user.id,value.patient_id,value.issued_on,value.valid_until,value.terms,now);
      }
      const insert = db.prepare("INSERT INTO quote_items (id,quote_id,position,tooth,description,amount_cents) VALUES (?,?,?,?,?,?)");
      for (const [index,item] of value.items.entries()) {
        await insert.run(randomUUID(),id,index,item.tooth,item.description,item.amount_cents);
      }
    });
    return Response.json({id},{status:ref?200:201});
  } catch (error) { return routeError(error); }
}
export { write as POST, write as PUT, write as PATCH, write as DELETE };
