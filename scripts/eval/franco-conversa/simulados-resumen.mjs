// ─────────────────────────────────────────────────────────────────────────────
// EL RESUMEN DE LOS CLIENTES SIMULADOS (04-dic-2026). Lee <DIR>/juicios-r*.json y <DIR>/conversaciones/*.json (los deja simulados.ts) y
// escribe <DIR>/resumen.html: la tabla de fallas por personaje y por ronda (cada «sí» con su turno, enlazado a la conversación) y, abajo, cada
// conversación con falla como chat de una columna, para leer en el teléfono. Sin red ni modelo: 0 tokens. Las fallas que se revisaron a mano
// (confirmadas o falsas del juez) se anotan en <DIR>/revision.json: { "<persona>-r<ronda>-<n>": "confirmada · …" | "falsa · …" }.
// Uso: node scripts/eval/franco-conversa/simulados-resumen.mjs <DIR>
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const DIR = process.argv[2];
if (!DIR) throw new Error("falta el directorio");
const PREG = ["Punto muerto", "Repite una pregunta", "«No» sin salida", "No alcanza sin afinar", "Duda sin paso siguiente", "«Volvamos» de más", "Inventó un dato", "Se quedó sin lo que buscaba", "Propuso lo mismo dos veces", "Jerga", "Recomendó sin que se lo pidieran", "Mensaje de más de dos frases", "Sugerencia mala o sin salida"];
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rondas = readdirSync(DIR).map((f) => /^juicios-r(\w+)\.json$/.exec(f)?.[1]).filter((r) => r && r !== "humo").sort();
const revision = existsSync(join(DIR, "revision.json")) ? JSON.parse(readFileSync(join(DIR, "revision.json"), "utf8")) : {};
const juicios = Object.fromEntries(rondas.map((r) => [r, JSON.parse(readFileSync(join(DIR, `juicios-r${r}.json`), "utf8"))]));
const personas = [];
for (const r of rondas) for (const j of juicios[r]) if (!personas.some((p) => p.id === j.persona)) personas.push({ id: j.persona, nombre: j.nombre });

let filas = "";
const chats = [];
for (const p of personas) {
  for (const r of rondas) {
    const j = juicios[r].find((x) => x.persona === p.id);
    if (!j) continue;
    const ancla = `${p.id}-r${r}`;
    const celdas = PREG.map((_, i) => {
      const x = j.juicio?.respuestas?.find((y) => y.n === i + 1);
      if (!x?.si) return `<td class="no">·</td>`;
      const rev = revision[`${ancla}-${i + 1}`] ?? "";
      const cls = rev.startsWith("falsa") ? "falsa" : "si";
      return `<td class="${cls}" title="${esc(x.detalle)}${rev ? ` — ${esc(rev)}` : ""}"><a href="#${ancla}">t${x.turno}</a></td>`;
    }).join("");
    const conFalla = j.juicio?.respuestas?.some((y) => y.si);
    filas += `<tr><th>${esc(p.nombre)}</th><td>${esc(r)}</td>${celdas}<td>${j.juicio?.peldano ?? "?"}</td><td>${j.turnos}${j.seFue ? " (se fue)" : ""}</td></tr>`;
    if (!conFalla) continue;
    const c = JSON.parse(readFileSync(join(DIR, "conversaciones", `${ancla}.json`), "utf8"));
    const fallas = j.juicio.respuestas.filter((y) => y.si).map((y) => {
      const rev = revision[`${ancla}-${y.n}`];
      return `<li><b>${y.n}. ${esc(PREG[y.n - 1])}</b> (t${y.turno}): ${esc(y.detalle)}${rev ? `<br><i>Revisión: ${esc(rev)}</i>` : ""}</li>`;
    }).join("");
    const burbujas = c.lineas.map((l) => `<div class="b ${l.quien}"><span class="t">t${l.turno}</span>${esc(l.texto)}</div>`).join("");
    chats.push(`<section id="${ancla}"><h2>${esc(p.nombre)} · ronda ${esc(r)}</h2><ul class="fallas">${fallas}</ul><div class="chat">${burbujas}</div><a href="#arriba">↑ volver a la tabla</a></section>`);
  }
}

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Franco · clientes simulados</title>
<style>
body{font-family:Inter,system-ui,-apple-system,sans-serif;margin:0;padding:16px;background:#F6F6F7;color:#0F0F0F;font-size:15px;line-height:1.45}
h1{font-size:20px;margin:0 0 4px}h2{font-size:17px;margin:24px 0 8px}p.bajada{color:#6B6B72;margin:0 0 16px}
.tabla{overflow-x:auto;background:#fff;border:1px solid #DDDDE1;border-radius:16px}
table{border-collapse:collapse;font-size:12px;min-width:900px}th,td{padding:6px 8px;border-bottom:1px solid #DDDDE1;text-align:center}
thead th{font-weight:600;vertical-align:bottom}tbody th{text-align:left;font-weight:600;white-space:nowrap}
td.si{background:#C8323C;color:#fff}td.si a{color:#fff}td.falsa{background:#DDDDE1}td.falsa a{color:#0F0F0F}td.no{color:#DDDDE1}
section{background:#fff;border:1px solid #DDDDE1;border-radius:16px;padding:12px 14px;margin:16px 0;max-width:640px}
ul.fallas{padding-left:18px;margin:0 0 12px}ul.fallas li{margin-bottom:6px}
.chat{display:flex;flex-direction:column;gap:6px}.b{max-width:85%;padding:8px 10px;border-radius:14px;white-space:pre-wrap}
.b .t{display:block;font-size:11px;color:#6B6B72}.franco{background:#F6F6F7;align-self:flex-start}
.persona{background:#2B558F;color:#fff;align-self:flex-end}.persona .t{color:#DDDDE1}.pantalla{background:none;border:1px dashed #DDDDE1;color:#6B6B72;font-size:13px;align-self:center;max-width:95%}
.leyenda span{display:inline-block;padding:2px 8px;border-radius:8px;margin-right:6px;font-size:12px}
</style></head><body><a id="arriba"></a>
<h1>Franco · clientes simulados</h1>
<p class="bajada">${personas.length} personajes · rondas ${rondas.join(", ")} · cada celda marcada es una falla que vio el juez, con su turno (toca para ver la conversación).</p>
<p class="leyenda"><span style="background:#C8323C;color:#fff">falla</span><span style="background:#DDDDE1">falsa del juez (revisada)</span></p>
<div class="tabla"><table><thead><tr><th>Personaje</th><th>Ronda</th>${PREG.map((q, i) => `<th>${i + 1}. ${esc(q)}</th>`).join("")}<th>Peldaño</th><th>Turnos</th></tr></thead><tbody>${filas}</tbody></table></div>
${chats.join("\n")}
</body></html>`;
writeFileSync(join(DIR, "resumen.html"), html);
console.log(`resumen: ${join(DIR, "resumen.html")} · ${personas.length} personajes · ${chats.length} conversaciones con falla`);
