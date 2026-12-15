import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";
import { PuntajeInvierte } from "@/components/invierte-v2/PuntajeInvierte";

// SIN PUNTAJE CON LA REGLA NUEVA (tanda 6, 15-dic-2026): todo /invierte sabe si la regla vale para la persona, y los chips de veredicto
// del flujo (components/invierte-v2/PuntajeInvierte.tsx › ChipInvierte) van sin el número si vale. Sin sesión o sin la regla, como hoy.
export default async function InvierteLayout({ children }: { children: ReactNode }) {
  const { data: { user } } = await createClient().auth.getUser();
  const sinPuntaje = user ? await reglaEncendida(createServiceClient(), user.id).catch(() => false) : false;
  return <PuntajeInvierte sinPuntaje={sinPuntaje}>{children}</PuntajeInvierte>;
}
