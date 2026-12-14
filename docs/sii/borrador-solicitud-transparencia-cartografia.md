# Borrador · Solicitud de acceso a la información al SII: la ubicación de los predios

**Estado: BORRADOR para que lo revise Fabrizio y un abogado. No se ha enviado nada.**
Redactado el 13-dic-2026, como parte de la tercera vuelta de «Valor con ventas reales» (`docs/sii/valor-ventas-reales-medicion.md`, Parte 2).

## Antes de enviarlo: lo que tiene que decidir un abogado

1. **En nombre de quién va.** Puede ir a nombre de Yape Digital SpA o de una persona natural. La Ley 20.285 no exige explicar el motivo de la solicitud (art. 11, letra g). Hay que decidir si conviene decir para qué se usará; este borrador no lo dice.
2. **El reúso.** Lo entregado por transparencia es información pública, pero hay dos textos que limitan su uso y conviene leer con calma:
   - el aviso del visor SII Mapas: la información es «referencial» y el SII no responde por su uso «para fines diversos» de la Ley 17.235;
   - las resoluciones que autorizan los servicios WMS/WMTS a municipios, que prohíben copiar, publicar o vender.
   Ninguno de los dos regula por sí mismo lo que se entrega por transparencia. Hay que confirmarlo.
3. **El precedente en contra.** En C575-09 (transferencias), el Consejo para la Transparencia acogió el amparo, pero la Corte de Apelaciones después acogió el reclamo del SII. Esta solicitud pide otra cosa: no pide montos, partes ni transacciones, solo la ubicación de cada rol, que el visor ya muestra predio a predio. Igual hay que evaluar el riesgo.
4. **La capa de terceros.** En C1924-21, el Consejo rechazó entregar la cartografía porque una parte era de CIREN (convenio de 2011, art. 21 N°2) y porque armarla tomaba unos 78 días (art. 21 N°1, letra c). Por eso este borrador pide primero **un punto por rol**, que no requiere entregar la capa de CIREN, y acepta entregas parciales.
5. **Dos documentos no verificados**, que hay que conseguir antes de enviar:
   - el Oficio ORD 188/2025 del SII a la SMA, que entregaría centroides WGS-84 por predio. Si existe, es el mejor antecedente: el SII ya generó ese archivo para otro organismo;
   - la Res. Ex. N°32, sobre la venta del catastro.

## Texto de la solicitud

> **A:** Servicio de Impuestos Internos — Solicitud de acceso a la información pública (Ley N° 20.285), vía Portal de Transparencia del Estado.
>
> **Solicitante:** [NOMBRE O RAZÓN SOCIAL] · [RUT] · [CORREO PARA NOTIFICACIONES]
>
> **Información solicitada:**
>
> 1. Para cada predio de la Región Metropolitana registrado en el catastro de bienes raíces del SII, las coordenadas de un punto representativo del predio (por ejemplo, el centroide de su polígono o el punto que despliega el visor «SII Mapas» al buscar el rol), en el sistema WGS-84, junto con la comuna, la manzana y el predio (número de rol) a que corresponde.
>    Se pide en un archivo de texto delimitado (CSV) con cinco columnas: código de comuna, manzana, predio, latitud y longitud. Agregar la fecha de corte de la información.
> 2. En subsidio de lo anterior, si el punto por predio no existiera como dato: la capa digital de polígonos de los predios (la que el SII identifica como «Bienes Raíces – polígonos»), con el rol de cada polígono, en formato shapefile, GeoPackage o GeoJSON. Se acepta que se excluya o se tache cualquier componente cuya titularidad sea de un tercero, por ejemplo de CIREN.
> 3. En subsidio de los dos puntos anteriores: el centroide de cada manzana (código de comuna, manzana, latitud y longitud), en el formato del punto 1.
>
> **No se solicita** el nombre, el RUT ni ningún otro dato de los propietarios, ni avalúos, montos o transacciones.
>
> **Entrega parcial:** si reunir la información para toda la región significara una carga excesiva, se acepta una entrega por etapas o limitada, en primer lugar, a las comunas de la provincia de Santiago más Puente Alto y San Bernardo.
>
> **Fundamentos:**
> - La información obra en poder del SII y fue elaborada con presupuesto público (arts. 5 y 10 de la Ley 20.285).
> - El propio SII la exhibe predio a predio, con sus coordenadas, en su visor público «SII Mapas» (www4.sii.cl/mapasui). El visor declara que la información espacial está almacenada en WGS-84. Por eso no se trata de crear un documento nuevo (cf. decisión C3955-17), sino de entregar en un archivo lo que ya existe en formato digital.
> - El Consejo para la Transparencia ha ordenado entregar información catastral sin datos de propietarios (A296-09) y la planimetría de la Región Metropolitana (C577-11 y C639-11), y ordenó entregar los atributos del catastro en C1924-21.
> - Lo pedido no contiene datos personales (art. 21 N°2 no aplica), y la solicitud acepta excluir componentes de terceros.
>
> **Forma de entrega:** electrónica, al correo indicado.

## Referencias (según la investigación de la tercera vuelta; los enlaces se revisaron el 13-dic-2026)

- C575-09, decisión del Consejo para la Transparencia y fallo de la Corte: https://www.sii.cl/normativa_legislacion/jurisprudencia_judicial/fallos_consejo/2011/jj2684.htm
- A296-09: https://www.sii.cl/normativa_legislacion/jurisprudencia_judicial/fallos_consejo/2011/jj2730.htm
- C577-11: https://extranet.consejotransparencia.cl/Web_SCW/Archivos/C577-11/C577-11_decision_web.pdf
- C3955-17: https://extranet.consejotransparencia.cl/Web_SCW/Archivos/C3955-17/DecisionWeb_C3955-17.pdf
- C1924-21: https://extranet.consejotransparencia.cl/Web_SCW/Archivos/C1924-21/DecisionWeb_C1924-21.pdf
- Interoperabilidad SII Mapas con municipios (WMS/WMTS): https://www.sii.cl/sitios_de_interes/interoperabilidad_cartografia_municipalidades.pdf
- Res. Ex. 171 (3-dic-2026), autorización del servicio a una municipalidad: https://www.sii.cl/normativa_legislacion/resoluciones/2026/reso171.pdf
- Estructura del archivo «Detalle Catastral» (no trae coordenadas): https://www.sii.cl/bbrr/descargas/estructura_detalle_catastral.pdf
