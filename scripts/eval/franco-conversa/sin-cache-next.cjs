// Fuera de Next no existe la caché de datos: unstable_cache revienta («incrementalCache missing»). Para el gate del operador, que
// necesita el universo real de la asesoría, la caché se reemplaza por la función misma (lee la base cada vez; solo SELECT).
const ruta = require.resolve("next/cache");
const m = require(ruta);
const sin = (fn) => fn;
try { m.unstable_cache = sin; } catch { /* getter */ }
if (m.unstable_cache !== sin) require.cache[ruta].exports = { ...m, unstable_cache: sin };
