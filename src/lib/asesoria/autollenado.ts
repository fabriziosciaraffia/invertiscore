// LOS CAMPOS SIN LA FRANJA DEL IPHONE (paso 6, parte F, 19-dic-2026, decisión de Fabrizio): la conversación y Mi perfil usan las mismas
// marcas para que el teclado no ofrezca contraseñas, tarjetas ni direcciones sobre un campo de monto, y para que los dos campos no se
// separen. Las tres medidas: ningún <form> alrededor del campo (Enter y el botón mandan a mano), `transaction-amount` en los montos de Mi
// perfil y estas marcas en todos. La franja la dibuja el teclado de iOS: ni Playwright ni la emulación la muestran, así que la revisión
// final es en un iPhone real.

/** Las marcas que comparten todos los campos: sin sugerencias propias, «no es un formulario de cuenta» y fuera de 1Password y LastPass. */
const MARCAS = { "aria-autocomplete": "none", "data-form-type": "other", "data-lpignore": "true", "data-1p-ignore": "true" } as const;

/** El campo de texto libre de la conversación (también el del monto: ahí se escribe «30 millones» o «UF 700»). */
export const SIN_AUTOLLENADO = { autoComplete: "off", autoCorrect: "on", autoCapitalize: "sentences", spellCheck: true, ...MARCAS } as const;

/** Un monto de Mi perfil (renta, complementar renta, aporte, deudas, pie): solo cifras, y el navegador sabe que es un monto. */
export const MONTO_SIN_AUTOLLENADO = { autoComplete: "transaction-amount", autoCorrect: "off", autoCapitalize: "off", spellCheck: false, ...MARCAS } as const;

/** La edad: no hay un valor de autocomplete que le sirva, así que va apagado. */
export const EDAD_SIN_AUTOLLENADO = { ...MONTO_SIN_AUTOLLENADO, autoComplete: "off" } as const;

/** Palabras que hacen que el teclado ofrezca datos guardados si aparecen en el id, el name o la etiqueta de un campo. */
export const PALABRAS_AUTOLLENADO = /\b(n[uú]mero|number|tarjeta|card|cc-|direcci[oó]n|address|comuna|ciudad|city|email|correo|tel[eé]fono|phone|password|contrase)/i;
