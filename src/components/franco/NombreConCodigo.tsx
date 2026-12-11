// EL NOMBRE DE UN DEPTO CON SU CÓDIGO (el identificador, 11-dic-2026; lib/explorar/codigo.ts): «La Moneda · F-48213» con el código en el
// gris de las cifras secundarias (globals.css › .f-codigo), sin chip. Un nombre sin código se dibuja tal cual.
export function NombreConCodigo({ nombre }: { nombre: string }) {
  const m = nombre.match(/^(.*?)( · F-\d{5,6})$/);
  if (!m) return <>{nombre}</>;
  return <>{m[1]}<span className="f-codigo" data-codigo="1">{m[2]}</span></>;
}
