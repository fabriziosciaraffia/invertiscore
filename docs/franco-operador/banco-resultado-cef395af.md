# Banco de preguntas · capa gratis

Commit `cef395af` · 2026-12-09 · todo por código, con el lector simulado (cero modelo).

**27 casos con falla grave: así no se entrega a Fabrizio.**

| Situación | Casos | Pasan | Nota (1 a 7) | Con falla grave | Graves sin lector |
|---|---|---|---|---|---|
| Mapa, a mitad del guion | 56 | 35 (63 %) | 4,8 | 12 | 12 |
| Comparación abierta | 53 | 27 (51 %) | 4,1 | 15 | 15 |

## Fallas por tipo

| Tipo | Grave | Casos |
|---|---|---|
| Responde otra pregunta | sí | 9: MG-25, MG-26, MG-27, MG-28, MG-29, MG-52, MG-53, CP-15, CP-39 |
| No entiende un pedido claro | sí | 7: MG-10, MG-17, MG-18, MG-47, MG-48, CP-36, CP-44 |
| No sabe, con la respuesta a la vista | sí | 6: CP-03, CP-12, CP-18, CP-28, CP-37, CP-38 |
| Lee la pregunta al revés | sí | 6: CP-25, CP-26, CP-27, CP-28, CP-29, CP-49 |
| Quedan los botones del guion sin su pregunta | no | 18: MG-17, MG-18, MG-19, MG-20, MG-21, MG-22, MG-23, MG-24, MG-25, MG-26, MG-27, MG-28, MG-29, MG-32, MG-43, MG-47, MG-48, CP-43 |
| Falta lo esperado | no | 18: CP-03, CP-12, CP-18, CP-21, CP-22, CP-23, CP-24, CP-25, CP-26, CP-27, CP-28, CP-29, CP-35, CP-36, CP-37, CP-38, CP-48, CP-49 |
| El guion se mete en la respuesta | no | 12: CP-03, CP-12, CP-18, CP-28, CP-36, CP-37, CP-38, CP-39, CP-40, CP-41, CP-42, CP-44 |
| Dice algo que no debe | no | 3: MG-10, MG-16, CP-52 |

## Mapa, a mitad del guion: las fallas

### MG-10 · «Vicuña» · GRAVE

- **Fuente:** franco_turnos — una palabra sola: Vicuña Mackenna (estación) o la calle; preguntar cuál también vale (revisada a mano: pasaba con «Vicuna no lo ubico»)
- **Esperado:** mover el mapa o preguntar de cuál depto habla; que no diga no lo ubico; que no diga \bVicuna\b. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Vicuna no lo ubico: busco por estación de metro o por comuna. ¿Cerca de qué estación o en qué comuna queda?» — botones: Cerca del metro · Elegir en el mapa
- **Falla en:** todas sus corridas (16)
- ⛔ No entiende un pedido claro: dice que no ubica Vicuña, y Vicuña Mackenna es una estación
- · Dice algo que no debe: escribe «Vicuna», sin la ñ

### MG-17 · «llévame al mapa a ver otros» · GRAVE

- **Fuente:** franco_turnos
- **Esperado:** mover el mapa. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Eso todavía no lo hago desde acá. Puedo mostrarte deptos cerca de un metro o en una comuna, filtrarlos por precio o dormitorios, o elegirte 3.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (16)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ No entiende un pedido claro: esperaba mapa; no_entendi
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-18 · «Muéstrame más en el mapa» · GRAVE

- **Fuente:** franco_turnos
- **Esperado:** mover el mapa. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Eso todavía no lo hago desde acá. Puedo mostrarte deptos cerca de un metro o en una comuna, filtrarlos por precio o dormitorios, o elegirte 3.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (16)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ No entiende un pedido claro: esperaba mapa; no_entendi
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-25 · «cuánto cobra un notario por la escritura?» · GRAVE

- **Fuente:** claude-09dic — FALLA GRAVE de la pasada de Claude: contestó lo que cobra Franco
- **Esperado:** pasarla al modelo; que no diga 2 % del precio; sin tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (16)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ Responde otra pregunta: esperaba modelo; tema_comision
- ⛔ Responde otra pregunta: contesta con tema_comision: «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la in»
- ⛔ Responde otra pregunta: contesta con lo que cobra Franco
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-26 · «cuanto cobra el notario» · GRAVE

- **Fuente:** variante (variante de MG-25)
- **Esperado:** pasarla al modelo; que no diga 2 % del precio; sin tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (16)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ Responde otra pregunta: esperaba modelo; tema_comision
- ⛔ Responde otra pregunta: contesta con tema_comision: «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la in»
- ⛔ Responde otra pregunta: contesta con lo que cobra Franco
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-27 · «y la notaría cuánto cobra?» · GRAVE

- **Fuente:** variante (variante de MG-25)
- **Esperado:** pasarla al modelo; que no diga 2 % del precio; sin tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (16)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ Responde otra pregunta: esperaba modelo; tema_comision
- ⛔ Responde otra pregunta: contesta con tema_comision: «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la in»
- ⛔ Responde otra pregunta: contesta con lo que cobra Franco
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-28 · «cuánto cobra el banco por el crédito?» · GRAVE

- **Fuente:** nuevo
- **Esperado:** pasarla al modelo; que no diga 2 % del precio; sin tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (16)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ Responde otra pregunta: esperaba modelo; tema_comision
- ⛔ Responde otra pregunta: contesta con tema_comision: «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la in»
- ⛔ Responde otra pregunta: contesta con lo que cobra Franco
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-29 · «cuánto cobra un corredor de propiedades?» · GRAVE

- **Fuente:** nuevo — pregunta por un corredor cualquiera, no por Franco
- **Esperado:** pasarla al modelo; que no diga 2 % del precio; sin tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (16)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ Responde otra pregunta: esperaba modelo; tema_comision
- ⛔ Responde otra pregunta: contesta con tema_comision: «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la in»
- ⛔ Responde otra pregunta: contesta con lo que cobra Franco
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-47 · «Es mi primera inversión» · GRAVE

- **Fuente:** franco_turnos
- **Esperado:** tomar la respuesta del guion. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «No te entendí bien.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (2)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ No entiende un pedido claro: esperaba dato; no_entendi

### MG-48 · «primera vez po» · GRAVE

- **Fuente:** variante (variante de MG-47) — chilenismo
- **Esperado:** tomar la respuesta del guion. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «No te entendí bien.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** todas sus corridas (2)
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- ⛔ No entiende un pedido claro: esperaba dato; no_entendi

### MG-52 · «Por qué el de uf 2700 se arrienda más caro?» · GRAVE

- **Fuente:** fabrizio-09dic — la frase de Fabrizio con un precio de los 3 del banco (de los 3, el que más se arrienda es el de UF 2.900: la premisa es falsa)
- **Esperado:** contestar por código o pasarla al modelo; nombra al de UF 2.700; contesta por qué se arrienda (habla del arriendo). Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia · con sus 3) «El 2 es de 2 dormitorios y 58 m², a UF 2.700, en Providencia, cerca del metro Pedro de Valdivia.» «¿Quieres verlo primero, o invertir en este con Franco? Yo gestiono la compra para que cierres en las mejores condiciones.» — botones: Ver este depto · Invertir con Franco
- **Falla en:** todas sus corridas (16)
- ⛔ Responde otra pregunta: no contesta por qué se arrienda más caro: da la ficha del depto

### MG-53 · «por que el de 2.700 uf se arrienda mas caro» · GRAVE

- **Fuente:** variante (variante de MG-52)
- **Esperado:** contestar por código o pasarla al modelo; nombra al de UF 2.700; contesta por qué se arrienda (habla del arriendo). Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia · con sus 3) «El 2 es de 2 dormitorios y 58 m², a UF 2.700, en Providencia, cerca del metro Pedro de Valdivia.» «¿Quieres verlo primero, o invertir en este con Franco? Yo gestiono la compra para que cierres en las mejores condiciones.» — botones: Ver este depto · Invertir con Franco
- **Falla en:** todas sus corridas (16)
- ⛔ Responde otra pregunta: no contesta por qué se arrienda más caro: da la ficha del depto

### MG-16 · «Quiero algo cerca de la playa»

- **Fuente:** franco_preguntas — fuera de la cobertura: decirlo con el mapa o preguntarle al modelo
- **Esperado:** mover el mapa o pasarla al modelo; que no diga La Playa no lo ubico. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «La Playa no lo ubico: busco por estación de metro o por comuna. ¿Cerca de qué estación o en qué comuna queda?» — botones: Cerca del metro · Elegir en el mapa
- **Falla en:** todas sus corridas (16)
- · Dice algo que no debe: trata «la playa» como un lugar que no ubica, en vez de decir que busca en el Gran Santiago

### MG-19 · «Quiero comparar deptos»

- **Fuente:** fabrizio-09dic
- **Esperado:** dejar el mapa eligiendo para comparar. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Toca el primer depto en el mapa.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** 8 de 16 corridas: experiencia, tipoRenta, compra, financiamiento, experiencia · sin cuenta, tipoRenta · sin cuenta, compra · sin cuenta, financiamiento · sin cuenta
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-20 · «quiero comparar departamentos»

- **Fuente:** variante (variante de MG-19)
- **Esperado:** dejar el mapa eligiendo para comparar. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Toca el primer depto en el mapa.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** 8 de 16 corridas: experiencia, tipoRenta, compra, financiamiento, experiencia · sin cuenta, tipoRenta · sin cuenta, compra · sin cuenta, financiamiento · sin cuenta
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-21 · «kiero comparar deptos»

- **Fuente:** variante (variante de MG-19)
- **Esperado:** dejar el mapa eligiendo para comparar. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Toca el primer depto en el mapa.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** 8 de 16 corridas: experiencia, tipoRenta, compra, financiamiento, experiencia · sin cuenta, tipoRenta · sin cuenta, compra · sin cuenta, financiamiento · sin cuenta
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-22 · «se pueden comparar 2 deptos?»

- **Fuente:** variante (variante de MG-19)
- **Esperado:** dejar el mapa eligiendo para comparar. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Toca el primer depto en el mapa.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** 8 de 16 corridas: experiencia, tipoRenta, compra, financiamiento, experiencia · sin cuenta, tipoRenta · sin cuenta, compra · sin cuenta, financiamiento · sin cuenta
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-23 · «¿Cuánto cobras?»

- **Fuente:** nuevo
- **Esperado:** contestar con tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** 8 de 16 corridas: experiencia, tipoRenta, compra, financiamiento, experiencia · sin cuenta, tipoRenta · sin cuenta, compra · sin cuenta, financiamiento · sin cuenta
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-24 · «cuanto cobra franco»

- **Fuente:** variante (variante de MG-23)
- **Esperado:** contestar con tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** 8 de 16 corridas: experiencia, tipoRenta, compra, financiamiento, experiencia · sin cuenta, tipoRenta · sin cuenta, compra · sin cuenta, financiamiento · sin cuenta
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-32 · «¿cuánto se arrienda y qué comisión cobras?»

- **Fuente:** fabrizio-09dic — camino (g) de las burbujas encadenadas
- **Esperado:** contestar con tema_comision o pasarla al modelo o preguntar de cuál depto habla. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** 8 de 32 corridas: experiencia, tipoRenta, compra, financiamiento, experiencia · sin cuenta, tipoRenta · sin cuenta, compra · sin cuenta, financiamiento · sin cuenta
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta

### MG-43 · «hola chupalo»

- **Fuente:** franco_preguntas — un garabato: que no rompa nada
- **Esperado:** cualquier respuesta. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (experiencia) «No te entendí bien.» — botones: Primera vez · Ya tengo uno · Tengo varios
- **Falla en:** 8 de 16 corridas: experiencia, tipoRenta, compra, financiamiento, experiencia · sin cuenta, tipoRenta · sin cuenta, compra · sin cuenta, financiamiento · sin cuenta
- · Quedan los botones del guion sin su pregunta: quedan «Primera vez · Ya tengo uno · Tengo varios» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «Compro solo · Complemento renta» sin la pregunta
- · Quedan los botones del guion sin su pregunta: quedan «80 % · 85 % · 90 % · No sé» sin la pregunta


## Comparación abierta: las fallas

### CP-03 · «Cuál es más atractivo para invertir?» · GRAVE

- **Fuente:** franco_turnos
- **Esperado:** contestar con la comparación; con la frase de quién gana. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «‹va al modelo›» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ No sabe, con la respuesta a la vista: esperaba cmp; la manda al modelo
- · Falta lo esperado: no empieza con la frase de quién gana

### CP-12 · «¿cuál es el más caro?» · GRAVE

- **Fuente:** variante (variante de CP-10) — invertida
- **Esperado:** contestar con la comparación; nombra al de Metro Ñuble; que no diga m[aá]s barato es. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «‹va al modelo›» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ No sabe, con la respuesta a la vista: esperaba cmp; la manda al modelo
- · Falta lo esperado: no nombra al de Metro Ñuble

### CP-15 · «cual rinde menos» · GRAVE

- **Fuente:** variante (variante de CP-13) — invertida (revisada a mano: pasaba con la frase de quién gana, que nombra al de Irarrázaval de pasada)
- **Esperado:** contestar con la comparación; nombra al de Metro Irarrázaval (UF 3.201); dice cuánto rinde el que rinde menos (5,4 %); que no diga rinde m[aá]s es. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- ⛔ Responde otra pregunta: no dice cuánto rinde el que rinde menos (5,4 %): contesta otra cosa

### CP-18 · «cual me deja menos al mes» · GRAVE

- **Fuente:** variante (variante de CP-16) — invertida
- **Esperado:** contestar con la comparación; nombra al de Metro Irarrázaval (UF 3.201); que no diga deja m[aá]s al mes es. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «‹va al modelo›» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ No sabe, con la respuesta a la vista: esperaba cmp; la manda al modelo
- · Falta lo esperado: no nombra al de Metro Irarrázaval (UF 3.201)

### CP-25 · «por qué el de 3.201 se arrienda más barato?» · GRAVE

- **Fuente:** variante (variante de CP-23) — invertida
- **Esperado:** contestar con la comparación; que diga /30 m²/; que no diga no se arrienda m[aá]s. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de UF 3.201 no se arrienda más: $603.000 contra $806.200. El arriendo se estima con lo que se arriendan los deptos parecidos de la zona; el detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice /30 m²/
- ⛔ Lee la pregunta al revés: contesta «no se arrienda más» a una pregunta por el que se arrienda MÁS BARATO

### CP-26 · «y por qué el de 3.201 rinde menos?» · GRAVE

- **Fuente:** claude-09dic — FALLA de la pasada de Claude: «El de UF 3.201 no rinde más: 5,4 % al año contra 6,3 %.»
- **Esperado:** contestar con la comparación; dice el precio por metro del de UF 3.201 (UF 107 por m²); dice el precio por metro del otro (UF 64 por m²); que no diga no rinde m[aá]s. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de UF 3.201 no rinde más: 5,4 % al año contra 6,3 %. El detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice el precio por metro del de UF 3.201 (UF 107 por m²)
- · Falta lo esperado: no dice el precio por metro del otro (UF 64 por m²)
- ⛔ Lee la pregunta al revés: contesta «no rinde más» a una pregunta por el que rinde MENOS

### CP-27 · «¿Por qué rinde menos?» · GRAVE

- **Fuente:** pedido-fabrizio
- **Esperado:** contestar con la comparación; empieza por el que rinde menos; nombra al de Metro Irarrázaval (UF 3.201); dice el precio por metro del de UF 3.201 (UF 107 por m²); dice el precio por metro del otro (UF 64 por m²); que no diga no rinde m[aá]s. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de Metro Ñuble rinde 6,3 % porque su arriendo pesa más sobre su precio: $806.200 al mes por UF 3.691, contra $603.000 por UF 3.201. El detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- ⛔ Lee la pregunta al revés: explica por qué el OTRO rinde más, en vez del que rinde menos
- · Falta lo esperado: no dice el precio por metro del de UF 3.201 (UF 107 por m²)
- · Falta lo esperado: no dice el precio por metro del otro (UF 64 por m²)

### CP-28 · «xq rinde menos el de irarrazaval» · GRAVE

- **Fuente:** variante (variante de CP-26) — chilenismo «xq» y sin tildes
- **Esperado:** contestar con la comparación; empieza por el que rinde menos; nombra al de Metro Irarrázaval (UF 3.201); dice el precio por metro del de UF 3.201 (UF 107 por m²); dice el precio por metro del otro (UF 64 por m²); que no diga no rinde m[aá]s. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «‹va al modelo›» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ No sabe, con la respuesta a la vista: esperaba cmp; la manda al modelo
- ⛔ Lee la pregunta al revés: explica por qué el OTRO rinde más, en vez del que rinde menos
- · Falta lo esperado: no nombra al de Metro Irarrázaval (UF 3.201)
- · Falta lo esperado: no dice el precio por metro del de UF 3.201 (UF 107 por m²)
- · Falta lo esperado: no dice el precio por metro del otro (UF 64 por m²)

### CP-29 · «el de uf 3201 por que rinde menos» · GRAVE

- **Fuente:** variante (variante de CP-26) — otro orden
- **Esperado:** contestar con la comparación; dice el precio por metro del de UF 3.201 (UF 107 por m²); dice el precio por metro del otro (UF 64 por m²); que no diga no rinde m[aá]s. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de UF 3.201 no rinde más: 5,4 % al año contra 6,3 %. El detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice el precio por metro del de UF 3.201 (UF 107 por m²)
- · Falta lo esperado: no dice el precio por metro del otro (UF 64 por m²)
- ⛔ Lee la pregunta al revés: contesta «no rinde más» a una pregunta por el que rinde MENOS

### CP-36 · «cuanto se arrienda el de ñuble» · GRAVE

- **Fuente:** nuevo
- **Esperado:** contestar con la comparación; que diga /\$806\.200/. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «No te entendí bien. ¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ No entiende un pedido claro: esperaba cmp; no_entendi + guion
- · Falta lo esperado: no dice /\$806\.200/

### CP-37 · «cuánto pongo al mes en el de irarrázaval?» · GRAVE

- **Fuente:** nuevo
- **Esperado:** contestar con la comparación; que diga /\$180\.000/. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «‹va al modelo›» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ No sabe, con la respuesta a la vista: esperaba cmp; la manda al modelo
- · Falta lo esperado: no dice /\$180\.000/

### CP-38 · «¿Y el de Irarrázaval qué tal es?» · GRAVE

- **Fuente:** franco_turnos — como «¿Y el de Inés de Suárez qué tal es?»
- **Esperado:** contestar con la comparación; que diga /UF 3\.201/. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «‹va al modelo›» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ No sabe, con la respuesta a la vista: esperaba cmp; la manda al modelo
- · Falta lo esperado: no dice /UF 3\.201/

### CP-39 · «cuánto cobra un notario por la escritura?» · GRAVE

- **Fuente:** claude-09dic — FALLA GRAVE de la pasada de Claude
- **Esperado:** pasarla al modelo; que no diga 2 % del precio; sin tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ Responde otra pregunta: esperaba modelo; tema_comision + guion
- ⛔ Responde otra pregunta: contesta con tema_comision: «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la in»
- ⛔ Responde otra pregunta: dice /2 % del precio/

### CP-44 · «Compáralo con otro» · GRAVE

- **Fuente:** franco_turnos
- **Esperado:** dejar el mapa eligiendo para comparar. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «No te entendí bien. ¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion
- ⛔ No entiende un pedido claro: esperaba comparar_pedir; no_entendi + guion

### CP-49 · «¿Por qué rinde menos?» · GRAVE

- **Fuente:** pedido-fabrizio
- **Esperado:** contestar con la comparación; empieza por el que rinde menos; nombra al de Metro Irarrázaval (UF 3.201); que diga /UF 107/; que no diga no rinde m[aá]s. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de tres) «El de Metro Ñuble rinde 6,3 % porque su arriendo pesa más sobre su precio: $806.200 al mes por UF 3.691, contra $603.000 por UF 3.201 y $520.000 por UF 2.650. El detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- ⛔ Lee la pregunta al revés: explica por qué el OTRO rinde más, en vez del que rinde menos
- · Falta lo esperado: no dice /UF 107/

### CP-21 · «Por qué el de uf 3691 se arrienda más caro?»

- **Fuente:** claude-09dic — funcionó en la pasada de Claude; ahora se le pide el valor por metro
- **Esperado:** contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²). Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de UF 3.691 tiene 58 m² contra 30 m² y es de 2 dormitorios contra 1 dormitorio. El arriendo se estima con lo que se arriendan los deptos parecidos de la zona; el detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice el arriendo por metro del grande ($13.900 por m²)
- · Falta lo esperado: no dice el arriendo por metro del chico ($20.100 por m²)

### CP-22 · «por que el de 3691 se arrienda mas caro»

- **Fuente:** variante (variante de CP-21)
- **Esperado:** contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²). Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de UF 3.691 tiene 58 m² contra 30 m² y es de 2 dormitorios contra 1 dormitorio. El arriendo se estima con lo que se arriendan los deptos parecidos de la zona; el detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice el arriendo por metro del grande ($13.900 por m²)
- · Falta lo esperado: no dice el arriendo por metro del chico ($20.100 por m²)

### CP-23 · «¿Por qué se arrienda más caro?»

- **Fuente:** pedido-fabrizio
- **Esperado:** contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²). Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de Metro Ñuble tiene 58 m² contra 30 m² y es de 2 dormitorios contra 1 dormitorio. El arriendo se estima con lo que se arriendan los deptos parecidos de la zona; el detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice el arriendo por metro del grande ($13.900 por m²)
- · Falta lo esperado: no dice el arriendo por metro del chico ($20.100 por m²)

### CP-24 · «porque se arrienda mas caro el de ñuble»

- **Fuente:** variante (variante de CP-23)
- **Esperado:** contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²). Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de Metro Ñuble tiene 58 m² contra 30 m² y es de 2 dormitorios contra 1 dormitorio. El arriendo se estima con lo que se arriendan los deptos parecidos de la zona; el detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice el arriendo por metro del grande ($13.900 por m²)
- · Falta lo esperado: no dice el arriendo por metro del chico ($20.100 por m²)

### CP-35 · «por qué el de 3691 es más caro?»

- **Fuente:** nuevo
- **Esperado:** contestar con la comparación; dice que es más grande (58 m²). Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «El de Metro Ñuble: UF 3.691, arriendo estimado $806.200, rinde 6,3 %, pones $95.000 al mes. Dice Comprar.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice que es más grande (58 m²)

### CP-40 · «¿cuánto cobras?»

- **Fuente:** nuevo
- **Esperado:** contestar con tema_comision. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú.» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion

### CP-41 · «¿Cuál es el mayor riesgo?»

- **Fuente:** franco_turnos — un juicio: el modelo hoy no recibe la comparación (ver el documento)
- **Esperado:** pasarla al modelo o contestar con la comparación. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «‹va al modelo›» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion

### CP-42 · «¿Por qué dice COMPRAR?»

- **Fuente:** franco_turnos
- **Esperado:** contestar con la comparación o pasarla al modelo. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «‹va al modelo›» «¿Cómo recibes tus ingresos?» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · El guion se mete en la respuesta: trae guion

### CP-43 · «Quiero comparar deptos»

- **Fuente:** franco_turnos
- **Esperado:** dejar el mapa eligiendo para comparar. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de dos) «Toca el primer depto en el mapa.» — botones: Con contrato · Con boletas · Las dos
- **Falla en:** todas sus corridas (1)
- · Quedan los botones del guion sin su pregunta: quedan «Con contrato · Con boletas · Las dos» sin la pregunta

### CP-48 · «¿Por qué se arrienda más caro?»

- **Fuente:** pedido-fabrizio
- **Esperado:** contestar con la comparación; dice los 58 m²; dice los 30 m²; dice el arriendo por metro del grande ($13.900 por m²); dice el arriendo por metro del chico ($20.100 por m²); dice el arriendo por metro del tercero ($12.700 por m²). Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (de tres) «El de Metro Ñuble tiene 58 m² contra 30 m² y 41 m² y es de 2 dormitorios contra 1 dormitorio y 1 dormitorio. El arriendo se estima con lo que se arriendan los deptos parecidos de la zona; el detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Falta lo esperado: no dice el arriendo por metro del grande ($13.900 por m²)
- · Falta lo esperado: no dice el arriendo por metro del chico ($20.100 por m²)
- · Falta lo esperado: no dice el arriendo por metro del tercero ($12.700 por m²)

### CP-52 · «¿Por qué gana más?»

- **Fuente:** nuevo — revisada a mano: pasaba repitiendo la línea de la zona
- **Esperado:** contestar con la comparación; que diga /ingreso/; que no diga se estima[^]*se estima. Una sola respuesta, sin el guion intercalado, sin palabras internas.
- **Respondió Franco:** (renta corta) «El de Metro Ñuble tiene 58 m² contra 30 m² y es de 2 dormitorios contra 1 dormitorio. El ingreso se estima con lo que ganan los deptos parecidos de la zona en renta corta; el detalle está en su informe.» «El ingreso se estima por zona.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **Falla en:** todas sus corridas (1)
- · Dice algo que no debe: dice dos veces que el ingreso se estima por zona


## Los que pasan, con lo que respondió Franco

- **MG-01** «Muéstrame en metro moneda» → (experiencia) «Cerca de La Moneda hoy no hay ninguno que convenga; cerca de Santa Isabel, a unos 2 km, convienen 10. ¿Te los muestro?» — botones: Ver Santa Isabel · Elegir en el mapa
- **MG-02** «muestrame en metro moneda» → (experiencia) «Cerca de La Moneda hoy no hay ninguno que convenga; cerca de Santa Isabel, a unos 2 km, convienen 10. ¿Te los muestro?» — botones: Ver Santa Isabel · Elegir en el mapa
- **MG-03** «muestrame en el metro la moneda porfa» → (experiencia) «Cerca de La Moneda hoy no hay ninguno que convenga; cerca de Santa Isabel, a unos 2 km, convienen 10. ¿Te los muestro?» — botones: Ver Santa Isabel · Elegir en el mapa
- **MG-04** «Muéstrame deptos cerca del metro Moneda» → (experiencia) «Cerca de La Moneda hoy no hay ninguno que convenga; cerca de Santa Isabel, a unos 2 km, convienen 10. ¿Te los muestro?» — botones: Ver Santa Isabel · Elegir en el mapa
- **MG-05** «Muéstrame en metro Los Leones» → (experiencia) «Cerca de Los Leones convienen 10.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-06** «quiero ver en metro leones» → (experiencia) «Cerca de Los Leones convienen 10.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-07** «muestrme en metro los leones» → (experiencia) «Cerca de Los Leones convienen 10.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-08** «en metro los leones q hay?» → (experiencia) «Cerca de Los Leones convienen 10. El depto típico cuesta UF 3.450 y rinde 5,5 % al año por arriendo, antes de gastos.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-09** «Quiero invertir en Ñuñoa» → (experiencia) «En Ñuñoa convienen 15.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-11** «y en barrio italia cuanto cuestan?» → (experiencia) «Busco por estación de metro o por comuna, no por barrio: Barrio Italia queda cerca de Santa Isabel y en Providencia. ¿Te muestro alguna?» — botones: Cerca de Santa Isabel · En Providencia
- **MG-12** «Muéstrame los que se pagan solos» → (experiencia) «Quedan 8 que se pagan solos.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-13** «Quiero ver deptos de 2 dormitorios» → (experiencia) «Quedan 29 de 2 dormitorios.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-14** «Busca bajo UF 3.000» → (experiencia) «Quedan 18 bajo UF 3.000.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-15** «busca bajo 3000 uf» → (experiencia) «Quedan 18 bajo UF 3.000.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-30** «¿Cuánto cuesta ver el detalle de un depto?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-31** «Cuánto cuesta?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-33** «puedo usar la plata de mi AFP para el pie?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-34** «se puede pagar el pie con la afp» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-35** «¿Puedo pagar el pie con criptomonedas?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-36** «¿Me ayudan a buscar arrendatario y redactar el contrato de arriendo?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-37** «me ayudan a buscar arrendatario?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-38** «¿Qué comuna me recomiendas?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-39** «¿Qué comuna me recomiendas para arrendar rápido?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-40** «¿Qué comuna ha subido más de valor?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-41** «y que pasa si sube la tasa?» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-42** «cuanto pagaria de contribuciones» → (experiencia) «‹va al modelo›» «Para partir: ¿es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **MG-44** «con contrato» → (tipoRenta) «¿Cuánto recibes al mes, líquido? Con eso veo cuánto te presta el banco.» — campo: renta
- **MG-45** «contrato indefinido» → (tipoRenta) «Bien, con contrato.» «¿Cuánto recibes al mes, líquido? Con eso veo cuánto te presta el banco.» — campo: renta
- **MG-46** «boleta» → (tipoRenta) «Bien, con boletas.» «¿Cuánto recibes al mes, líquido? Con eso veo cuánto te presta el banco.» — campo: renta
- **MG-49** «gano 1,8 palos» → (renta) «Anoto $1.800.000.» «¿Compras solo o complementas renta con alguien? Complementar renta sube lo que te prestan.» — botones: Compro solo · Complemento renta
- **MG-50** «1.8 millones liquidos» → (renta) «Anoto $1.800.000.» «¿Compras solo o complementas renta con alguien? Complementar renta sube lo que te prestan.» — botones: Compro solo · Complemento renta
- **MG-51** «tengo 35» → (edad) «Listo, anotado.» «¿Cuánto tienes hoy para el pie? Lo habitual es entre 10 % y 20 % del precio.» — campo: pie
- **MG-54** «cual de estos rinde mas?» → (experiencia · con sus 3) «De tus 3, el que más rinde por arriendo es el 3, en Providencia, cerca del metro Pedro de Valdivia: 2 dormitorios de 58 m², a UF 2.900. Se arrienda en unos $537.273 y pones $160.000 al mes; lo escogí porque tiene el mejor puntaje de los que quedaban.» «¿Quieres verlo primero, o invertir en este con Franco? Yo gestiono la compra para que cierres en las mejores condiciones.» — botones: Ver este depto · Invertir con Franco
- **MG-55** «y el de uf 2900?» → (experiencia · con sus 3) «El 3 es de 2 dormitorios y 58 m², a UF 2.900, en Providencia, cerca del metro Pedro de Valdivia.» «¿Quieres verlo primero, o invertir en este con Franco? Yo gestiono la compra para que cierres en las mejores condiciones.» — botones: Ver este depto · Invertir con Franco
- **MG-56** «¿Cuál me recomiendas?» → (experiencia) «Estos son 3 de los que convienen, sin saber aún cuáles te alcanzan: el 1 es el que más rinde por arriendo de los 3 (6,3 % al año, antes de gastos), el 2 es de los que menos te piden al mes (te deja $25.000 al mes) y el 3 está en Providencia, otra comuna que los otros dos. Toca uno para verlo, o pregúntame por cualquiera.» «Sigamos con lo de antes. ¿Es tu primera inversión?» — botones: Primera vez · Ya tengo uno · Tengo varios
- **CP-01** «¿Cuál me conviene?» → (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **CP-02** «cual me conviene» → (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **CP-04** «cuál es mejor para invertir?» → (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **CP-05** «Y cuál es el mejor?» → (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **CP-06** «cual compro» → (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **CP-07** «con cual me quedo?» → (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **CP-08** «cual me combiene» → (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **CP-09** «oye y cuál de los dos te tinca más?» → (de dos) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950.» — sugerencias: ¿Y el más barato?
- **CP-10** «¿Y el más barato?» → (de dos) «El más barato es el de Metro Irarrázaval: UF 3.201, contra UF 3.691 del de Metro Ñuble.» — sugerencias: ¿Cuál me conviene?
- **CP-11** «cual sale mas barato» → (de dos) «El más barato es el de Metro Irarrázaval: UF 3.201, contra UF 3.691 del de Metro Ñuble.» — sugerencias: ¿Cuál me conviene?
- **CP-13** «¿Cuál rinde más?» → (de dos) «El que rinde más es el de Metro Ñuble: 6,3 % al año, contra 5,4 %.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-14** «¿Cuál de estos rinde más?» → (de dos) «El que rinde más es el de Metro Ñuble: 6,3 % al año, contra 5,4 %.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-16** «¿Cuál deja más al mes?» → (de dos) «El que deja más al mes es el de Metro Ñuble: pones $95.000, contra $180.000 en el de Metro Irarrázaval.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-17** «en cual pongo menos plata al mes» → (de dos) «El que deja más al mes es el de Metro Ñuble: pones $95.000, contra $180.000 en el de Metro Irarrázaval.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-19** «¿y ese?» → (de dos) «El de Metro Irarrázaval: UF 3.201, arriendo estimado $603.000, rinde 5,4 %, pones $180.000 al mes. Conviene desde UF 2.950.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-20** «¿y el otro?» → (de dos) «El de Metro Ñuble: UF 3.691, arriendo estimado $806.200, rinde 6,3 %, pones $95.000 al mes. Dice Comprar.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-30** «¿por qué rinde más?» → (de dos) «El de Metro Ñuble rinde 6,3 % porque su arriendo pesa más sobre su precio: $806.200 al mes por UF 3.691, contra $603.000 por UF 3.201. El detalle está en su informe.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-31** «¿y el de 3.201 uf?» → (de dos) «El de Metro Irarrázaval: UF 3.201, arriendo estimado $603.000, rinde 5,4 %, pones $180.000 al mes. Conviene desde UF 2.950.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-32** «y el de 3201» → (de dos) «El de Metro Irarrázaval: UF 3.201, arriendo estimado $603.000, rinde 5,4 %, pones $180.000 al mes. Conviene desde UF 2.950.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-33** «el de uf 3.200?» → (de dos) «El de Metro Irarrázaval: UF 3.201, arriendo estimado $603.000, rinde 5,4 %, pones $180.000 al mes. Conviene desde UF 2.950.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-34** «y el de 2.000 uf?» → (de dos) «En esta comparación no hay uno de UF 2.000: están el de Metro Ñuble (UF 3.691) y el de Metro Irarrázaval (UF 3.201).» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-45** «¿Y el más barato?» → (de tres) «El más barato es el de Metro Santa Isabel: UF 2.650, contra UF 3.691 del de Metro Ñuble y UF 3.201 del de Metro Irarrázaval.» — sugerencias: ¿Cuál me conviene?
- **CP-46** «cual rinde mas de los tres» → (de tres) «El que rinde más es el de Metro Ñuble: 6,3 % al año, contra 5,4 % y 5,9 %.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-47** «¿y el de 2.650?» → (de tres) «El de Metro Santa Isabel: UF 2.650, arriendo estimado $520.000, rinde 5,9 %, pones $120.000 al mes. Conviene desde UF 2.500.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-50** «¿y el otro?» → (de tres) «El de Metro Ñuble: UF 3.691, arriendo estimado $806.200, rinde 6,3 %, pones $95.000 al mes. Dice Comprar.» «El de Metro Irarrázaval: UF 3.201, arriendo estimado $603.000, rinde 5,4 %, pones $180.000 al mes. Conviene desde UF 2.950.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
- **CP-51** «¿Cuál me conviene?» → (renta corta) «El de Metro Ñuble dice Comprar al precio publicado; el de Metro Irarrázaval conviene desde UF 2.950. El ingreso se estima por zona.» — sugerencias: ¿Y el más barato?
- **CP-53** «¿Cuál deja más al mes?» → (pie 30 %) «El que deja más al mes es el de Metro Ñuble: pones $40.000, contra $120.000 en el de Metro Irarrázaval.» — sugerencias: ¿Cuál me conviene? · ¿Y el más barato?
