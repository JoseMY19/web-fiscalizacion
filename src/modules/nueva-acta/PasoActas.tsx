import React, { useEffect, useState } from 'react';
import { ConfiguracionApi } from '../../api';
import { Alert, Button, Input, Select, Textarea } from '../../components/common/Common';
import { BaseCalculo } from '../../api/digitalizacion';
import { CampoCorrelativo, Casilla, Columnas, Opciones, Seccion } from './campos';
import { BASES_CALCULO, baseSugerida, FormNuevaActa, montoReferencia, TIPOS_MEDIDA, tieneExhortacion, tieneFiscalizacion, tieneNotificacionCargo } from './tipos';

interface Props {
  form: FormNuevaActa;
  onCambio: (p: Partial<FormNuevaActa>) => void;
}

const SelectBase: React.FC<{ etiqueta: string; valor: BaseCalculo | ''; sugerida: BaseCalculo | null; onChange: (v: BaseCalculo | '') => void }> = ({ etiqueta, valor, sugerida, onChange }) => (
  <Select
    label={etiqueta}
    value={valor}
    onChange={(e) => onChange(e.target.value as BaseCalculo | '')}
    helperText={sugerida && valor === sugerida ? 'Sugerida por la infracción elegida. Cámbiala si el acta dice otra cosa.' : 'Elígela según el papel.'}
  >
    <option value="">Elige…</option>
    {BASES_CALCULO.map((b) => (
      <option key={b.valor} value={b.valor}>
        {b.etiqueta}
      </option>
    ))}
  </Select>
);

const Quitar: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <Button size="sm" variant="secondary" onClick={onClick}>
    Quitar
  </Button>
);

const Tarjeta: React.FC<{ titulo: string; onQuitar: () => void; children: React.ReactNode }> = ({ titulo, onQuitar, children }) => (
  <div className="border border-border rounded-md p-[14px] mb-[12px] bg-white">
    <div className="flex items-center justify-between mb-[10px]">
      <div className="text-[13px] font-bold text-text-main">{titulo}</div>
      <Quitar onClick={onQuitar} />
    </div>
    {children}
  </div>
);

export const PasoActas: React.FC<Props> = ({ form, onCambio }) => {
  const set = <K extends keyof FormNuevaActa>(k: K, v: FormNuevaActa[K]) => onCambio({ [k]: v } as Partial<FormNuevaActa>);

  // La base de cálculo se sugiere según el código CUIS (visible y cambiable: nunca se asume en silencio).
  const sugerida = baseSugerida(form);
  useEffect(() => {
    if (!sugerida) return;
    const cambios: Partial<FormNuevaActa> = {};
    if (tieneExhortacion(form) && form.exhBase === '') cambios.exhBase = sugerida;
    if (tieneNotificacionCargo(form) && form.ncBase === '') cambios.ncBase = sugerida;
    if (Object.keys(cambios).length > 0) onCambio(cambios);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sugerida]);

  // Monto de referencia: porcentaje de la escala por la UIT vigente. Solo orienta; vale el monto que dice el papel.
  const [uit, setUit] = useState<number | null>(null);
  useEffect(() => {
    ConfiguracionApi.getParametrosUit()
      .then((lista) => {
        const vigente = [...lista].sort((a, b) => b.anio - a.anio).find((p) => !p.vigenteHasta) ?? [...lista].sort((a, b) => b.anio - a.anio)[0];
        setUit(vigente ? Number(vigente.valorSoles) : null);
      })
      .catch(() => setUit(null));
  }, []);
  const referencia = form.ncBase === 'UIT_FIJO' ? montoReferencia(form, uit) : null;

  return (
    <>
      {tieneExhortacion(form) && (
        <Seccion titulo="Acta de exhortación">
          <CampoCorrelativo etiqueta="N° de acta de exhortación" tipo="EXHORTACION" valor={form.exhNumero} onChange={(v) => set('exhNumero', v)} />
          <Textarea label="Presunta infracción *" rows={3} value={form.exhPresunta} onChange={(e) => set('exhPresunta', e.target.value)} />
          <Columnas>
            <SelectBase etiqueta="Base de cálculo *" valor={form.exhBase} sugerida={sugerida} onChange={(v) => set('exhBase', v)} />
            <Input label="Monto posible de deuda (S/)" type="number" value={form.exhMonto} onChange={(e) => set('exhMonto', e.target.value)} />
          </Columnas>
          <Input label="Plazo de subsanación" placeholder="Ej. 5 días hábiles" value={form.exhPlazo} onChange={(e) => set('exhPlazo', e.target.value)} />
          <Textarea label="Observaciones" rows={2} value={form.exhObservaciones} onChange={(e) => set('exhObservaciones', e.target.value)} />
        </Seccion>
      )}

      {tieneFiscalizacion(form) && (
        <Seccion titulo="Acta de fiscalización">
          <CampoCorrelativo etiqueta="N° de acta de fiscalización" tipo="FISCALIZACION" valor={form.fisNumero} onChange={(v) => set('fisNumero', v)} />
          <Textarea
            label="Hechos verificados *"
            rows={5}
            placeholder="Las circunstancias de modo, tiempo y lugar que constató el fiscalizador, como dice el acta."
            value={form.fisHechos}
            onChange={(e) => set('fisHechos', e.target.value)}
          />
          <Textarea
            label="Observaciones del administrado"
            rows={2}
            value={form.fisObservacionesAdministrado}
            onChange={(e) => set('fisObservacionesAdministrado', e.target.value)}
          />
        </Seccion>
      )}

      {tieneNotificacionCargo(form) && (
        <Seccion titulo="Notificación de cargo">
          <CampoCorrelativo etiqueta="N° de notificación de cargo" tipo="NOTIFICACION_CARGO" valor={form.ncNumero} onChange={(v) => set('ncNumero', v)} />
          <Columnas>
            <SelectBase etiqueta="Base de cálculo *" valor={form.ncBase} sugerida={sugerida} onChange={(v) => set('ncBase', v)} />
            <Input
              label="Monto pasible de multa (S/)"
              type="number"
              value={form.ncMonto}
              onChange={(e) => set('ncMonto', e.target.value)}
              helperText={referencia !== null ? `Referencia por el código y la UIT vigente: S/ ${referencia.toLocaleString('es-PE', { minimumFractionDigits: 2 })}. Escribe el monto que dice el papel.` : 'El que dice el papel.'}
            />
          </Columnas>
          <Columnas>
            <Input label="Fecha de detección *" type="date" max={new Date().toISOString().slice(0, 10)} value={form.ncFechaDeteccion} onChange={(e) => set('ncFechaDeteccion', e.target.value)} />
            <Input label="Placa de rodaje (si aplica)" className="font-mono" value={form.ncPlaca} onChange={(e) => set('ncPlaca', e.target.value)} />
          </Columnas>
          <Input label="Medida complementaria" value={form.ncMedidaComplementaria} onChange={(e) => set('ncMedidaComplementaria', e.target.value)} />

          <Opciones<boolean>
            etiqueta="¿Se entregó la notificación de cargo en el acto? *"
            valor={form.ncEntregada}
            columnas={2}
            opciones={[
              { valor: true, etiqueta: 'Sí, se entregó', detalle: 'Hay fecha y receptor en el papel' },
              { valor: false, etiqueta: 'No, quedó pendiente', detalle: 'Se notificará en el domicilio' },
            ]}
            onChange={(v) => set('ncEntregada', v)}
          />
          {form.ncEntregada === false && (
            <>
              <Alert type="info">La fecha de notificación queda vacía a propósito: se completará cuando se entregue de verdad.</Alert>
              <Input
                label="Domicilio donde se notificará"
                value={form.domicilio}
                onChange={(e) => set('domicilio', e.target.value)}
                helperText="El notificador lo necesita. Es el mismo domicilio del administrado."
              />
              <Input label="Referencias del domicilio" placeholder="Ej. puerta verde, 2.º piso, suministro 12345" value={form.ncReferenciasDomicilio} onChange={(e) => set('ncReferenciasDomicilio', e.target.value)} />
            </>
          )}
          {form.ncEntregada === true && (
            <>
              <Casilla
                etiqueta="Recibió el mismo administrado (copia sus datos)"
                marcada={form.ncReceptorEsAdministrado}
                onChange={(v) =>
                  onCambio(
                    v
                      ? { ncReceptorEsAdministrado: true, ncReceptorNombre: form.nombresRazonSocial, ncReceptorDocumento: form.numeroDocumento, ncReceptorRelacion: 'El propio administrado' }
                      : { ncReceptorEsAdministrado: false },
                  )
                }
              />
              <Input
                label="Fecha y hora de entrega *"
                type="datetime-local"
                value={form.ncFechaNotificacion}
                onChange={(e) => set('ncFechaNotificacion', e.target.value)}
                helperText="La que dice el papel."
              />
              <Columnas>
                <Input label="Recibió (nombre)" value={form.ncReceptorNombre} onChange={(e) => set('ncReceptorNombre', e.target.value)} />
                <Input label="Documento del receptor" className="font-mono" value={form.ncReceptorDocumento} onChange={(e) => set('ncReceptorDocumento', e.target.value)} />
              </Columnas>
              <Input label="Relación con el administrado" placeholder="Ej. propietario, encargado" value={form.ncReceptorRelacion} onChange={(e) => set('ncReceptorRelacion', e.target.value)} />
              <Casilla etiqueta="Se negó a firmar" marcada={form.ncSeNegoFirmar} onChange={(v) => set('ncSeNegoFirmar', v)} />
              <Casilla etiqueta="Se negó a identificarse" marcada={form.ncSeNegoIdentificarse} onChange={(v) => set('ncSeNegoIdentificarse', v)} />
            </>
          )}
        </Seccion>
      )}

      <Seccion titulo="Otras actas del mismo operativo (opcional)" descripcion="Solo si el papel las tiene.">
        {form.medidas.map((m, i) => (
          <Tarjeta key={i} titulo={`Medida provisional ${i + 1}`} onQuitar={() => set('medidas', form.medidas.filter((_, j) => j !== i))}>
            <Columnas>
              <CampoCorrelativo
                etiqueta="N° de acta"
                tipo="MEDIDA_PROVISIONAL"
                valor={m.numero}
                onChange={(v) => set('medidas', form.medidas.map((x, j) => (j === i ? { ...x, numero: v } : x)))}
              />
              <Select label="Tipo de medida" value={m.tipo} onChange={(e) => set('medidas', form.medidas.map((x, j) => (j === i ? { ...x, tipo: e.target.value } : x)))}>
                {TIPOS_MEDIDA.map((t) => (
                  <option key={t.valor} value={t.valor}>
                    {t.etiqueta}
                  </option>
                ))}
              </Select>
            </Columnas>
            <Input label="Descripción" value={m.descripcion} onChange={(e) => set('medidas', form.medidas.map((x, j) => (j === i ? { ...x, descripcion: e.target.value } : x)))} />
            <Input label="Lugar de ejecución" value={m.lugar} onChange={(e) => set('medidas', form.medidas.map((x, j) => (j === i ? { ...x, lugar: e.target.value } : x)))} />
            <Opciones<boolean>
              etiqueta="¿Se ejecutó en el acto?"
              valor={m.seEjecuto}
              opciones={[
                { valor: true, etiqueta: 'Sí' },
                { valor: false, etiqueta: 'No' },
              ]}
              onChange={(v) => set('medidas', form.medidas.map((x, j) => (j === i ? { ...x, seEjecuto: v } : x)))}
            />
          </Tarjeta>
        ))}
        {form.valorizaciones.map((v, i) => (
          <Tarjeta key={i} titulo={`Valorización de obra ${i + 1}`} onQuitar={() => set('valorizaciones', form.valorizaciones.filter((_, j) => j !== i))}>
            <Columnas>
              <CampoCorrelativo
                etiqueta="N° de acta"
                tipo="VALORIZACION_OBRA"
                valor={v.numero}
                onChange={(x) => set('valorizaciones', form.valorizaciones.map((y, j) => (j === i ? { ...y, numero: x } : y)))}
              />
              <Input
                label="Estado de la obra"
                value={v.estadoObra}
                onChange={(e) => set('valorizaciones', form.valorizaciones.map((y, j) => (j === i ? { ...y, estadoObra: e.target.value } : y)))}
              />
            </Columnas>
          </Tarjeta>
        ))}
        {form.adicionales.map((a, i) => (
          <Tarjeta key={i} titulo={`Retención o decomiso ${i + 1}`} onQuitar={() => set('adicionales', form.adicionales.filter((_, j) => j !== i))}>
            <Columnas>
              <Select
                label="Tipo"
                value={a.tipo}
                onChange={(e) => set('adicionales', form.adicionales.map((y, j) => (j === i ? { ...y, tipo: e.target.value as 'RETENCION_VEHICULO' | 'DECOMISO' } : y)))}
              >
                <option value="RETENCION_VEHICULO">Retención de vehículo</option>
                <option value="DECOMISO">Decomiso</option>
              </Select>
              <CampoCorrelativo
                etiqueta="N° de acta"
                tipo="ADICIONAL"
                valor={a.numero}
                onChange={(x) => set('adicionales', form.adicionales.map((y, j) => (j === i ? { ...y, numero: x } : y)))}
              />
            </Columnas>
            <Input label="Detalle" value={a.detalle} onChange={(e) => set('adicionales', form.adicionales.map((y, j) => (j === i ? { ...y, detalle: e.target.value } : y)))} />
          </Tarjeta>
        ))}
        {form.testigos.map((t, i) => (
          <Tarjeta key={i} titulo={`Testigo ${i + 1}`} onQuitar={() => set('testigos', form.testigos.filter((_, j) => j !== i))}>
            <Columnas>
              <Input label="Nombre" value={t.nombre} onChange={(e) => set('testigos', form.testigos.map((y, j) => (j === i ? { ...y, nombre: e.target.value } : y)))} />
              <Input label="Documento" className="font-mono" value={t.documento} onChange={(e) => set('testigos', form.testigos.map((y, j) => (j === i ? { ...y, documento: e.target.value } : y)))} />
            </Columnas>
          </Tarjeta>
        ))}

        <div className="flex gap-[8px] flex-wrap">
          <Button size="sm" variant="outline" onClick={() => set('medidas', [...form.medidas, { numero: '', tipo: 'CLAUSURA', descripcion: '', lugar: '', observaciones: '', seEjecuto: null }])}>
            + Medida provisional
          </Button>
          <Button size="sm" variant="outline" onClick={() => set('valorizaciones', [...form.valorizaciones, { numero: '', estadoObra: '' }])}>
            + Valorización de obra
          </Button>
          <Button size="sm" variant="outline" onClick={() => set('adicionales', [...form.adicionales, { tipo: 'RETENCION_VEHICULO', numero: '', detalle: '' }])}>
            + Retención o decomiso
          </Button>
          {form.testigos.length < 2 && (
            <Button size="sm" variant="outline" onClick={() => set('testigos', [...form.testigos, { nombre: '', documento: '' }])}>
              + Testigo
            </Button>
          )}
        </div>
      </Seccion>
    </>
  );
};
