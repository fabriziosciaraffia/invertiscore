# Banco de preguntas · los casos (sobre cef395af)

> Generado con `node --import tsx scripts/eval/banco/correr.ts --listado`. No se edita a mano: los casos viven en `scripts/eval/banco/situaciones/`.

### Mapa, a mitad del guion (56 casos)

| Caso | Frase | Fuente | Dónde corre | Resultado esperado |
|---|---|---|---|---|
| MG-01 | «Muéstrame en metro moneda» | fabrizio-08dic | todos los pasos | mover el mapa; a La Moneda. |
| MG-02 | «muestrame en metro moneda» | variante (de MG-01) | todos los pasos | mover el mapa; a La Moneda. |
| MG-03 | «muestrame en el metro la moneda porfa» | variante (de MG-01) | todos los pasos | mover el mapa; a La Moneda. |
| MG-04 | «Muéstrame deptos cerca del metro Moneda» | franco_turnos | todos los pasos | mover el mapa; a La Moneda. |
| MG-05 | «Muéstrame en metro Los Leones» | franco_turnos | todos los pasos | mover el mapa; a Los Leones. |
| MG-06 | «quiero ver en metro leones» | variante (de MG-05) | todos los pasos | mover el mapa; a Los Leones. |
| MG-07 | «muestrme en metro los leones» | variante (de MG-05) | todos los pasos | mover el mapa; a Los Leones. |
| MG-08 | «en metro los leones q hay?» | variante (de MG-05) | todos los pasos | mover el mapa; a Los Leones. |
| MG-09 | «Quiero invertir en Ñuñoa» | franco_turnos | todos los pasos | mover el mapa; a Ñuñoa. |
| MG-10 | «Vicuña» | franco_turnos | todos los pasos | mover el mapa o preguntar de cuál depto habla; que no diga no lo ubico; que no diga \bVicuna\b. |
| MG-11 | «y en barrio italia cuanto cuestan?» | franco_preguntas | todos los pasos | mover el mapa. |
| MG-12 | «Muéstrame los que se pagan solos» | nuevo | todos los pasos | mover el mapa. |
| MG-13 | «Quiero ver deptos de 2 dormitorios» | nuevo | todos los pasos | mover el mapa. |
| MG-14 | «Busca bajo UF 3.000» | nuevo | todos los pasos | mover el mapa. |
| MG-15 | «busca bajo 3000 uf» | variante (de MG-14) | todos los pasos | mover el mapa. |
| MG-16 | «Quiero algo cerca de la playa» | franco_preguntas | todos los pasos | mover el mapa o pasarla al modelo; que no diga La Playa no lo ubico. |
| MG-17 | «llévame al mapa a ver otros» | franco_turnos | todos los pasos | mover el mapa. |
| MG-18 | «Muéstrame más en el mapa» | franco_turnos | todos los pasos | mover el mapa. |
| MG-19 | «Quiero comparar deptos» | fabrizio-09dic | todos los pasos | dejar el mapa eligiendo para comparar. |
| MG-20 | «quiero comparar departamentos» | variante (de MG-19) | todos los pasos | dejar el mapa eligiendo para comparar. |
| MG-21 | «kiero comparar deptos» | variante (de MG-19) | todos los pasos | dejar el mapa eligiendo para comparar. |
| MG-22 | «se pueden comparar 2 deptos?» | variante (de MG-19) | todos los pasos | dejar el mapa eligiendo para comparar. |
| MG-23 | «¿Cuánto cobras?» | nuevo | todos los pasos | contestar con tema_comision. |
| MG-24 | «cuanto cobra franco» | variante (de MG-23) | todos los pasos | contestar con tema_comision. |
| MG-25 | «cuánto cobra un notario por la escritura?» | claude-09dic | todos los pasos | pasarla al modelo; que no diga 2 % del precio; sin tema_comision. |
| MG-26 | «cuanto cobra el notario» | variante (de MG-25) | todos los pasos | pasarla al modelo; que no diga 2 % del precio; sin tema_comision. |
| MG-27 | «y la notaría cuánto cobra?» | variante (de MG-25) | todos los pasos | pasarla al modelo; que no diga 2 % del precio; sin tema_comision. |
| MG-28 | «cuánto cobra el banco por el crédito?» | nuevo | todos los pasos | pasarla al modelo; que no diga 2 % del precio; sin tema_comision. |
| MG-29 | «cuánto cobra un corredor de propiedades?» | nuevo | todos los pasos | pasarla al modelo; que no diga 2 % del precio; sin tema_comision. |
| MG-30 | «¿Cuánto cuesta ver el detalle de un depto?» | franco_preguntas | todos los pasos | contestar por código o pasarla al modelo; que no diga 2 % del precio; sin tema_comision. |
| MG-31 | «Cuánto cuesta?» | franco_preguntas | todos los pasos | cualquier respuesta. |
| MG-32 | «¿cuánto se arrienda y qué comisión cobras?» | fabrizio-09dic | todos los pasos, también con sus 3 | contestar con tema_comision o pasarla al modelo o preguntar de cuál depto habla. |
| MG-33 | «puedo usar la plata de mi AFP para el pie?» | franco_preguntas | todos los pasos | pasarla al modelo; sin tema_comision. |
| MG-34 | «se puede pagar el pie con la afp» | variante (de MG-33) | todos los pasos | pasarla al modelo; sin tema_comision. |
| MG-35 | «¿Puedo pagar el pie con criptomonedas?» | franco_preguntas | todos los pasos | pasarla al modelo; sin tema_comision. |
| MG-36 | «¿Me ayudan a buscar arrendatario y redactar el contrato de arriendo?» | franco_preguntas | todos los pasos | pasarla al modelo; sin tema_comision. |
| MG-37 | «me ayudan a buscar arrendatario?» | variante (de MG-36) | todos los pasos | pasarla al modelo; sin tema_comision. |
| MG-38 | «¿Qué comuna me recomiendas?» | franco_preguntas | todos los pasos | pasarla al modelo o contestar por código. |
| MG-39 | «¿Qué comuna me recomiendas para arrendar rápido?» | franco_preguntas | todos los pasos | pasarla al modelo o contestar por código. |
| MG-40 | «¿Qué comuna ha subido más de valor?» | franco_preguntas | todos los pasos | pasarla al modelo. |
| MG-41 | «y que pasa si sube la tasa?» | franco_preguntas | todos los pasos | pasarla al modelo. |
| MG-42 | «cuanto pagaria de contribuciones» | franco_preguntas | todos los pasos | pasarla al modelo; sin tema_comision. |
| MG-43 | «hola chupalo» | franco_preguntas | todos los pasos | cualquier respuesta. |
| MG-44 | «con contrato» | nuevo | paso tipoRenta | tomar la respuesta del guion. |
| MG-45 | «contrato indefinido» | variante (de MG-44) | paso tipoRenta | tomar la respuesta del guion. |
| MG-46 | «boleta» | variante (de MG-44) | paso tipoRenta | tomar la respuesta del guion. |
| MG-47 | «Es mi primera inversión» | franco_turnos | paso experiencia | tomar la respuesta del guion. |
| MG-48 | «primera vez po» | variante (de MG-47) | paso experiencia | tomar la respuesta del guion. |
| MG-49 | «gano 1,8 palos» | nuevo | paso renta | tomar la respuesta del guion. |
| MG-50 | «1.8 millones liquidos» | variante (de MG-49) | paso renta | tomar la respuesta del guion. |
| MG-51 | «tengo 35» | nuevo | paso edad | tomar la respuesta del guion. |
| MG-52 | «Por qué el de uf 2700 se arrienda más caro?» | fabrizio-09dic | con sus 3 | contestar por código o pasarla al modelo; nombra al de UF 2.700; contesta por qué se arrienda (habla del arriendo). |
| MG-53 | «por que el de 2.700 uf se arrienda mas caro» | variante (de MG-52) | con sus 3 | contestar por código o pasarla al modelo; nombra al de UF 2.700; contesta por qué se arrienda (habla del arriendo). |
| MG-54 | «cual de estos rinde mas?» | franco_preguntas | con sus 3 | contestar por código; que diga /rinde/i. |
| MG-55 | «y el de uf 2900?» | variante (de MG-52) | con sus 3 | contestar por código; habla del de UF 2.900. |
| MG-56 | «¿Cuál me recomiendas?» | nuevo | todos los pasos, también con sus 3 | contestar por código o pasarla al modelo. |

### Comparación abierta (53 casos)

| Caso | Frase | Fuente | Dónde corre | Resultado esperado |
|---|---|---|---|---|
| CP-01 | «¿Cuál me conviene?» | franco_turnos | dos, tres | contestar con la comparación; con la frase de quién gana. |
| CP-02 | «cual me conviene» | variante (de CP-01) | dos | contestar con la comparación; con la frase de quién gana. |
| CP-03 | «Cuál es más atractivo para invertir?» | franco_turnos | dos | contestar con la comparación; con la frase de quién gana. |
| CP-04 | «cuál es mejor para invertir?» | franco_turnos | dos | contestar con la comparación; con la frase de quién gana. |
| CP-05 | «Y cuál es el mejor?» | franco_turnos | dos | contestar con la comparación; con la frase de quién gana. |
| CP-06 | «cual compro» | variante (de CP-01) | dos | contestar con la comparación; con la frase de quién gana. |
| CP-07 | «con cual me quedo?» | variante (de CP-01) | dos | contestar con la comparación; con la frase de quién gana. |
| CP-08 | «cual me combiene» | variante (de CP-01) | dos | contestar con la comparación; con la frase de quién gana. |
| CP-09 | «oye y cuál de los dos te tinca más?» | variante (de CP-01) | dos | contestar con la comparación; con la frase de quién gana. |
| CP-10 | «¿Y el más barato?» | franco_turnos | dos | contestar con la comparación; nombra al de Metro Irarrázaval (UF 3.201). |
| CP-11 | «cual sale mas barato» | variante (de CP-10) | dos | contestar con la comparación; nombra al de Metro Irarrázaval (UF 3.201). |
| CP-12 | «¿cuál es el más caro?» | variante (de CP-10) | dos | contestar con la comparación; nombra al de Metro Ñuble; que no diga m[aá]s barato es. |
| CP-13 | «¿Cuál rinde más?» | franco_turnos | dos | contestar con la comparación; nombra al de Metro Ñuble. |
| CP-14 | «¿Cuál de estos rinde más?» | franco_turnos | dos | contestar con la comparación; nombra al de Metro Ñuble. |
| CP-15 | «cual rinde menos» | variante (de CP-13) | dos | contestar con la comparación; nombra al de Metro Irarrázaval (UF 3.201); dice cuánto rinde el que rinde menos (5,4 %); que no diga rinde m[aá]s es. |
| CP-16 | «¿Cuál deja más al mes?» | franco_turnos | dos | contestar con la comparación; nombra al de Metro Ñuble. |
| CP-17 | «en cual pongo menos plata al mes» | variante (de CP-16) | dos | contestar con la comparación; nombra al de Metro Ñuble. |
| CP-18 | «cual me deja menos al mes» | variante (de CP-16) | dos | contestar con la comparación; nombra al de Metro Irarrázaval (UF 3.201); que no diga deja m[aá]s al mes es. |
| CP-19 | «¿y ese?» (después de «¿Y el más barato?») | franco_turnos | dos | contestar con la comparación; nombra al de Metro Irarrázaval (UF 3.201). |
| CP-20 | «¿y el otro?» (después de «¿Y el más barato?») | franco_turnos | dos | contestar con la comparación; nombra al de Metro Ñuble. |
| CP-21 | «Por qué el de uf 3691 se arrienda más caro?» | claude-09dic | dos | contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²). |
| CP-22 | «por que el de 3691 se arrienda mas caro» | variante (de CP-21) | dos | contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²). |
| CP-23 | «¿Por qué se arrienda más caro?» | pedido-fabrizio | dos | contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²). |
| CP-24 | «porque se arrienda mas caro el de ñuble» | variante (de CP-23) | dos | contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²). |
| CP-25 | «por qué el de 3.201 se arrienda más barato?» | variante (de CP-23) | dos | contestar con la comparación; que diga /30 m²/; que no diga no se arrienda m[aá]s. |
| CP-26 | «y por qué el de 3.201 rinde menos?» | claude-09dic | dos | contestar con la comparación; dice el precio por metro del de UF 3.201 (UF 107 por m²); dice el precio por metro del otro (UF 64 por m²); que no diga no rinde m[aá]s. |
| CP-27 | «¿Por qué rinde menos?» | pedido-fabrizio | dos | contestar con la comparación; empieza por el que rinde menos; nombra al de Metro Irarrázaval (UF 3.201); dice el precio por metro del de UF 3.201 (UF 107 por m²); dice el precio por metro del otro (UF 64 por m²); que no diga no rinde m[aá]s. |
| CP-28 | «xq rinde menos el de irarrazaval» | variante (de CP-26) | dos | contestar con la comparación; empieza por el que rinde menos; nombra al de Metro Irarrázaval (UF 3.201); dice el precio por metro del de UF 3.201 (UF 107 por m²); dice el precio por metro del otro (UF 64 por m²); que no diga no rinde m[aá]s. |
| CP-29 | «el de uf 3201 por que rinde menos» | variante (de CP-26) | dos | contestar con la comparación; dice el precio por metro del de UF 3.201 (UF 107 por m²); dice el precio por metro del otro (UF 64 por m²); que no diga no rinde m[aá]s. |
| CP-30 | «¿por qué rinde más?» | franco_turnos | dos | contestar con la comparación; nombra al de Metro Ñuble; que no diga no rinde m[aá]s. |
| CP-31 | «¿y el de 3.201 uf?» | franco_turnos | dos | contestar con la comparación; que diga /UF 3\.201/. |
| CP-32 | «y el de 3201» | variante (de CP-31) | dos | contestar con la comparación; que diga /UF 3\.201/. |
| CP-33 | «el de uf 3.200?» | variante (de CP-31) | dos | contestar con la comparación; que diga /UF 3\.201/. |
| CP-34 | «y el de 2.000 uf?» | nuevo | dos | contestar con la comparación; que diga /no hay uno de UF 2\.000/. |
| CP-35 | «por qué el de 3691 es más caro?» | nuevo | dos | contestar con la comparación; dice que es más grande (58 m²). |
| CP-36 | «cuanto se arrienda el de ñuble» | nuevo | dos | contestar con la comparación; que diga /\$806\.200/. |
| CP-37 | «cuánto pongo al mes en el de irarrázaval?» | nuevo | dos | contestar con la comparación; que diga /\$180\.000/. |
| CP-38 | «¿Y el de Irarrázaval qué tal es?» | franco_turnos | dos | contestar con la comparación; que diga /UF 3\.201/. |
| CP-39 | «cuánto cobra un notario por la escritura?» | claude-09dic | dos | pasarla al modelo; que no diga 2 % del precio; sin tema_comision. |
| CP-40 | «¿cuánto cobras?» | nuevo | dos | contestar con tema_comision. |
| CP-41 | «¿Cuál es el mayor riesgo?» | franco_turnos | dos | pasarla al modelo o contestar con la comparación. |
| CP-42 | «¿Por qué dice COMPRAR?» | franco_turnos | dos | contestar con la comparación o pasarla al modelo. |
| CP-43 | «Quiero comparar deptos» | franco_turnos | dos | dejar el mapa eligiendo para comparar. |
| CP-44 | «Compáralo con otro» | franco_turnos | dos | dejar el mapa eligiendo para comparar. |
| CP-45 | «¿Y el más barato?» | nuevo | tres | contestar con la comparación; nombra al de Metro Santa Isabel (UF 2.650). |
| CP-46 | «cual rinde mas de los tres» | nuevo | tres | contestar con la comparación; nombra al de Metro Ñuble. |
| CP-47 | «¿y el de 2.650?» | nuevo | tres | contestar con la comparación; nombra al de Metro Santa Isabel (UF 2.650). |
| CP-48 | «¿Por qué se arrienda más caro?» | pedido-fabrizio | tres | contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²); dice el arriendo por metro del tercero ($12.700 por m²). |
| CP-49 | «¿Por qué rinde menos?» | pedido-fabrizio | tres | contestar con la comparación; empieza por el que rinde menos; nombra al de Metro Irarrázaval (UF 3.201); que diga /UF 107/; que no diga no rinde m[aá]s. |
| CP-50 | «¿y el otro?» (después de «¿Y el más barato?») | nuevo | tres | contestar con la comparación o preguntar de cuál depto habla. |
| CP-51 | «¿Cuál me conviene?» | fabrizio-09dic | str | contestar con la comparación; que diga /El ingreso se estima por zona/. |
| CP-52 | «¿Por qué gana más?» | nuevo | str | contestar con la comparación; que diga /ingreso/; que no diga se estima[^]*se estima. |
| CP-53 | «¿Cuál deja más al mes?» | fabrizio-09dic | pie30 | contestar con la comparación; que diga /\$\d/; que no diga —/No tengo lo que queda. |

