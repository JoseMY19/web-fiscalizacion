import React, { useState } from 'react';
import { Input } from '../../components/common/Common';
import { DigitalizacionApi } from '../../api/digitalizacion';
import { cn } from '../../lib/cn';

/** Bloque con título pequeño, como el resto de la web. */
export const Seccion: React.FC<{ titulo: string; descripcion?: string; children: React.ReactNode; className?: string }> = ({
  titulo,
  descripcion,
  children,
  className,
}) => (
  <section className={cn('mb-[28px] last:mb-0', className)}>
    <h4 className="text-[13px] font-bold uppercase tracking-[0.5px] text-text-muted mb-[4px]">{titulo}</h4>
    {descripcion && <p className="text-[12.5px] text-text-muted mt-0 mb-[12px]">{descripcion}</p>}
    {!descripcion && <div className="mb-[10px]" />}
    {children}
  </section>
);

export const Columnas: React.FC<{ n?: 2 | 3; children: React.ReactNode }> = ({ n = 2, children }) => (
  <div className={cn('grid gap-x-[16px] max-md:grid-cols-1', n === 2 ? 'grid-cols-2' : 'grid-cols-3')}>{children}</div>
);

interface OpcionesProps<T extends string | boolean> {
  etiqueta?: string;
  valor: T | null;
  opciones: { valor: T; etiqueta: string; detalle?: string }[];
  onChange: (v: T) => void;
}

/** Opciones tipo botón (una sola elegida). */
export function Opciones<T extends string | boolean>({ etiqueta, valor, opciones, onChange }: OpcionesProps<T>) {
  return (
    <div className="mb-[14px]">
      {etiqueta && <div className="block text-[13px] font-semibold text-text-secondary mb-[6px]">{etiqueta}</div>}
      <div className="flex gap-[10px] flex-wrap">
        {opciones.map((o) => {
          const activa = valor === o.valor;
          return (
            <button
              key={String(o.valor)}
              type="button"
              onClick={() => onChange(o.valor)}
              aria-pressed={activa}
              className={cn(
                'text-left py-[10px] px-[14px] rounded-sm border cursor-pointer bg-white [transition:all_150ms] min-w-[120px]',
                activa ? 'border-primary-600 bg-primary-50 shadow-[0_0_0_1px_var(--color-primary-600)]' : 'border-border hover:border-border-dark',
              )}
            >
              <div className="text-[13px] font-semibold text-text-main">{o.etiqueta}</div>
              {o.detalle && <div className="text-[12px] text-text-muted mt-[2px]">{o.detalle}</div>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const Casilla: React.FC<{ etiqueta: string; marcada: boolean; onChange: (v: boolean) => void }> = ({ etiqueta, marcada, onChange }) => (
  <label className="flex items-center gap-[8px] text-[13px] text-text-main mb-[10px] cursor-pointer">
    <input type="checkbox" checked={marcada} onChange={(e) => onChange(e.target.checked)} />
    {etiqueta}
  </label>
);

type TipoCorrelativo = Parameters<typeof DigitalizacionApi.correlativoDisponible>[0];

/**
 * N° de acta tal como está impreso en el papel. Al salir del campo se comprueba que no esté ya registrado: es un aviso
 * para no digitalizar dos veces la misma acta (el servidor igual lo rechaza al guardar).
 */
export const CampoCorrelativo: React.FC<{ etiqueta: string; tipo: TipoCorrelativo; valor: string; onChange: (v: string) => void; placeholder?: string }> = ({
  etiqueta,
  tipo,
  valor,
  onChange,
  placeholder,
}) => {
  const [estado, setEstado] = useState<'libre' | 'repetido' | 'sin-verificar'>('sin-verificar');

  const verificar = async () => {
    if (!valor.trim()) return setEstado('sin-verificar');
    try {
      const r = await DigitalizacionApi.correlativoDisponible(tipo, valor.trim());
      setEstado(r.disponible ? 'libre' : 'repetido');
    } catch {
      setEstado('sin-verificar');
    }
  };

  return (
    <Input
      label={`${etiqueta} *`}
      value={valor}
      placeholder={placeholder}
      onChange={(e) => {
        setEstado('sin-verificar');
        onChange(e.target.value);
      }}
      onBlur={verificar}
      error={estado === 'repetido' ? 'Ese N° ya está registrado en el sistema. Revisa que no estés digitalizando la misma acta dos veces.' : undefined}
      helperText={estado === 'libre' ? '✓ N° disponible' : 'Tal como está impreso en el papel'}
    />
  );
};
