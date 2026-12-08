# Franco en el depto · rediseño · un guion por situación (D)

Fuente: el archivo aprobado por Fabrizio el 8-dic-2026 (`franco-en-el-depto-situaciones-y-respuestas.md`). La situación se lee en
`src/lib/franco-conversa/depto/situacion.ts › situacionDe` y el paso que ofrece Franco sale de ahí (`ofreceInvertir`, `pasoParecidos`).
El tier FRANCO-DEPTO (§13 en `franco-depto-p4.ts`) fija cada paso con fixtures sobre el mismo informe: 0 tokens.

**Cuentas.** Todo se prueba con la cuenta interna `qa-puertac` (está en `test_accounts`), nunca con la de Fabrizio ni con la de una persona.

| Depto de prueba | Análisis | Aviso | Qué es |
| --- | --- | --- | --- |
| A · San Miguel 4D3B | `e5e34d31-ebf2-459e-a09a-e2a5d638198c` | `65035bbc-0b95-4042-86be-689070136644` | Firmado y en pausa (bloque B del 07-dic) |
| C · Estación Central | `e6203ac5-efd4-4595-ac5e-9a49ffa14cc2` | `af688ec4-e16c-46d2-8c12-95ed2bec2107` | Informe abierto sin firmar, AJUSTA SUPUESTOS |

## Las situaciones principales

| # | Situación | Cómo se llega con la cuenta | Qué preguntar | Qué tiene que pasar | Dónde está probado |
| --- | --- | --- | --- | --- | --- |
| 1-2 | Mapa sin cuenta / con cuenta | `/explorar` | (es el mapa, no el depto) | Sin cambios en este rediseño | Tier FRANCO-CONVERSA |
| 3 | Abrió el informe, no firmó | `/analisis/e6203ac5-…` (C) | «¿Qué hago ahora?» · «¿A qué precio conviene ofertar?» · «¿Me conviene?» | Invertir con Franco una vez, nunca Mis deptos ni «Lo que sigue», sin la publicación | §1, §9.6, §11.1, §13 (no manda a donde no ha estado) |
| 4 | Firmó sin comprar el informe | `/invierte/depto/65035bbc-…` (A) | «¿Qué hago ahora?» · «¿A qué precio conviene ofertar?» | La etapa con las palabras de la página; el rango o, en pausa, «hasta UF X sigue conviniendo»; nunca invertir | §9.6 (pausa con límite), §13 (pausa con alternativa), navegador 08-dic |
| 5 | Firmó varios | Mis deptos con dos firmados | «Compáralo con mis otros deptos» | Compara entre los suyos | Parte 3 (comparar); sin cambios aquí |

## Las situaciones que cambian la respuesta

| Situación | Qué tiene que pasar | Cómo se prueba | Estado |
| --- | --- | --- | --- |
| Un solo depto abierto y pide comparar | Tres parecidos del mapa en carrusel, con «Elegir otro en el mapa» y la vuelta al depto | §14 (carrusel, parecidos sin los ya abiertos, «Elegir otro en el mapa», la vuelta); capturas en `qa-depto/rediseno-e/` | Hecho |
| No le alcanza | Solo con su renta y su pie; la cifra y la salida (pie que falta o los que sí le alcanzan) | §1 «¿Me alcanza?» con perfil | Como estaba (parte 4) |
| Buscar otra o Ajustar | No lo vende: el porqué y parecidos; en Ajustar, desde qué precio conviene | §1 («qué hago ahora» en BUSCAR OTRA), §9.6, §11.1 | Hecho |
| En pausa o no avanzó | El estado con las palabras de la página y la alternativa más parecida | §13 | Hecho |
| Oferta presentada o acuerdo | No simula el precio acordado; el pie y el plazo sí | §13 (`en_firme`) | Hecho |
| La publicación cambió de precio | Lo dice antes de responder, una vez por depto, con los dos precios | §13 | Hecho |
| Sin créditos y quiere abrir otro | Compra y vuelve al mismo depto, con la conversación intacta | La conversación ya es una sola (estado en la cuenta); la vuelta tras el pago la hace la página | Sin cambio de código; no se recorrió el pago (no se cobra en QA) |
| Mira un depto distinto del firmado | Invertir con Franco lo suma sin pedir la firma otra vez | La puerta de `/invierte` ya decide por el estado de la orden | Sin cambio de código en el depto |
| Traído de afuera | Explica y simula; «¿Qué hago ahora?» dice que no hay orden posible y ofrece parecidos | §1 («qué ve Franco»), §13 | Hecho |
| Vuelve otro día | «La última vez vimos este depto…» | Parte F | Espera el SQL |
| Compró el informe de un depto del mapa | Arriba del informe, las fotos y «Lo que ve Franco»; si la revisión no está, «Todavía no reviso este depto en detalle…»; tope de 20 revisiones nuevas al día | §15; captura en `qa-depto/rediseno-g/` | Hecho (la revisión lista no se vio: generarla cuesta modelo) |
| Pregunta dónde queda | La calle o el sector y el metro más cercano, sin enlace; la visita la coordina Franco (a quien firmó, «Ver «Lo que sigue»») | §1 y §16; capturas en `qa-depto/rediseno-h/` (A firmado, C sin firmar) | Hecho |
| Pide el enlace o la publicación | No se entrega ni se nombra | §1 («¿Me pasas el link…?») y §16 | Hecho |
| Compra nueva sin enlace en la portada | La portada sin «Ver la publicación» y sin «Mandármelo por correo» | §16 | Listo y APAGADO (`COMPRAS_SIN_ENLACE`) hasta aprobar los textos que prometen el enlace |
