import React from 'react';
import { cn } from '../../lib/cn';
import { formatearFechaHora } from '../../lib/fechas';
import { ACTUACIONES, FormNuevaActa, fotosEsperadas, tieneExhortacion, tieneFiscalizacion, tieneNotificacionCargo } from './tipos';

const Linea: React.FC<{ etiqueta: string; valor?: string | null; ok?: boolean }> = ({ etiqueta, valor, ok }) => {
  const lleno = ok ?? !!valor;
  return (
    <div className="flex items-start gap-[8px] py-[7px] border-b border-border-subtle last:border-b-0">
      <span
        aria-hidden
        className={cn('mt-[3px] w-[14px] h-[14px] rounded-full shrink-0 flex items-center justify-center text-[9px] font-bold', lleno ? 'bg-success text-white' : 'border-2 border-border-dark')}
      >
        {lleno ? '✓' : ''}
      </span>
      <div className="min-w-0">
        <div className="text-[11px] font-bold uppercase tracking-[0.5px] text-text-muted">{etiqueta}</div>
        <div className={cn('text-[13px] break-words', valor ? 'text-text-main' : 'text-text-light')}>{valor || 'Pendiente'}</div>
      </div>
    </div>
  );
};

/** Cómo va el acta mientras se llena: lo ya copiado del papel y lo que falta. */
export const VistaPrevia: React.FC<{ form: FormNuevaActa; paso: number; total: number }> = ({ form, paso, total }) => {
  const actuacion = ACTUACIONES.find((a) => a.valor === form.actuacion);
  const fotos = fotosEsperadas(form).reduce((n, x) => n + (form.fotos[x.tipo]?.length ?? 0), 0);
  const actas = [
    tieneExhortacion(form) && `Exhortación ${form.exhNumero || '—'}`,
    tieneFiscalizacion(form) && `Fiscalización ${form.fisNumero || '—'}`,
    tieneNotificacionCargo(form) && `Notificación de cargo ${form.ncNumero || '—'}`,
  ].filter(Boolean) as string[];

  return (
    <aside className="bg-bg-card rounded-lg border border-border shadow-xs p-[20px] sticky top-[80px] max-xl:static animate-aparecer">
      <div className="flex items-center justify-between mb-[4px]">
        <h4 className="text-[11px] font-bold uppercase tracking-[0.6px] text-text-muted m-0">Vista previa</h4>
        <span className="text-[12px] text-text-muted">
          Paso {paso + 1} de {total}
        </span>
      </div>
      <div className="h-[4px] rounded-pill bg-bg-subtle overflow-hidden mb-[10px]">
        <div className="h-full bg-primary-600 [transition:width_250ms]" style={{ width: `${((paso + 1) / total) * 100}%` }} />
      </div>
      <Linea etiqueta="Actuación" valor={actuacion?.titulo} />
      <Linea etiqueta="Fecha y hora del acta" valor={form.fechaHora ? formatearFechaHora(new Date(form.fechaHora).toISOString()) : null} />
      <Linea etiqueta="Lugar" valor={form.direccion} />
      <Linea etiqueta="Fiscalizador" valor={form.fiscalizadorNombres ? `${form.fiscalizadorNombres}${form.fiscalizadorDni ? ` · DNI ${form.fiscalizadorDni}` : ''}` : null} />
      <Linea etiqueta="Administrado" valor={form.identificado ? form.nombresRazonSocial : 'No se identificó'} ok={form.identificado ? !!form.nombresRazonSocial : true} />
      <Linea etiqueta="Infracciones" valor={form.cuis.length ? form.cuis.map((c) => c.item.codigo).join(', ') : null} />
      <Linea etiqueta="Actas" valor={actas.length ? actas.join(' · ') : null} ok={actas.length > 0 && actas.every((a) => !a.endsWith('—'))} />
      <Linea etiqueta="Fotos adjuntas" valor={fotos > 0 ? `${fotos}` : null} />
    </aside>
  );
};
