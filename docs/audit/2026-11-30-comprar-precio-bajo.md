# Comprar con precio por m² bajo la mitad de su comuna y tipología (30-nov-2026)

Cola para la ronda siguiente: **no se tocaron** (decisión de Fabrizio, 01-dic-2026). Son los Comprar visibles (pie 20 %, 30 años) que quedan con la rama `claude/arriendo-banda-estricta` y cuyo precio por m² está bajo la mitad de la mediana de los evaluados activos de su comuna, número de dormitorios y condición (mínimo 5 para tener mediana). Pueden ser precios mal publicados, derechos, remates u otros casos que conviene mirar aparte. Incluye el 7a96f6c9 (Santiago 4D de 143 m², que sigue Comprar aun con el arriendo corregido).

Hoy (sin la rama) son 66; con la rama, 58. Se regenera con:

```
node --env-file=.env.local --import tsx scripts/audit/arriendo-banda-mapa.ts salida.json
```

(la lista sale en `res.siempre.baratos`). Ordenada de menor a mayor proporción contra la mediana.

| # | Aviso | Comuna | Dorm. | m² | Precio | UF/m² | Mediana UF/m² | Proporción | Condición |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0cc10e31-c1ae-4b34-bd69-3fd284c5c216 | Providencia | 1 | 50 | UF 1.641 | 32,8 | 107,2 | 31 % | usado |
| 2 | 165fd038-7ba0-4fba-b232-cb494665358d | Las Condes | 2 | 180 | UF 6.999 | 38,9 | 106,9 | 36 % | usado |
| 3 | b0b4ab0c-14de-4853-ae8c-7a75d86f28b1 | Las Condes | 2 | 59 | UF 2.326 | 39,4 | 106,9 | 37 % | usado |
| 4 | adbe6042-268e-41ab-8226-31af611eeeeb | La Florida | 2 | 36 | UF 845 | 23,5 | 63,6 | 37 % | usado |
| 5 | 4272677d-8fc5-4368-9f2b-d266766721e2 | La Florida | 2 | 56 | UF 1.376 | 24,6 | 63,6 | 39 % | usado |
| 6 | 481907a4-1a1c-4785-bd1d-9e8471859e9b | Maipú | 2 | 57 | UF 1.141 | 20 | 51,2 | 39 % | usado |
| 7 | cba307cf-b1db-4b89-a501-a3978eb2b6e3 | Santiago | 2 | 55 | UF 1.200 | 21,8 | 54,9 | 40 % | usado |
| 8 | 0c7db008-b890-4a58-9b28-83c0d58ebc9b | La Florida | 2 | 51 | UF 1.327 | 26 | 63,6 | 41 % | usado |
| 9 | b5d63232-9b46-4c9d-93a1-1b865fa1ff4a | Santiago | 0 | 154 | UF 3.891 | 25,3 | 61,4 | 41 % | usado |
| 10 | dff2b66c-39e1-43c1-ada7-fb66aa43dfbb | La Florida | 2 | 63 | UF 1.665 | 26,4 | 63,6 | 42 % | usado |
| 11 | e1b54039-1489-4198-8b24-828d1287b00d | Ñuñoa | 2 | 79 | UF 2.776 | 35,1 | 83,6 | 42 % | usado |
| 12 | d2ffd5ad-c791-410f-aa67-06d610131bf6 | Peñalolén | 2 | 70 | UF 1.931 | 27,6 | 65,5 | 42 % | usado |
| 13 | 053fd02b-8383-441c-9888-ec6122438e80 | San Miguel | 3 | 69 | UF 1.545 | 22,4 | 52,3 | 43 % | usado |
| 14 | e287914a-c34f-43af-8fcd-26a2b61b1086 | Las Condes | 2 | 250 | UF 11.502 | 46 | 106,9 | 43 % | usado |
| 15 | 56059389-46fa-42ba-99e6-5515435fa286 | Ñuñoa | 3 | 91 | UF 3.041 | 33,4 | 76,9 | 43 % | usado |
| 16 | 551414b4-83be-4851-9255-e0a006eb9c0f | Santiago | 1 | 60 | UF 1.641 | 27,4 | 61,5 | 45 % | usado |
| 17 | 7a96f6c9-7adc-4a1b-9f2d-045006f0bbc9 | Santiago | 4 | 143 | UF 2.896 | 20,3 | 45,4 | 45 % | usado |
| 18 | eafd7122-3806-422b-8d31-64d8e67bde2a | Peñalolén | 3 | 48 | UF 1.400 | 29,2 | 65,2 | 45 % | usado |
| 19 | 8de80632-ecf6-4ceb-a6d5-993bdeb32cc8 | Maipú | 2 | 66 | UF 1.521 | 23 | 51,2 | 45 % | usado |
| 20 | 319ffebf-030d-459e-9f16-745e5eb52cf3 | La Florida | 3 | 84 | UF 1.945 | 23,2 | 51,4 | 45 % | usado |
| 21 | a0c33f33-b2e9-4149-b04b-b2d7b2cbdf81 | Maipú | 2 | 52 | UF 1.207 | 23,2 | 51,2 | 45 % | usado |
| 22 | 6f00ac55-ced7-419a-a88a-ea5cc1fc2b5a | Ñuñoa | 2 | 62 | UF 2.350 | 37,9 | 83,6 | 45 % | usado |
| 23 | b3ab27fa-f788-47ed-981c-553c5f5ee409 | San Bernardo | 2 | 38 | UF 917 | 24,1 | 52,6 | 46 % | usado |
| 24 | ec0defff-276d-4b50-9439-b84fef416a3d | Maipú | 2 | 48 | UF 1.134 | 23,6 | 51,2 | 46 % | usado |
| 25 | e069a94e-0df9-4033-aa10-d6c28aca40b1 | Santiago | 1 | 56 | UF 1.590 | 28,4 | 61,5 | 46 % | usado |
| 26 | 7aeb7fde-a742-4a52-83da-15e1c4c95e05 | Vitacura | 3 | 349 | UF 16.503 | 47,3 | 102,4 | 46 % | usado |
| 27 | c1dfbdc9-01db-4d65-b3de-bdcac9bd9aa0 | Santiago | 2 | 59 | UF 1.500 | 25,4 | 54,9 | 46 % | usado |
| 28 | 7be9462c-175f-42f9-843d-13ad2c656ce3 | Providencia | 2 | 100 | UF 4.465 | 44,7 | 96,6 | 46 % | usado |
| 29 | d691fa56-449f-4a67-84bb-ba4d4fba44fc | Providencia | 2 | 171 | UF 7.651 | 44,7 | 96,6 | 46 % | usado |
| 30 | 2ca4c8f5-705d-4f13-a020-7d50410fe4b3 | Ñuñoa | 3 | 87 | UF 3.113 | 35,8 | 76,9 | 47 % | usado |
| 31 | 34c9af33-4688-4f33-9aa0-3a128e4e171d | Providencia | 3 | 106 | UF 4.320 | 40,8 | 87,2 | 47 % | usado |
| 32 | 9050e168-7615-413a-be7b-43aadbdfb4f0 | Vitacura | 1 | 258 | UF 16.203 | 62,7 | 133 | 47 % | usado |
| 33 | 07e99bf1-04ca-4b04-8f98-df40a9899103 | Santiago | 1 | 64 | UF 1.858 | 29 | 61,5 | 47 % | usado |
| 34 | c91a3271-4a76-410a-b21a-559682f25a2f | Vitacura | 1 | 258 | UF 16.203 | 62,8 | 133 | 47 % | usado |
| 35 | dfee76a0-3f3d-4917-8008-614f7170c610 | Santiago | 2 | 93 | UF 2.414 | 26 | 54,9 | 47 % | usado |
| 36 | 62400e16-80da-4365-bb1f-b2ef4383ded4 | Recoleta | 2 | 65 | UF 1.690 | 26 | 54,8 | 47 % | usado |
| 37 | ae80ffc0-75d4-4185-aaed-9fe659313820 | Santiago | 1 | 60 | UF 1.759 | 29,3 | 61,5 | 48 % | usado |
| 38 | 389462e0-8d4f-4242-8ebd-287d50e8d4ee | San Joaquín | 3 | 76 | UF 1.656 | 21,8 | 45,7 | 48 % | usado |
| 39 | a5fe6d9e-41fb-469f-b012-ad826c4a2324 | La Cisterna | 2 | 46 | UF 1.207 | 26,2 | 54,9 | 48 % | usado |
| 40 | fc556bf8-742f-4800-815a-c4748ccd8c53 | Santiago | 1 | 54 | UF 1.600 | 29,6 | 61,5 | 48 % | usado |
| 41 | ee3d0f72-41c5-43a0-bc60-aeabe494e13d | Macul | 2 | 40 | UF 1.207 | 30,2 | 62,7 | 48 % | usado |
| 42 | fe1845e2-cd66-42c6-a761-352c919e231f | Puente Alto | 3 | 107 | UF 2.200 | 20,6 | 42,7 | 48 % | usado |
| 43 | 02a30eec-cc43-40b3-916d-e8d141771510 | Maipú | 3 | 70 | UF 1.448 | 20,7 | 42,9 | 48 % | usado |
| 44 | 0201bc85-6556-4db3-8686-4f2ec3e9ddb3 | Providencia | 3 | 200 | UF 8.447 | 42,2 | 87,2 | 48 % | usado |
| 45 | 78524f44-bb3d-46d5-9404-c91bc6581822 | Providencia | 4 | 150 | UF 5.501 | 36,7 | 75,8 | 48 % | usado |
| 46 | ec670ce1-f9c6-439a-a71f-03e9f38c3222 | Providencia | 1 | 75 | UF 3.901 | 52 | 107,2 | 49 % | usado |
| 47 | 7b007d18-ee0b-4fa2-819c-833977e4dfcc | Santiago | 2 | 63 | UF 1.689 | 26,8 | 54,9 | 49 % | usado |
| 48 | 53753306-b471-4dc2-8044-3a94993bf646 | Las Condes | 2 | 60 | UF 3.138 | 52,3 | 106,9 | 49 % | usado |
| 49 | 4ece6fc0-0dc0-467a-9ac2-216ee6fb7cdd | Ñuñoa | 3 | 97 | UF 3.671 | 37,8 | 76,9 | 49 % | usado |
| 50 | 150b4815-3d87-4a31-adb8-fb7164fa200a | Maipú | 3 | 86 | UF 1.810 | 21,1 | 42,9 | 49 % | usado |
| 51 | cc84aa69-04a5-4321-a1d5-e98179005133 | San Bernardo | 3 | 68 | UF 1.448 | 21,3 | 43,2 | 49 % | usado |
| 52 | 9bfe6906-21bd-4557-816b-2ebf38456a8f | Las Condes | 2 | 48 | UF 2.534 | 52,8 | 106,9 | 49 % | usado |
| 53 | 82c1755f-a8d7-49eb-985d-cf476d553418 | Independencia | 1 | 37 | UF 999 | 27 | 54,6 | 49 % | usado |
| 54 | ab6e4a07-0fe1-4417-a502-2ded0e55dee6 | Santiago | 3 | 120 | UF 2.896 | 24,1 | 48,7 | 49 % | usado |
| 55 | d8be7587-65d8-424d-a9af-c5b249087645 | Independencia | 2 | 50 | UF 1.207 | 24,1 | 48,7 | 49 % | usado |
| 56 | aa4bd2a7-c504-4c35-920a-c920da6d1610 | Santiago | 4 | 150 | UF 3.379 | 22,5 | 45,4 | 50 % | usado |
| 57 | 86a18a18-1837-4cd0-861e-bc87a41971cb | Ñuñoa | 2 | 60 | UF 2.490 | 41,5 | 83,6 | 50 % | usado |
| 58 | 1386b6d1-6638-4b46-af49-024d2a21d602 | San Miguel | 3 | 65 | UF 1.689 | 26 | 52,3 | 50 % | usado |
