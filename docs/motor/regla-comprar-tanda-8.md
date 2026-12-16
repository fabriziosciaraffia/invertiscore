# Regla de Comprar · tanda 8: publicadores y bajas (16-dic-2026)

Diseño: `regla-comprar-diseno.md`, §D, lugares 20 y 21. Decisión de Fabrizio, 16-dic-2026.

## Lo construido

- **El recuento de publicadores** (`recontarPublicadores`, `src/lib/publicadores/publicadores-servidor.ts`) y **el orden del relleno**
  (`depsRelleno › candidatos`, `relleno-servidor.ts`) reciben `regla`.
  - Con la regla encendida para todos pasan `p_regla: true`: «convienen» son los Comprar de la regla (los nuevos siguen con el motor,
    como lo hace la función SQL).
  - Apagada o en prueba, la llamada es **exactamente** la de antes: `rpc("recontar_publicadores")` sin argumentos y
    `rpc("relleno_publicadores_candidatos", { p_limite })`.
- **La ruta del cron** (`/api/cron/relleno-publicadores`) decide la regla una vez por corrida con `reglaEnLosMensajes`, la misma de los
  correos: con el candado `ENCENDIDA_PARA_TODOS = false` responde `false` sin leer nada. Va a las tres llamadas (el recuento sin Decodo,
  el relleno y el recuento final).
- **Al encender no se recalcula en el acto.** No hay otro llamador: lo hace la corrida siguiente, a los 10 minutos.
- **La tabla de inscripciones de `/admin/invierte`** pasa por `celdaVeredictoInscripcion` (`src/lib/regla-comprar/admin-invierte.ts`):
  - apagada o en prueba, «Comprar · 84», lo guardado al inscribirse, como hoy, y la página no lee niveles;
  - encendida para todos, el nivel de hoy del depto (`nivelesPorId`), sin puntaje: «Comprar», «Ajustar», «No conviene» (un Ajustar sin
    precio objetivo o con rebaja sobre 15 % es «No conviene», como en el mapa). Sin nivel de hoy, el veredicto guardado, sin puntaje.
- **El cierre de bajas (lugar 21)** no cambia: `cerrar_bajas()` copia `nivel_activo`, `g_empate` y `activo_version` desde la tanda 0
  (verificado en el catálogo el 16-dic-2026).

SQL: ninguno. `recontar_publicadores(p_regla boolean default false)` y `relleno_publicadores_candidatos(p_limite, p_regla boolean
default false)` están aplicadas desde el 13-dic (migración `20261216_regla_comprar_2_9_a_2_11_alternativas_publicadores.sql`).

Medición de lo que cambia (16-dic-2026, ~10:40 UTC, con la corrida del activo de la mañana en curso): «convienen» pasa de 4.534 a 3.926
(entran 540, salen 1.148); 416 de los que convienen con la regla no tienen publicador leído, unas dos horas de relleno a 200 por hora.

## Pruebas

- **REGLA-COMPRAR §21 (nueva).** Las funciones de verdad sobre una base falsa que anota cada `rpc`, apagada y encendida; la ruta con un
  solo estado de `reglaEnLosMensajes` en sus tres llamadas; ningún recálculo desde el admin ni el interruptor; «prueba» no enciende;
  la columna de inscripciones en seis casos, apagada igual a hoy.
- **PUBLICADORES §4, reescrita con acta.** La guarda «sin Decodo la ruta cierra antes del relleno» buscaba `correrRelleno(depsRelleno(admin))`;
  ahora busca `depsRelleno(admin, regla)` y exige que exista (antes, un texto ausente daba −1).
- **15 mutaciones, las 15 en ROJO**, cada una con el archivo restaurado después:
  recuento encendido sin `p_regla` · recuento apagado con `p_regla` · relleno encendido sin `p_regla` · relleno apagado con `p_regla` ·
  la ruta sin la regla en el relleno (REGLA-COMPRAR y PUBLICADORES) · sin Decodo la ruta corre el relleno · el recuento sin Decodo sin la
  regla · la regla de la ruta forzada · la tabla encendida con puntaje · la tabla encendida sin el nivel de hoy · la tabla apagada sin
  puntaje · la página lee niveles siempre · la página pasa la regla siempre encendida · «prueba» enciende los mensajes.

## Lo que no se revisó en el navegador

`/admin/invierte` exige una cuenta de admin, y la única es la de Fabrizio: no se usa para pruebas. Apagada, la página es la de hoy
carácter por carácter (la columna sale de la misma expresión, ahora dentro de `celdaVeredictoInscripcion`, y la prueba lo fija).
Encendida no se puede ver hasta abrir el candado.
