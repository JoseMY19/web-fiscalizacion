import React, { useEffect, useState } from 'react';
import { cn } from '../../lib/cn';

interface Props {
  nombre: string;
  /** Texto cuando no hay foto (por defecto, la inicial del nombre). */
  iniciales?: string;
  /** Carga la foto y devuelve una URL para <img>, o null si no hay. Se vuelve a llamar si cambia `clave`. */
  cargarFoto?: () => Promise<string | null>;
  /** Cambia para forzar que se vuelva a pedir la foto (ej. después de actualizarla). */
  clave?: string | number;
  className?: string;
}

/** Foto de la persona; si no tiene (o no carga), la inicial de su nombre. El tamaño y los colores los pone quien lo usa. */
export const Avatar: React.FC<Props> = ({ nombre, iniciales, cargarFoto, clave, className }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!cargarFoto) {
      setUrl(null);
      return;
    }
    let vigente = true;
    let creada: string | null = null;
    cargarFoto()
      .then((u) => {
        creada = u;
        if (vigente) setUrl(u);
        else if (u) URL.revokeObjectURL(u);
      })
      .catch(() => vigente && setUrl(null));
    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  return (
    <div className={cn('rounded-full overflow-hidden flex items-center justify-center font-display font-bold shrink-0 select-none', className)}>
      {url ? <img src={url} alt={nombre} className="w-full h-full object-cover" /> : <span>{iniciales ?? nombre.trim().charAt(0).toUpperCase()}</span>}
    </div>
  );
};
