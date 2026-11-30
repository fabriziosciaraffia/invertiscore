// ─────────────────────────────────────────────────────────────────────────────
// «MI PERFIL DE INVERSIÓN» EN EL MENÚ DE LA CUENTA (asesoría e2, 30-nov-2026): una consulta liviana por sesión del navegador y por
// cuenta, como la entrada de Invierte (invierte-v2/menu-cliente.ts). Se olvida al guardar el perfil y al cerrar sesión. Puro salvo el
// almacenamiento.
// ─────────────────────────────────────────────────────────────────────────────
export const URL_MENU_PERFIL = "/api/asesoria/mi-perfil";
export const CLAVE_MENU_PERFIL = "franco_perfil_inversion";

export function leerPerfilGuardado(email: string): boolean | null {
  try {
    const d = JSON.parse(window.sessionStorage.getItem(CLAVE_MENU_PERFIL) ?? "null") as { email?: string; tiene?: unknown } | null;
    return d && d.email === email && typeof d.tiene === "boolean" ? d.tiene : null;
  } catch {
    return null;
  }
}

export function guardarPerfil(email: string, tiene: boolean): void {
  try { window.sessionStorage.setItem(CLAVE_MENU_PERFIL, JSON.stringify({ email, tiene })); } catch { /* sin almacenamiento */ }
}

/** Avisa a los menús abiertos en la página que vuelvan a preguntar (el perfil se acaba de guardar). */
export const EVENTO_MENU_PERFIL = "franco-perfil-inversion";

export function olvidarPerfilInversion(): void {
  try { window.sessionStorage.removeItem(CLAVE_MENU_PERFIL); } catch { /* sin almacenamiento */ }
  try { window.dispatchEvent(new Event(EVENTO_MENU_PERFIL)); } catch { /* sin ventana */ }
}

export async function consultarPerfilInversion(): Promise<boolean | null> {
  try {
    const r = await fetch(URL_MENU_PERFIL, { cache: "no-store" });
    if (!r.ok) return null;
    const d = (await r.json()) as { tiene?: unknown };
    return typeof d.tiene === "boolean" ? d.tiene : null;
  } catch {
    return null;
  }
}
