// ─────────────────────────────────────────────────────────────────────────────
// TIER PUSH-CANDADO (24-nov-2026, decisión de Fabrizio, 0 tokens): ningún commit sube a master ni a una rama claude/* sin un
// QUICK verde sobre ESE commit. Dos piezas: el runner deja la marca solo con el QUICK completo, 0 fallas duras y el árbol limpio
// (marca-quick.ts), y el hook scripts/hooks/pre-push rechaza el push sin ella. El hook se prueba con `git push` DE VERDAD, contra
// un remoto temporal en la carpeta temporal del sistema: nada toca este repo ni su remoto.
//   §1 · la marca: cuándo se deja y cuándo no (la regla pura y la escritura real sobre un árbol con cambios)
//   §2 · el hook: sin marca, rechazado; con la marca de OTRO commit, rechazado; con una marca copiada que dice otro commit,
//        rechazado; a master sin marca, rechazado; con su marca, aceptado; una rama fuera del alcance, pasa
//   §3 · el runner deja la marca al final del QUICK, con el total de fallas duras
//   §4 · el QUICK entero o nada: sin todos sus tiers corridos no hay marca ni exit 0 (un corte en vivo sale en rojo)
//        Verificado EN ROJO (01-dic-2026): la prueba se escribió antes que el código (rojo: tiersDelQuick no existía) y cada
//        mutación da rojo: P1 la marca sin exigir los tiers · P2 el conteo cuenta los comentados · P3 un tier sin cuenta() ·
//        P4 el exit 0 sin exigir los tiers · P5b sin los dos manejadores del corte · P6 la marca con los esperados por corridos.
//        Sacar UNO solo de los dos manejadores no rompe nada: Node lleva el rechazo sin manejar al de la excepción.
// ─────────────────────────────────────────────────────────────────────────────
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { contenidoMarca, debeMarcar, esQuickCompleto, marcarSiCorresponde, tiersDelQuick } from "./marca-quick";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n") : "");

export async function runPushCandadoTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER PUSH-CANDADO (ningún commit sube a master ni a claude/* sin un QUICK verde sobre él · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);

  // ── §1 · la marca ──
  if (!esQuickCompleto(["--quick"]) || esQuickCompleto(["--quick", "--seed=GS-01"]) || esQuickCompleto([]) || esQuickCompleto(["--full"])) F("1 · el QUICK completo no es exactamente `--quick`");
  // ⚠ ACTA (01-dic-2026) · la marca pide además todos los tiers corridos (§4); estos casos van con el QUICK entero.
  const enteros = { corridos: 3, esperados: 3 };
  if (!debeMarcar({ argv: ["--quick"], hard: 0, limpio: true, tiers: enteros })) F("1 · el QUICK completo, verde y limpio no deja la marca");
  if (debeMarcar({ argv: ["--quick"], hard: 1, limpio: true, tiers: enteros })) F("1 · se marca con fallas duras");
  if (debeMarcar({ argv: ["--quick"], hard: 0, limpio: false, tiers: enteros })) F("1 · se marca con el árbol con cambios");
  if (debeMarcar({ argv: ["--quick", "--seed=GS-01"], hard: 0, limpio: true, tiers: enteros })) F("1 · se marca una tanda acotada");

  // ── §2 · el hook, con git push de verdad ──
  const base = mkdtempSync(join(tmpdir(), "candado-"));
  try {
    const g = (cwd: string, args: string[]) => execFileSync("git", ["-c", "user.name=Prueba", "-c", "user.email=prueba@ejemplo.invalid", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
    const remoto = join(base, "remoto.git"), clon = join(base, "clon");
    mkdirSync(clon);
    g(base, ["init", "-q", "--bare", remoto]);
    g(clon, ["init", "-q", "-b", "trabajo"]);
    g(clon, ["remote", "add", "origin", remoto]);
    writeFileSync(join(clon, "a.txt"), "uno\n"); g(clon, ["add", "a.txt"]); g(clon, ["commit", "-q", "-m", "uno"]);
    const shaA = g(clon, ["rev-parse", "HEAD"]);
    writeFileSync(join(clon, "a.txt"), "dos\n"); g(clon, ["commit", "-q", "-am", "dos"]);
    const shaB = g(clon, ["rev-parse", "HEAD"]);
    // El hook, tal como lo instala instalar.mjs (siempre LF).
    writeFileSync(join(clon, ".git", "hooks", "pre-push"), leer("scripts/hooks/pre-push"), { mode: 0o755 });
    const marcas = join(clon, ".git", "quick-verde");
    const push = (ref: string, sha = shaB) => spawnSync("git", ["push", "-q", "origin", `${sha}:refs/heads/${ref}`], { cwd: clon, encoding: "utf8" });

    // Sin marca: rechazado, y el remoto no la recibe.
    const sin = push("claude/prueba");
    if (sin.status === 0) F("2 · un push a claude/* sin marca pasó");
    else if (!/candado del push/.test(sin.stderr)) F(`2 · el push sin marca falló por otra cosa: ${sin.stderr.slice(0, 120)}`);
    // La marca de OTRO commit (el anterior): rechazado.
    mkdirSync(marcas, { recursive: true });
    writeFileSync(join(marcas, shaA), contenidoMarca(shaA));
    if (push("claude/prueba").status === 0) F("2 · un push con la marca de otro commit pasó");
    // Una marca con el nombre del commit pero copiada de otro (adentro dice otro sha): rechazado.
    writeFileSync(join(marcas, shaB), contenidoMarca(shaA));
    if (push("claude/prueba").status === 0) F("2 · una marca copiada de otro commit dejó pasar el push");
    rmSync(join(marcas, shaB));
    // A master sin marca: rechazado.
    if (push("master").status === 0) F("2 · un push a master sin marca pasó");
    // Con su marca, escrita por la misma función del runner: aceptado.
    const m = marcarSiCorresponde(["--quick"], 0, { corridos: 3, esperados: 3 }, clon);
    if (!m.ruta) F(`2 · el runner no dejó la marca en un árbol limpio: ${m.motivo}`);
    const con = push("claude/prueba");
    if (con.status !== 0) F(`2 · un push con su marca fue rechazado: ${con.stderr.slice(0, 120)}`);
    else if (g(remoto, ["rev-parse", "refs/heads/claude/prueba"]) !== shaB) F("2 · el push con marca no llegó al remoto");
    // Una rama fuera del alcance, sin marca: pasa.
    if (push("otra/rama", shaA).status !== 0) F("2 · el candado frena una rama que no es master ni claude/*");
    // Con el árbol con cambios, el runner no marca.
    writeFileSync(join(clon, "a.txt"), "tres\n");
    if (marcarSiCorresponde(["--quick"], 0, { corridos: 3, esperados: 3 }, clon).ruta) F("1 · el runner marcó con el árbol con cambios");
  } catch (e) {
    F(`2 · no se pudo armar el repo de prueba: ${String(e).slice(0, 160)}`);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }

  // ── §3 · el runner deja la marca al final del QUICK ──
  const runner = leer("scripts/eval/golden/runner.ts").replace(/\/\/[^\n]*/g, "");
  // ⚠ ACTA (01-dic-2026) · la marca recibe además los tiers corridos y esperados, y el exit 0 los exige (§4).
  if (!/const marca = marcarSiCorresponde\(argv, totalHard, \{ corridos: tiersCorridos, esperados: TIERS_ESPERADOS \}\);\s*console\.log\(marca\.ruta \? [^\n]*: [^\n]*\);\s*process\.exit\(totalHard === 0 && tiersCorridos === TIERS_ESPERADOS \? 0 : 1\);/.test(runner)) F("3 · el runner no deja la marca al final del QUICK (o no con el total de fallas duras)");
  if (!/^scripts\/hooks\/pre-push text eol=lf$/m.test(leer(".gitattributes"))) F("3 · el hook no está fijado en LF (.gitattributes)");

  // ── §4 · el QUICK entero o nada (01-dic-2026, decisión de Fabrizio) ──
  // El 01-dic-2026 un QUICK se cortó a mitad (faltaba node_modules) y la línea que lo lanzó dio exit 0 porque era el de un
  // `echo`. La marca y el exit 0 exigen que hayan corrido TODOS los tiers del QUICK; un corte termina en rojo, sin marca.
  const T = (corridos: number, esperados: number) => ({ corridos, esperados });
  if (!debeMarcar({ argv: ["--quick"], hard: 0, limpio: true, tiers: T(5, 5) })) F("4 · con todos los tiers corridos no se marca");
  if (debeMarcar({ argv: ["--quick"], hard: 0, limpio: true, tiers: T(4, 5) })) F("4 · se marca con un tier sin correr");
  if (debeMarcar({ argv: ["--quick"], hard: 0, limpio: true, tiers: T(0, 0) })) F("4 · se marca sin ningún tier esperado (el conteo no corrió)");
  const fuente = ["  totalHard += cuenta(a()).hard;", "  // totalHard += cuenta(b()).hard;", "  totalHard += cuenta(await c()).hard;", "  totalHard += d().hard;"].join("\n");
  if (tiersDelQuick(fuente) !== 2) F(`4 · el conteo de tiers esperados no cuenta solo los que pasan por cuenta() (${tiersDelQuick(fuente)} de 2)`);
  const sueltos = runner.split("\n").filter((l) => /run[A-Za-z0-9]+Tier\(/.test(l) && !/^import /.test(l) && !/cuenta\(/.test(l) && !/runStrTier\(|runAmbasTier\(|runRecomputeTier\(/.test(l));
  // El tier QUICK (recompute) se cuenta en su propia línea, y saltado por el filtro también (con su línea, nunca en silencio).
  if (!/totalHard \+= cuenta\(\{ hard: ceroSeedsEsFalla\("TIER QUICK", quick\.length\) \}\)\.hard;\s*\} else cuenta\(\{ hard: 0 \}\);/.test(runner)) F("4 · el tier QUICK (recompute) no pasa por cuenta()");
  if (sueltos.length) F(`4 · ${sueltos.length} tier(s) del QUICK no pasan por cuenta(): ${sueltos[0].trim().slice(0, 90)}`);
  if (!/const marca = marcarSiCorresponde\(argv, totalHard, \{ corridos: tiersCorridos, esperados: TIERS_ESPERADOS \}\);/.test(runner)
    || !/process\.exit\(totalHard === 0 && tiersCorridos === TIERS_ESPERADOS \? 0 : 1\);/.test(runner)
    || !/const TIERS_ESPERADOS = tiersDelQuick\(readFileSync\(__filename, "utf8"\)\);/.test(runner))
    F("4 · el runner no exige todos los tiers para la marca y el exit 0, o no cuenta los esperados desde su propio código");
  // En vivo: el runner cortado antes del primer tier (QUICK_CORTAR_EN=0) sale en rojo, dice que se cortó y no marca.
  const corte = spawnSync(process.execPath, ["--import", "tsx", join(RAIZ, "scripts/eval/golden/runner.ts"), "--quick"], { cwd: RAIZ, encoding: "utf8", env: { ...process.env, QUICK_CORTAR_EN: "0" }, timeout: 120_000 });
  const salida = `${corte.stdout ?? ""}${corte.stderr ?? ""}`;
  if (corte.status === 0 || !/✗ ROJO — el QUICK se cortó: corrieron 0 de \d+ tiers/.test(salida) || !/sin marca del QUICK verde: el QUICK no corrió entero/.test(salida) || /marca del QUICK verde: [A-Z]:|marca del QUICK verde: \//.test(salida))
    F(`4 · el runner cortado no sale en rojo sin marca (exit ${corte.status}): ${salida.replace(/\s+/g, " ").slice(-160)}`);

  for (const f of fallas) console.log(`  ✗ ${f}`);
  if (fallas.length === 0) console.log("  ✓ VERDE — sin marca no sube: ni sin QUICK, ni con la marca de otro commit, ni a master; con su marca, sí; las demás ramas pasan");
  return { hard: fallas.length };
}
