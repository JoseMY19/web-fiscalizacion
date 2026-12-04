import React, { useEffect, useState } from 'react';
import { Alert, Select, Spinner, Textarea } from './Common';
import { UsuariosApi } from '../../api/usuarios';
import { useAuth } from '../../context/AuthContext';

interface Props {
  /** Módulo cuya edición define quién puede recibir el expediente (ej. 'ifi', 'resoluciones'). */
  modulo: string;
  /** Texto de la etapa que sigue, para el título ("Instrucción (IFI)"). */
  etapa: string;
  destinatarioId: string;
  comentario: string;
  onDestinatario: (id: string) => void;
  onComentario: (texto: string) => void;
  error?: string;
}

/**
 * Al terminar una etapa hay que decir a quién pasa el expediente. Se puede elegir a cualquier persona que trabaje la
 * etapa que sigue; si quien actúa también la trabaja, aparece como "yo" (sigo yo).
 */
export const EntregarA: React.FC<Props> = ({ modulo, etapa, destinatarioId, comentario, onDestinatario, onComentario, error }) => {
  const { user } = useAuth();
  const [opciones, setOpciones] = useState<{ id: string; dni: string; nombres: string }[] | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  useEffect(() => {
    UsuariosApi.opciones(modulo, 'EDITAR')
      .then(setOpciones)
      .catch((e) => setErrorCarga(e instanceof Error ? e.message : 'No se pudo cargar la lista de personas.'));
  }, [modulo]);

  if (errorCarga) return <Alert type="error">{errorCarga}</Alert>;
  if (!opciones) return <div className="py-[14px] text-center"><Spinner size={20} /></div>;
  if (opciones.length === 0) return <Alert type="warning">No hay ninguna persona activa que pueda trabajar {etapa}. Avisa al administrador del sistema.</Alert>;

  return (
    <div className="mt-[14px] pt-[14px] border-t border-border-subtle">
      <Select
        label={`Entregar el expediente a (${etapa}) *`}
        value={destinatarioId}
        onChange={(e) => onDestinatario(e.target.value)}
        error={error}
        helperText="Personas que pueden trabajar la etapa que sigue."
      >
        <option value="">Elige a la persona…</option>
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nombres}
            {o.dni === user?.dni ? ' (yo)' : ''}
          </option>
        ))}
      </Select>
      <Textarea label="Comentario (opcional)" rows={2} value={comentario} onChange={(e) => onComentario(e.target.value)} placeholder="Algo que deba saber quien lo recibe" />
    </div>
  );
};
