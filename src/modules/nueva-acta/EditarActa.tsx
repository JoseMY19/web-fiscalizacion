import React, { useEffect, useState } from 'react';
import { Alert, Spinner } from '../../components/common/Common';
import { BundleIntervencion, IntervencionesApi } from '../../api';
import { DigitalizacionApi } from '../../api/digitalizacion';
import { NuevaActaWizard } from './NuevaActaWizard';
import { FormNuevaActa, formDesdeBundle } from './tipos';

interface Props {
  intervencionId: string;
  numeroExpediente?: string;
  onCancelar: () => void;
  onGuardado: (mensaje: string) => void;
}

/** Abre un acta ya guardada en el asistente para corregirla en el mismo lugar. */
export const EditarActa: React.FC<Props> = ({ intervencionId, numeroExpediente, onCancelar, onGuardado }) => {
  const [datos, setDatos] = useState<{ form: FormNuevaActa; bundle: BundleIntervencion } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([IntervencionesApi.getDetalle(intervencionId), DigitalizacionApi.catalogoCuis()])
      .then(([bundle, catalogo]) => setDatos({ bundle, form: formDesdeBundle(bundle, catalogo) }))
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudo abrir el acta.'));
  }, [intervencionId]);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!datos) {
    return (
      <div className="py-[56px] text-center">
        <Spinner size={32} />
      </div>
    );
  }
  return (
    <NuevaActaWizard
      modo="editar"
      intervencionId={intervencionId}
      numeroExpediente={numeroExpediente}
      formularioInicial={datos.form}
      limitado={datos.bundle.estadoExpediente === 'VALIDADO'}
      onCancelar={onCancelar}
      onRegistrado={onGuardado}
    />
  );
};
