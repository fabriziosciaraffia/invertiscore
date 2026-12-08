// F · FRANCO RECUERDA ENTRE VISITAS (08-dic-2026): lo que la pantalla y el servidor comparten, sin arrastrar nada más al navegador.
/** Horas desde el último turno para que Franco retome (y para que la pantalla vuelva a pedir la conversación al servidor). */
export const HORAS_RETOMAR = 6;
/** La ruta que devuelve la conversación guardada (los últimos turnos y la frase de retomar del mapa). */
export const RUTA_MEMORIA = "/api/asesoria/conversacion";
/** Lo que espera la pantalla esa respuesta antes de seguir con su copia (o con la conversación vacía). */
export const ESPERA_MEMORIA_MS = 3000;
