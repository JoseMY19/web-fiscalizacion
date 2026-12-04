import React, { useEffect, useMemo, useState } from 'react';
import { Button } from './Common';

/** Cuántas filas o tarjetas se muestran por página en todas las listas. */
export const POR_PAGINA = 10;

/** Parte una lista en páginas. Si la lista cambia de tamaño (otro filtro, otra búsqueda) vuelve a la primera. */
export function usePaginacion<T>(items: T[], porPagina: number = POR_PAGINA) {
  const [pagina, setPagina] = useState(1);
  const total = items.length;
  const ultima = Math.max(1, Math.ceil(total / porPagina));

  useEffect(() => {
    setPagina(1);
  }, [total]);

  const actual = Math.min(pagina, ultima);
  const visibles = useMemo(() => items.slice((actual - 1) * porPagina, actual * porPagina), [items, actual, porPagina]);
  return { visibles, pagina: actual, setPagina, ultima, total, porPagina };
}

interface PaginadorProps {
  pagina: number;
  ultima: number;
  total: number;
  porPagina: number;
  onCambiar: (pagina: number) => void;
}

/** Pie con "Mostrando 1–10 de 37", Anterior y Siguiente. No se muestra si todo cabe en una página. */
export const Paginador: React.FC<PaginadorProps> = ({ pagina, ultima, total, porPagina, onCambiar }) => {
  if (total <= porPagina) return null;
  const desde = (pagina - 1) * porPagina + 1;
  const hasta = Math.min(pagina * porPagina, total);
  return (
    <div className="py-[12px] px-[24px] flex items-center justify-between gap-[12px] flex-wrap text-[12px] text-text-muted bg-bg-subtle border-t border-border">
      <span>
        Mostrando <strong className="text-text-main">{desde}–{hasta}</strong> de <strong className="text-text-main">{total}</strong>
      </span>
      <div className="flex items-center gap-[8px]">
        <Button size="sm" variant="secondary" disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)}>
          Anterior
        </Button>
        <span>
          Página {pagina} de {ultima}
        </span>
        <Button size="sm" variant="secondary" disabled={pagina >= ultima} onClick={() => onCambiar(pagina + 1)}>
          Siguiente
        </Button>
      </div>
    </div>
  );
};

/**
 * Atajo para cualquier lista: `<Paginado items={filas}>{(enPagina) => <table>…{enPagina.map(...)}…</table>}</Paginado>`.
 * Muestra 10 por página y el pie de paginación debajo.
 */
export function Paginado<T>({ items, children, porPagina = POR_PAGINA }: { items: T[]; children: (enPagina: T[]) => React.ReactNode; porPagina?: number }) {
  const p = usePaginacion(items, porPagina);
  return (
    <>
      {children(p.visibles)}
      <Paginador pagina={p.pagina} ultima={p.ultima} total={p.total} porPagina={p.porPagina} onCambiar={p.setPagina} />
    </>
  );
}
