// ─────────────────────────────────────────────────────────────────────────────
// ¿VA LA BARRA DE FRANCO DENTRO DEL DEPTO? (parte 1, 06-dic-2026). El mismo interruptor del chat del mapa: solo los dispositivos
// habilitados en /admin/asesoria y las cuentas de prueba (`acceso.habilitada && acceso.prueba`, como la ruta /api/asesoria/conversar,
// que responde 404 a los demás). Además, con sesión: la barra es de la persona dueña del depto. El resto de las condiciones (el dueño,
// renta larga, fuera del demo) las pone cada página. Lo fija el tier FRANCO-DEPTO.
// ─────────────────────────────────────────────────────────────────────────────
import { headers } from "next/headers";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { huellaDeCabeceras } from "@/lib/regalo-alta-servidor";

export async function barraDeptoVa(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  try {
    const a = await accesoAsesoriaDe({ dispositivoHash: huellaDeCabeceras(headers()).dispositivo, userId });
    return a.habilitada && a.prueba;
  } catch {
    return false;
  }
}
