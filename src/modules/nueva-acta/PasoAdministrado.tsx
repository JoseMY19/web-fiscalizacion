import React from 'react';
import { Input, Select, Textarea } from '../../components/common/Common';
import { Columnas, Opciones, Seccion } from './campos';
import { FormNuevaActa, MOTIVOS_NO_IDENTIFICADO } from './tipos';

interface Props {
  form: FormNuevaActa;
  onCambio: (p: Partial<FormNuevaActa>) => void;
}

export const PasoAdministrado: React.FC<Props> = ({ form, onCambio }) => (
  <>
    <Seccion titulo="¿Se identificó en el acto?" descripcion="Lo que dice el acta en papel. Aunque en el acto no se identificara, abajo puedes registrar lo que la oficina logró identificar después.">
      <Opciones<boolean>
        valor={form.identificado}
        columnas={2}
        opciones={[
          { valor: true, etiqueta: 'Sí, se identificó', detalle: 'Los datos del administrado constan en el acta' },
          { valor: false, etiqueta: 'No se identificó en el acto', detalle: 'La oficina puede completar sus datos si luego lo identificó' },
        ]}
        onChange={(v) => onCambio({ identificado: v })}
      />
      {!form.identificado && (
        <>
          <Select label="Motivo" value={form.motivoNoIdentificado} onChange={(e) => onCambio({ motivoNoIdentificado: e.target.value })}>
            {MOTIVOS_NO_IDENTIFICADO.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.etiqueta}
              </option>
            ))}
          </Select>
          {form.motivoNoIdentificado === 'OTRO' && (
            <Textarea label="Explica el motivo *" rows={3} value={form.motivoNoIdentificadoDetalle} onChange={(e) => onCambio({ motivoNoIdentificadoDetalle: e.target.value })} />
          )}
        </>
      )}
    </Seccion>

    <Seccion
      titulo={form.identificado ? 'Datos del administrado' : 'Datos que la oficina logró identificar (opcional)'}
      descripcion={form.identificado ? undefined : 'Déjalos en blanco si todavía no se sabe quién es. Se pueden completar después, al editar el acta.'}
    >
      <Columnas>
        <Select label="Tipo de documento" value={form.tipoDocumento} onChange={(e) => onCambio({ tipoDocumento: e.target.value })}>
          <option value="DNI">DNI</option>
          <option value="RUC">RUC</option>
          <option value="CE">Carné de extranjería</option>
          <option value="OTRO">Otro</option>
        </Select>
        <Input label={`N° de documento${form.identificado ? ' *' : ''}`} className="font-mono" value={form.numeroDocumento} onChange={(e) => onCambio({ numeroDocumento: e.target.value })} />
      </Columnas>
      <Input
        label={`Nombres y apellidos o razón social${form.identificado ? ' *' : ''}`}
        value={form.nombresRazonSocial}
        onChange={(e) => onCambio({ nombresRazonSocial: e.target.value })}
      />
      <Columnas>
        <div>
          <Input label={`Domicilio${form.identificado ? ' *' : ''}`} value={form.domicilio} onChange={(e) => onCambio({ domicilio: e.target.value })} />
          {form.direccion.trim() && form.domicilio.trim() !== form.direccion.trim() && (
            <button
              type="button"
              onClick={() => onCambio({ domicilio: form.direccion.trim() })}
              className="mt-[4px] bg-transparent border-0 p-0 text-[11.5px] font-semibold text-blue-800 hover:underline cursor-pointer"
            >
              Usar la dirección de la intervención
            </button>
          )}
        </div>
        <Input label="Distrito" value={form.distrito} onChange={(e) => onCambio({ distrito: e.target.value })} />
      </Columnas>
      <Input
        label="Domicilio según DNI (PIDE) (opcional)"
        value={form.domicilioDni}
        onChange={(e) => onCambio({ domicilioDni: e.target.value })}
        helperText="Segundo domicilio de notificación: el que figura en su DNI. PIDE está bloqueado, por eso se escribe a mano."
      />
      <Columnas>
        <Input label="Giro o actividad" placeholder="Ej. Taller mecánico, botica" value={form.giroUso} onChange={(e) => onCambio({ giroUso: e.target.value })} />
        <Input label="N° de licencia de funcionamiento (opcional)" value={form.numeroLicencia} onChange={(e) => onCambio({ numeroLicencia: e.target.value })} />
      </Columnas>
    </Seccion>
  </>
);
