import React from 'react';
import { Alert } from '../../components/common/Common';
import { Seccion } from './campos';
import { Miniatura } from './PasoFotos';
import { ACTUACIONES, FormNuevaActa, fotosEsperadas, fotosFaltantes, tieneExhortacion, tieneFiscalizacion, tieneNotificacionCargo } from './tipos';
import { formatearFechaHora } from '../../lib/fechas';

const Fila: React.FC<{ etiqueta: string; valor?: string | null }> = ({ etiqueta, valor }) => (
  <div className="flex gap-[12px] py-[5px] border-b border-border-subtle last:border-b-0 text-[13px]">
    <dt className="w-[200px] shrink-0 text-text-muted max-sm:w-[130px]">{etiqueta}</dt>
    <dd className="m-0 text-text-main break-words min-w-0">{valor || '—'}</dd>
  </div>
);

export const PasoResumen: React.FC<{ form: FormNuevaActa }> = ({ form }) => {
  const faltan = fotosFaltantes(form);
  const actuacion = ACTUACIONES.find((a) => a.valor === form.actuacion);
  return (
    <>
      <Seccion titulo="Revisa antes de registrar" descripcion="Compara con el papel. Los N° y las fechas se guardan exactamente como los escribiste.">
        <dl className="m-0">
          <Fila etiqueta="Actuación" valor={actuacion?.titulo} />
          <Fila etiqueta="Fecha y hora del acta" valor={form.fechaHora ? formatearFechaHora(new Date(form.fechaHora).toISOString()) : null} />
          <Fila etiqueta="Lugar" valor={form.direccion} />
          <Fila etiqueta="Fiscalizador" valor={`${form.fiscalizadorNombres} (DNI ${form.fiscalizadorDni})`} />
          <Fila etiqueta="Administrado" valor={form.identificado ? `${form.nombresRazonSocial} (${form.tipoDocumento} ${form.numeroDocumento})` : 'No se identificó'} />
          {form.identificado && <Fila etiqueta="Domicilio" valor={form.domicilio} />}
          {form.domicilioDni.trim() && <Fila etiqueta="Domicilio según DNI (PIDE)" valor={form.domicilioDni} />}
          <Fila etiqueta="Infracciones" valor={form.cuis.length ? form.cuis.map((c) => c.item.codigo).join(', ') : null} />
          {tieneExhortacion(form) && <Fila etiqueta="Acta de exhortación" valor={form.exhNumero} />}
          {tieneFiscalizacion(form) && <Fila etiqueta="Acta de fiscalización" valor={form.fisNumero} />}
          {tieneNotificacionCargo(form) && (
            <>
              <Fila etiqueta="Notificación de cargo" valor={form.ncNumero} />
              <Fila
                etiqueta="Entrega de la notificación"
                valor={form.ncEntregada ? `Entregada el ${formatearFechaHora(new Date(form.ncFechaNotificacion).toISOString())}` : 'Pendiente de notificar'}
              />
            </>
          )}
          {form.medidas.length > 0 && <Fila etiqueta="Medidas provisionales" valor={form.medidas.map((m) => m.numero).join(', ')} />}
          {form.valorizaciones.length > 0 && <Fila etiqueta="Valorización de obra" valor={form.valorizaciones.map((v) => v.numero).join(', ')} />}
          {form.adicionales.length > 0 && <Fila etiqueta="Retención / decomiso" valor={form.adicionales.map((a) => a.numero).join(', ')} />}
          <Fila etiqueta="Testigos" valor={form.testigos.length ? form.testigos.map((t) => t.nombre).join(', ') : null} />
          <Fila etiqueta="Firmas dibujadas" valor={[form.firmaInspector && 'fiscalizador', form.firmaAdministrado && 'administrado'].filter(Boolean).join(' y ') || 'Ninguna (la firma está en la foto del papel)'} />
          <Fila etiqueta="Fotos adjuntas" valor={String(fotosEsperadas(form).reduce((n, x) => n + (form.fotos[x.tipo]?.length ?? 0), 0))} />
        </dl>
      </Seccion>
      {fotosEsperadas(form).some((x) => (form.fotos[x.tipo]?.length ?? 0) > 0) && (
        <Seccion titulo="Compara con el papel" descripcion="Estas son las fotos que adjuntaste. Tócalas para verlas en grande y compáralas con lo de arriba.">
          {fotosEsperadas(form)
            .filter((x) => (form.fotos[x.tipo]?.length ?? 0) > 0)
            .map((x) => (
              <div key={x.tipo} className="mb-[12px]">
                <div className="text-[12px] font-bold text-text-secondary mb-[6px]">{x.etiqueta}</div>
                <div className="flex gap-[8px] flex-wrap">
                  {(form.fotos[x.tipo] ?? []).map((a, i) => (
                    <Miniatura key={`${a.name}-${i}`} archivo={a} />
                  ))}
                </div>
              </div>
            ))}
        </Seccion>
      )}
      {faltan.length > 0 && (
        <Alert type="warning">
          Falta la foto de: <strong>{faltan.join(', ')}</strong>. Puedes registrar igual, pero el validador no podrá ver el documento hasta que se adjunte.
        </Alert>
      )}
    </>
  );
};
