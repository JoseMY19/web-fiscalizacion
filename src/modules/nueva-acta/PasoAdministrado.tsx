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
    <Seccion titulo="Administrado" descripcion="La persona o empresa a la que se le levantó el acta.">
      <Opciones<boolean>
        valor={form.identificado}
        opciones={[
          { valor: true, etiqueta: 'Se identificó' },
          { valor: false, etiqueta: 'No se identificó' },
        ]}
        onChange={(v) => onCambio({ identificado: v })}
      />

      {form.identificado ? (
        <>
          <Columnas>
            <Select label="Tipo de documento" value={form.tipoDocumento} onChange={(e) => onCambio({ tipoDocumento: e.target.value })}>
              <option value="DNI">DNI</option>
              <option value="RUC">RUC</option>
              <option value="CE">Carné de extranjería</option>
              <option value="OTRO">Otro</option>
            </Select>
            <Input label="N° de documento *" className="font-mono" value={form.numeroDocumento} onChange={(e) => onCambio({ numeroDocumento: e.target.value })} />
          </Columnas>
          <Input
            label="Nombres y apellidos o razón social *"
            value={form.nombresRazonSocial}
            onChange={(e) => onCambio({ nombresRazonSocial: e.target.value })}
          />
          <Columnas>
            <div>
              <Input label="Domicilio *" value={form.domicilio} onChange={(e) => onCambio({ domicilio: e.target.value })} />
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
          <Columnas>
            <Input label="Giro o actividad" placeholder="Ej. Taller mecánico, botica" value={form.giroUso} onChange={(e) => onCambio({ giroUso: e.target.value })} />
            <Input label="N° de licencia de funcionamiento" value={form.numeroLicencia} onChange={(e) => onCambio({ numeroLicencia: e.target.value })} />
          </Columnas>
        </>
      ) : (
        <>
          <Select label="Motivo" value={form.motivoNoIdentificado} onChange={(e) => onCambio({ motivoNoIdentificado: e.target.value })}>
            {MOTIVOS_NO_IDENTIFICADO.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.etiqueta}
              </option>
            ))}
          </Select>
          {form.motivoNoIdentificado === 'OTRO' && (
            <Textarea
              label="Explica el motivo *"
              rows={3}
              value={form.motivoNoIdentificadoDetalle}
              onChange={(e) => onCambio({ motivoNoIdentificadoDetalle: e.target.value })}
            />
          )}
        </>
      )}
    </Seccion>
  </>
);
