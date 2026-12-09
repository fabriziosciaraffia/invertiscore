# Merge de `claude/recorrido-p1` a master · preparación (09-dic-2026)

Nada de esto sube a master sin el OK de Fabrizio para estos commits exactos. Este documento dice qué trae la rama, qué queda a la
vista de todos y cómo se vuelve atrás.

## 1. Qué trae la rama
- `origin/master` = **ee317a40** (leído con `git fetch` el 09-dic). La rama está **0 commits atrás**: el merge es un avance rápido.
- **La rama sale de `claude/franco-en-el-depto-p1` (459cc6c2), que todavía no está en master.** Mergear esta rama sube también esa:
  son **72 commits** sobre master (166 archivos). Lo de la barra de Franco en el depto ya tiene su documento
  (`merge-franco-en-el-depto.md`) y sigue valiendo. Lo propio de esta rama son los últimos tres commits (42 archivos):

| Commit | Qué es |
|---|---|
| `dc14025d` | Las reglas del recorrido de la página y la fase 0 con las decisiones del 9-dic (documentos, sin código) |
| `cd1b2df2` | **Tanda 0**: el informe deja de mandar al mapa a elegir; «Compáralo con otro» muestra los tres parecidos (lámina 15b) |
| `b55b202d` | **Tanda 1**: comparar en el mapa, nivel 1 (láminas 14 y 14a) y el tier COMPARAR-MAPA |
| (este documento) | El documento de merge |

## 2. Qué queda a la vista de quién
- **Tanda 0 vive en la barra de Franco del depto**, que sigue detrás del modo lista (`config.asesoria_modo = lista`): la ven solo los
  dispositivos habilitados en /admin/asesoria y las cuentas de prueba.
- **Tanda 1 vive en el mapa público (/explorar) y NO está detrás de ningún interruptor.** Con el merge, toda persona que abra un pin ve
  «+ Comparar» en la tarjeta; sin cuenta, el botón abre la hoja de registro. **Si se prefiere sacarlo primero a la lista, hay que
  decirlo antes del merge**: es un cambio chico (la prop `comparar` de la tarjeta solo cuando `asesoria.habilitada`).

## 3. SQL, variables y crons
- **SQL: ninguno.** La selección vive en `sessionStorage` del navegador (`franco_comparar_mapa`); no se escribe nada en la base.
- Variables: ninguna nueva. Crons: ninguno nuevo en estos tres commits (los de la otra rama están en su documento).
- Sin gasto de API: comparar en el mapa no llama al modelo; el flujo a otro plazo usa la misma ruta que ya usa la tarjeta
  (`/api/explorar/flujo-plazo`), y solo con la vista abierta.

## 4. Lo que cambia para quien usa la barra del depto (tanda 0)
- Salen: el carrusel con tabla, «Elegir otro en el mapa», las dos puertas de la tarjeta, «Volver al de X», el pin propio con su
  rótulo, el chip de dormitorios del elegido y la conversación aparte mientras elige.
- «Compáralo con otro» muestra los tres parecidos del mapa; cada uno abre su pin en el mapa (`/explorar?a=<id>`).
- Sin otro informe, comparar lo dice y no ofrece ir al mapa. **Con dos o más informes, la comparación de a dos en el chat se queda
  hasta la tanda 3** (la comparación de Mis deptos, decisión 8).
- Enlaces al mapa que se quedan porque no son para elegir: «Seguir mirando», «Ver los que te alcanzan» y la vuelta al mapa.

## 5. Cómo se vuelve atrás
- Todo: `git revert` de `b55b202d` y `cd1b2df2` (en ese orden). No hay datos que limpiar.
- Solo el mapa: revertir `b55b202d`. La selección guardada en el navegador queda sin lector y no molesta.

## 6. Gates (sobre el commit que se sube)
`tsc`, `next lint` entero, `typecheck:scripts`, `npm run build` en un árbol limpio y el QUICK completo (con el tier nuevo
COMPARAR-MAPA). Las cifras exactas y el commit del preview van en el reporte de la rama.
