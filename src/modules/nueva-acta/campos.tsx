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
  /** Con columnas, las opciones ocupan el ancho en partes iguales (para elegir entre pocas opciones con detalle). */
  columnas?: 2 | 3;
}

const COLUMNAS = { 2: 'grid grid-cols-2 max-sm:grid-cols-1', 3: 'grid grid-cols-3 max-md:grid-cols-1' } as const;

/** Opciones tipo tarjeta con punto de selección (una sola elegida), igual que la contraseña inicial de "Nuevo usuario". */
export function Opciones<T extends string | boolean>({ etiqueta, valor, opciones, onChange, columnas }: OpcionesProps<T>) {
  return (
    <div className="mb-[14px]">
      {etiqueta && <div className="block text-[13px] font-semibold text-text-secondary mb-[6px]">{etiqueta}</div>}
      <div className={cn('gap-[10px]', columnas ? COLUMNAS[columnas] : 'flex flex-wrap')}>
        {opciones.map((o) => {
          const activa = valor === o.valor;
          return (
            <button
              key={String(o.valor)}
              type="button"
              onClick={() => onChange(o.valor)}
              aria-pressed={activa}
              className={cn(
                'flex items-start gap-[10px] text-left p-[14px] rounded-md border cursor-pointer bg-white [transition:all_150ms]',
                !columnas && 'min-w-[150px]',
                activa ? 'border-primary-600 bg-primary-50 shadow-[0_0_0_1px_var(--color-primary-600)]' : 'border-border hover:border-border-dark',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'w-[16px] h-[16px] rounded-full border-2 shrink-0 mt-[2px]',
                  activa ? 'border-primary-600 bg-primary-600 shadow-[inset_0_0_0_3px_white]' : 'border-border-dark',
                )}
              />
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-text-main">{o.etiqueta}</span>
                {o.detalle && <span className="block text-[12.5px] text-text-muted mt-[3px] leading-[1.4]">{o.detalle}</span>}
              </span>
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
