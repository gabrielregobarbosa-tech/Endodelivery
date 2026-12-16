import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { HttpError, routeError } from "@/lib/http";
import { buildQuotePdf, pdfResponse, type PdfProfile } from "@/lib/pdf";
import { listQuotes } from "@/lib/quote-store";

export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(_request:Request, context:{params:Promise<{id:string}>}) {
  try {
    const user = await requireUser();
    const {id} = await context.params;
    const [quote] = await listQuotes(user.id,undefined,id);
    if (!quote) throw new HttpError(404,"Orçamento não encontrado.");
    const profile = await getDb().prepare("SELECT * FROM profiles WHERE user_id=?").get(user.id);
    const pdf = await buildQuotePdf({...profile,name:String(profile?.name || user.name)} as PdfProfile,quote);
    return pdfResponse(pdf,"orcamento-odontologico.pdf");
  } catch (error) { return routeError(error); }
}
