# Las dos puertas de un depto · FASE 0 (04-dic-2026)

Láminas: `07c-dos-puertas.html` (la respuesta a «¿Por qué el 1?» con los dos botones) y `B-invertir-con-franco.html` (la hoja de firma).

## Lo que existe hoy

**Puerta 1 · Ver este depto (1 crédito)**
- Sin cuenta: `alVerDepto` abre `HojaCuenta`; la vuelta (`destinoDeVuelta`) trae `a=<aviso>&hacer=ver`. El perfil del chat se guarda en `inv_perfiles` al dar el alta y la conversación sobrevive en sessionStorage, en la misma pestaña.
  Al volver **no se abre el depto**: queda el pop-up «Analizar» por tocar, y el depto se busca solo entre los Comprar.
- Sin créditos: el pop-up ofrece las compras (`comprasDeExplorar`), Flow vuelve a `/explorar?…&a=<id>&analizar=1` y el informe se abre solo, en la misma pestaña (el chat sobrevive). Contra el doble cobro hay tres resguardos: `autoHecho`, `analizadosVivos` y la clave única de `guia_analisis`.
  También aquí el depto se busca solo entre los Comprar.

**Puerta 2 · Invertir con Franco (sin costo)**
- En el mapa (`alInvertir`) son dos pasos: contacto (cuándo compra, pie, WhatsApp, permiso) y firma en `/invierte/<id>/firma` (nombres, apellidos, RUT, la casilla, leída hasta el final).
- Firmar **no** deja el depto en Mis deptos: eso lo hace `sumarDepto`, y exige perfil, que alcance y un máximo de deptos activos.
- Los detalles gratis ya existen: con orden firmada y depto usado, `verGratisInvierte` no cobra.
- En el chat, `avanzar` pide `hoja:"firma"`, pero `asesoria.tsx` solo atiende `hoja:"cuenta"`, y nadie le avisa a la conversación que se firmó.

## Lo que falta y cómo se arma

1. **Chat.** Después de recomendar o explicar un depto, Franco ofrece las dos puertas («¿Quieres verlo primero, o lo gestiono yo por ti?») con sus notas: «1 crédito · te quedan N» (o «el primero es gratis») y «Sin costo · firmas la orden».
   - Las frases «quiero invertir en el 2», «lo quiero» y «cómo lo compro» van a la puerta 2, con botón.
   - «Ábrelo», «veámoslo» y «sí» van a la puerta 1, con botón.
   - Al volver de abrir un depto, Franco ofrece «Invertir con Franco» una vez; con un no, no insiste.
2. **Un solo nombre**: «Invertir con Franco». Reemplaza a «Quiero avanzar con este», al botón del mapa «Sumar a mis opciones de inversión» y a sus variantes.
3. **Hoja de firma (lámina B)** para quien tiene el perfil de la asesoría: nombres, apellidos, RUT y WhatsApp, todos obligatorios, y el botón «Firmar y seguir».
   - Un endpoint nuevo guarda el contacto (el pie sale del perfil, como ya hace `contactoDeAsesoria`; la urgencia queda vacía, como en «Seguir con estos deptos»), firma con `firmar` y suma el depto con `sumarDepto`.
   - Después, el chat recibe `{tipo:"firma"}` y el depto se abre gratis por `verGratisInvierte`.
   - Si `sumarDepto` no puede (fuera de alcance o el máximo de deptos), Franco lo dice en una línea.
   - Sin el perfil de la asesoría (desde el mapa, sin chat), sigue el flujo de dos pasos de hoy, con el botón renombrado.
4. **Orden ya firmada.** El botón va directo a ese depto en Mis deptos: lo suma si no estaba y abre sus detalles sin hoja.
5. **Puerta 1 sin cuenta.** Al volver del alta, el depto se analiza solo (gasta el regalo) en vez de quedar en el pop-up. En las dos vueltas (alta y pago), el depto se busca en todo el mapa y no solo entre los Comprar.

## Lo que toca la orden o el cobro (Fabrizio tiene que verlo)

- **La casilla y la lectura hasta el final.** La base las exige: `check (acepto_casilla)` y `check (leyo_hasta_el_final)` en `inv_ordenes`.
  La lámina B no trae casilla. Sin migración, la hoja queda así:
  - tiene el aspecto de la lámina;
  - si la persona toca «Firmar y seguir» sin haber leído, la orden se abre dentro de la misma hoja y firma al llegar al final;
  - «Firmar y seguir» al lado de «QUÉ FIRMAS» cuenta como aceptar.

  Firmar sin leer hasta el final necesita una migración que afloje esa regla. **No la escribo; la decide Fabrizio.**
- **El permiso de WhatsApp.** Hoy es una casilla obligatoria. En la lámina queda implícito («un WhatsApp para avisarte»), y se anota `permiso_whatsapp_at` al firmar. Lo tiene que ver Fabrizio.
- **El cobro y los precios no cambian.** La puerta 2 abre gratis con la regla que ya existe (`verGratisInvierte`). La puerta 1 cobra igual que hoy (`chargeAnalysisCredit`). El texto de la orden y `VERSION_ORDEN` no se tocan.
- **Sin SQL.**
