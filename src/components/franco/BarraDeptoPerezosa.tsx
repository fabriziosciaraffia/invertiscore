"use client";
// La barra de Franco dentro del depto, perezosa: su código baja solo donde la página la monta (dispositivos habilitados, el dueño, renta
// larga, fuera del demo). La página decide eso en el servidor; acá solo se carga.
import dynamic from "next/dynamic";
import type { RefDeptoBarra } from "@/app/explorar/asesoria/conversacion";

const Barra = dynamic(() => import("./BarraDepto").then((m) => m.BarraDepto), { ssr: false, loading: () => null });

export function BarraDeptoPerezosa({ depto }: { depto: RefDeptoBarra }) {
  return <Barra depto={depto} />;
}
