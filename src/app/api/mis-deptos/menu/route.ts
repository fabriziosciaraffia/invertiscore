import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { accesoMisDeptos } from "@/lib/mis-deptos/mis-deptos-servidor";

// ¿El menú de la cuenta lleva «Mis deptos»? La misma puerta de la página (accesoMisDeptos), por pedido y sin caché compartido.
export const dynamic = "force-dynamic";

export async function GET() {
  const { data: { user } } = await createClient().auth.getUser();
  const ve = user ? await accesoMisDeptos(createServiceClient(), user) : false;
  return NextResponse.json({ ve }, { headers: { "Cache-Control": "private, no-store" } });
}
