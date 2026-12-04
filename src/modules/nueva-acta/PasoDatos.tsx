import React, { useState } from 'react';
import { Input, Select } from '../../components/common/Common';
import { DigitalizacionApi, OrigenActa } from '../../api/digitalizacion';
import { Columnas, Opciones, Seccion } from './campos';
import { ACTUACIONES, Actuacion, FormNuevaActa, ORIGENES } from './tipos';

interface Props {
  form: FormNuevaActa;
  onCambio: (p: Partial<FormNuevaActa>) => void;
}

export const PasoDatos: React.FC<Props> = ({ form, onCambio }) => {
  const [busqueda, setBusqueda] = useState<string | null>(null);

  const buscarFiscalizador = async () => {
    const dni = form.fiscalizadorDni.trim();
    if (!/^\d{8}$/.test(dni)) return setBusqueda(null);
    setBusqueda('Buscando…');
    try {
      const r = await DigitalizacionApi.consultarFiscalizador(dni);
      if (r.nombres) {
        onCambio({ fiscalizadorNombres: r.nombres });
        setBusqueda(r.fuente === 'SISTEMA' ? 'Ya es usuario del sistema.' : 'Nombre traído de Gestionate.');
      } else {
        setBusqueda('No aparece: escribe el nombre como figura en el acta. Se registrará sin acceso al sistema.');
      }
    } catch {
      setBusqueda(null);
    }
  };

  return (
    <>
      <Seccion titulo="¿Qué hizo el fiscalizador?" descripcion="Es lo que dice el acta en papel.">
        <Opciones<Actuacion>
          valor={form.actuacion || null}
          columnas={3}
          opciones={ACTUACIONES.map((a) => ({ valor: a.valor, etiqueta: a.titulo, detalle: a.detalle }))}
          onChange={(v) => onCambio({ actuacion: v })}
        />
      </Seccion>

      <Seccion titulo="La intervención">
        <Columnas>
          <Input
            label="Fecha y hora del acta *"
            type="datetime-local"
            value={form.fechaHora}
            max={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
            onChange={(e) => onCambio({ fechaHora: e.target.value })}
            helperText="La real, la que dice el papel (no la de hoy)."
          />
          <Select label="Origen" value={form.origen} onChange={(e) => onCambio({ origen: e.target.value as OrigenActa })}>
            {ORIGENES.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.etiqueta}
              </option>
            ))}
          </Select>
        </Columnas>
        {form.origen !== 'INOPINADA' && (
          <Input
            label="Referencia del origen (opcional)"
            placeholder="Ej. N° de denuncia, oficio u orden"
            value={form.referenciaOrigen}
            onChange={(e) => onCambio({ referenciaOrigen: e.target.value })}
          />
        )}
        <Input
          label="Dirección o lugar de la intervención *"
          placeholder="Ej. Av. Próceres de la Independencia 1420"
          value={form.direccion}
          onChange={(e) => onCambio({ direccion: e.target.value })}
        />
      </Seccion>

      <Seccion titulo="Fiscalizador que levantó el acta" descripcion="Tal como figura en el papel. Si todavía no tiene cuenta, queda registrado sin acceso.">
        <Columnas>
          <Input
            label="DNI *"
            className="font-mono"
            maxLength={12}
            value={form.fiscalizadorDni}
            onChange={(e) => {
              setBusqueda(null);
              onCambio({ fiscalizadorDni: e.target.value });
            }}
            onBlur={buscarFiscalizador}
            helperText={busqueda ?? undefined}
          />
          <Input label="Nombres y apellidos *" value={form.fiscalizadorNombres} onChange={(e) => onCambio({ fiscalizadorNombres: e.target.value })} />
        </Columnas>
      </Seccion>
    </>
  );
};
