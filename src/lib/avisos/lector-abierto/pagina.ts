// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR POR PÁGINAS ABIERTAS · UNA PÁGINA (FASE 0, 13-dic-2026: diseño y simulacro; no se enciende con este encargo).
//
// Pide UNA página abierta de listado (una ruta del sitemap) y devuelve lo mínimo de cada aviso. Reglas que no cambian:
//   · solo rutas del sitemap, sin parámetros inventados; nunca gw-lista-seo/properties ni nada detrás del control contra robots;
//   · sin sesión, sin login, sin proxy, con un user-agent de navegador fijo; nunca se cambian IP, proxy ni cabeceras para seguir;
//   · ante un 403, un 429, un captcha o un desafío lanza `Control` y la corrida se detiene;
//   · no guarda datos de personas: ni teléfonos, ni correos, ni el nombre de quien publica (el listado trae solo el tipo).
// Mide los bytes que viajan (comprimidos) y los de la página ya descomprimida.
// ─────────────────────────────────────────────────────────────────────────────
import https from "node:https";
import zlib from "node:zlib";

export const ORIGEN = "https://www.toctoc.com";
export const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
/** Lo más que trae una página de listado: si el total es menor, la ruta se leyó entera. */
export const TOPE_POR_PAGINA = 260;

export class Control extends Error {}

export interface PrecioListado { order: number; prefix: string; value: string }

export interface ItemListado {
  /** El número del aviso en la fuente (`idProperty`); 0 = sin número. */
  id: number;
  op: string;
  comuna: string | null;
  precios: PrecioListado[];
  sup: string[];
  dorm: string[];
  banos: string[];
  lat: number | null;
  lng: number | null;
  titulo: string | null;
  url: string | null;
}

export interface PaginaListado {
  ruta: string;
  status: number;
  total: number | null;
  items: ItemListado[];
  bytesRed: number;
  bytes: number;
  ms: number;
}

const J = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : v == null ? [] : [String(v)]);

/** Lee el `__NEXT_DATA__` de la página: los avisos y el total de la ruta. Puro. */
export function avisosDePagina(html: string): { total: number | null; items: ItemListado[] } {
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) throw new Control("200 sin los datos del listado (respuesta rara)");
  const p = JSON.parse(m[1])?.props?.pageProps;
  const results: Array<Record<string, unknown>> = p?.propiedades?.results ?? [];
  const items = results.map((x) => ({
    id: Number(x.idProperty) || 0,
    op: String(x.tipoOperacion ?? ""),
    comuna: (x.comuna as string) ?? null,
    precios: (J(x.precios) as PrecioListado[]) ?? [],
    sup: arr(J(x.superficie)),
    dorm: arr(J(x.dormitorios)),
    banos: arr(J(x.bannos)),
    lat: x.latitud == null ? null : Number(x.latitud),
    lng: x.longitud == null ? null : Number(x.longitud),
    titulo: (x.titulo as string) ?? null,
    url: (x.urlFicha as string) ?? null,
  }));
  return { total: p?.propiedades?.total ?? null, items };
}

/** ¿La página es un control contra robots? (captcha, desafío o «acceso denegado» sin los datos del listado). Puro. */
export function esControl(status: number, html: string): boolean {
  if (status === 403 || status === 429) return true;
  return /recaptcha|captcha|cf-chl|challenge-platform|Access Denied/i.test(html.slice(0, 20000)) && !/__NEXT_DATA__/.test(html);
}

function pedir(url: string): Promise<{ status: number; html: string; bytesRed: number }> {
  return new Promise((ok, mal) => {
    const req = https.get(url, { headers: { "user-agent": UA, accept: "text/html", "accept-encoding": "gzip, br" }, timeout: 30_000 }, (res) => {
      const partes: Buffer[] = [];
      res.on("data", (c: Buffer) => partes.push(c));
      res.on("end", () => {
        const crudo = Buffer.concat(partes);
        const enc = String(res.headers["content-encoding"] ?? "");
        try {
          const cuerpo = enc.includes("br") ? zlib.brotliDecompressSync(crudo) : enc.includes("gzip") ? zlib.gunzipSync(crudo) : crudo;
          ok({ status: res.statusCode ?? 0, html: cuerpo.toString("utf8"), bytesRed: crudo.length });
        } catch (e) { mal(e); }
      });
      res.on("error", mal);
    });
    req.on("timeout", () => req.destroy(new Error("sin respuesta en 30 s")));
    req.on("error", mal);
  });
}

/** Lee una ruta. Lanza `Control` ante un control; una redirección o un error de la fuente vuelve con su código y sin avisos. */
export async function leerPagina(ruta: string): Promise<PaginaListado> {
  const t0 = Date.now();
  const r = await pedir(ORIGEN + ruta);
  const ms = Date.now() - t0;
  if (esControl(r.status, r.html)) throw new Control(`${ruta} → ${r.status === 200 ? "desafío en la página" : r.status}`);
  if (r.status !== 200) return { ruta, status: r.status, total: null, items: [], bytesRed: r.bytesRed, bytes: r.html.length, ms };
  const { total, items } = avisosDePagina(r.html);
  return { ruta, status: 200, total, items, bytesRed: r.bytesRed, bytes: r.html.length, ms };
}

/** Las rutas prohibidas para «User-agent: *» en el robots.txt. Puro. */
export function prohibidasDeRobots(robots: string): string[] {
  const out: string[] = [];
  let enStar = false;
  for (const l of robots.split(/\r?\n/)) {
    const [k, ...v] = l.split(":");
    const val = v.join(":").trim();
    if (/^user-agent$/i.test(k.trim())) enStar = val === "*";
    else if (enStar && /^disallow$/i.test(k.trim()) && val) out.push(val.toLowerCase());
  }
  return out;
}

export const permitida = (ruta: string, prohibidas: string[]) => !prohibidas.some((p) => ruta.toLowerCase().startsWith(p));

export async function leerRobots(): Promise<string[]> {
  const r = await pedir(`${ORIGEN}/robots.txt`);
  if (esControl(r.status, r.html)) throw new Control(`robots.txt → ${r.status}`);
  if (r.status !== 200) throw new Control(`robots.txt respondió ${r.status}: sin robots no se lee`);
  return prohibidasDeRobots(r.html);
}
