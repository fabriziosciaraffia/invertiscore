# Regla de Comprar — revisión con sesión de la tanda 3 (14-dic-2026)

Con la fila `config.regla_comprar = {"estado":"prueba"}` (la escribió Claude el 14-dic a las 16:18). Rama en 9ca45f65, construida
con `npm run build` en un árbol limpio y servida con `next start` en local (el puerto 3000, el único que acepta la llave de Maps), con
la base real. El preview está detrás del inicio de sesión de Vercel y no se pidió un enlace para saltarlo: la revisión fue en local,
con el mismo código que el preview.

- **Cuentas**: qa-puertac (`…-invita-chromium-c`) y qa-invierte, las dos en `test_accounts`. La sesión salió de un enlace de un solo
  uso generado en el servidor (no manda correos), y las cookies quedaron en un archivo que no se imprimió. Meta, PostHog y las demás
  medidas quedaron bloqueadas en el navegador.
- **Medida**: 360 × 740, el teléfono. Sin scroll horizontal en ninguna pantalla (`scrollWidth` 360) y la consola sin errores.
- **Cupo de lecturas del mapa**: no se gastó. Abrir la tarjeta no lee la ficha, y no se tocó «Ver este depto» ni «Analizar».
- **Guardados**: se guardaron tres deptos con qa-invierte para ver la pantalla. Después se quitaron desde la misma pantalla, y quedaron
  cero en `explorar_guardados`.
- **Con perfil**: **no se revisó**. Ninguna de las dos cuentas tiene un perfil de la asesoría (`tipo_perfil` y `plazo_anios` vacíos), y
  escribirles uno con un plazo poco común queda para cuando Fabrizio o Claude lo autoricen. Sin eso, `/explorar/perfil` vuelve al mapa,
  que es lo que corresponde.

Capturas en `capturas-tanda-3-sesion/`: `pc-*` es qa-puertac, `qi-*` es qa-invierte y `rc-*` es producción (refranco.ai).

## Producción no cambió

En refranco.ai, sin sesión y con qa-puertac (`rc-*`):
- «4.200 de 18.663 convienen» y «y 2.835 más si negocias el precio»;
- la tarjeta con puntaje («− Ajustar · 66», «✓ Comprar · 83»), el flujo al peso («$116.029», «a 30 años») y la rebaja de hoy («Conviene
  desde UF 6.062 · 5,3 % menos»);
- la lista con «✓ Comprar · 91 al precio publicado · +$87.052».

Es lo mismo de antes de la fila: master no la lee.

## Con la regla (local, rama)

- **Mapa**: «3.814 de 16.134 convienen».
- **Lista**: «7.459 deptos · 3.814 ✓ Comprar · 3.645 − Ajustar».
- **Tarjeta**: «Rinde al año (bruto)», «Pones al mes» o «Te sobran al mes» redondeado a mil, «Conviene desde UF X» y sin puntaje.
- **Comparación** (Ajustar de Ñuñoa contra Comprar de Santiago): «El de Parque O'Higgins (F‑69571) conviene al precio publicado; el de
  Chile España (F‑69173), desde UF 6.388.» Debajo, «Todas con pie 20 % a 30 años».
- **Guardados**: «Ajustar · Conviene desde UF 6.388 · Pones al mes $116.000» y «Comprar · Te sobran al mes +$41.000».

## Lo que se encontró (también lo chico)

1. **El inicio (dashboard) dice otra cifra.** «Ver los 4.200 de Santiago en el mapa» y «Estos son 5 de los 4.200 deptos que convienen
   hoy», mientras el mapa dice 3.814. La selección de la semana sigue con puntaje («Comprar · 83») y con «+$154.210 te queda» o «−$22.811
   sale de tu bolsillo», al peso. Son los lugares 14 y 16 del diseño, que todavía no tienen la regla (tanda posterior), pero hoy, para
   una cuenta en «prueba», las dos pantallas no calzan. Además, el botón dice «de Santiago» y la selección es de Ñuñoa.
2. **La comparación de Guardados no tiene la forma de la regla.** La fila «Flujo mensual» muestra «$268.000» para el No conviene (sin
   signo, y no dice si se pone o sobra) al lado de «+$41.000». También muestra el flujo y el rinde del No conviene, que la tarjeta del
   mapa no muestra.
3. **Un Ajustar con una rebaja de 0,2 %**: «Conviene desde UF 6.388» para uno publicado en UF 6.401 (F‑69173, Ñuñoa). La decisión de la
   pregunta 2 del diseño fue mostrarlo desde 0,1 %. Se ve raro: $540.000 de diferencia en un depto de $266 millones.
4. **Ajustar que deja plata al mes**: «− Ajustar · Te sobran al mes +$17.000 · Conviene desde UF 1.807» (F‑37033, Santiago). Para quien
   lee, deja plata y aun así no conviene. La regla lo explica en «¿por qué?», pero la tarjeta sola no.
5. **Mismo depto, signo distinto según el plazo**: el estudio de 22 m² de Estación Central (F‑70002) deja +$40.767 a 30 años y pide
   $2.263 a 20 (`flujo_20_20`). Con un perfil a 20 años pasaría de «Te sobran» a «Pones $2.000». No se vio en pantalla porque falta el
   perfil.
6. **Comprar con datos raros fuera del mapa, bien filtrados**:
   - dos de 375 y 380 m² en Providencia y Vitacura, con arriendos de $4,7 y $5,5 millones estimados con el m² de la comuna y +$2 millones al mes,
     marcados `arriendo_sospechoso` y fuera del mapa;
   - un Ñuñoa de 67 m² a UF 1.929 (aviso 6d4cbfbe), fuera del mapa por precio bajo el 60 % del m² de la comuna: `?a=` no abre nada,
     sin aviso.
   El conteo de convienen ya los descuenta (la misma condición).
7. **Vitacura, 300 m² a UF 17.503**: Comprar con «Te sobran +$835.000» (`pc-card-vitacura`). Está dentro del mapa: arriendo de $4,5
   millones, no marcado como sospechoso.
8. **«Ordenar: Puntaje»** sigue en la lista con la regla. El orden por puntaje se quedó (decisión 7), pero la palabra se ve en una
   pantalla que ya no muestra puntajes.
9. **El modo comparar sobrevive a cambiar de página**: «Toca el depto con el que quieres compararlo» siguió en pantalla al ir a
   `?n=10` y al volver de `/explorar/perfil`. Puede ser a propósito (se guarda en la pestaña), pero no hay una tarjeta a la vista que
   diga con cuál.
10. **«tasa de 4,14 %» en Filtros** mientras «Pones al mes» viene de la noche, evaluada con la tasa de esos días (ver la respuesta A5
    en el reporte). La diferencia es de una mediana de $4.062 al mes.
11. **`?n=10` (la capa Negociar) no cambia nada con la regla**: los Ajustar ya están en el mapa con su «Conviene desde», y Filtros no
    tiene la opción. Es lo que dice el diseño (lugar 18), pero el enlace viejo con `?n=` cae al mapa sin decir nada.
