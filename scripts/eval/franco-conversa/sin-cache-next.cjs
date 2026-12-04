// Fuera de Next no hay caché de datos y `unstable_cache` lanza («incrementalCache missing»). Para los scripts que usan el servidor de la
// conversación (simulados.ts) se precarga esto con `--require`: la caché pasa a ser la función misma, sin memoria. Solo para scripts.
const m = require("next/cache");
m.unstable_cache = (fn) => fn;
