import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Modal, Spinner } from '../../components/common/Common';
import { EntregarA } from '../../components/common/EntregarA';
import { DestinatariosDerivacion, EventoLinea, LineaTiempo, TrazabilidadApi } from '../../api/trazabilidad';
import { useAuth } from '../../context/AuthContext';
import { formatearFechaHora } from '../../lib/fechas';
import { cn } from '../../lib/cn';

const PRESENCIA_CADA_MS = 30_000;

const esAdelanto = (e: EventoLinea) => e.tipo === 'PLAZO_ADELANTADO';

const Evento: React.FC<{ e: EventoLinea; ultimo: boolean }> = ({ e, ultimo }) => (
  <li className="relative pl-[26px] pb-[16px]">
    {!ultimo && <span aria-hidden className="absolute left-[5px] top-[14px] bottom-0 w-[2px] bg-border" />}
    <span aria-hidden className={cn('absolute left-0 top-[4px] w-[12px] h-[12px] rounded-full border-2 bg-white', esAdelanto(e) ? 'border-warning' : e.tipo === 'DERIVADO' || e.tipo === 'REASIGNADO' ? 'border-blue-600' : 'border-primary-600')} />
    <div className="text-[11.5px] text-text-muted">{formatearFechaHora(e.fecha)}</div>
    <div className={cn('text-[13.5px] font-semibold', esAdelanto(e) ? 'text-[#b45309]' : 'text-text-main')}>{e.titulo}</div>
    {e.detalle && <div className="text-[12.5px] text-text-secondary">{e.detalle}</div>}
    {e.actorNombres && <div className="text-[12px] text-text-muted">{e.actorNombres}</div>}
  </li>
);

/**
 * Seguimiento de un expediente: en qué etapa está, en manos de quién, quién más lo tiene abierto, la línea de tiempo y
 * el botón para derivarlo a la siguiente etapa.
 */
export const SeguimientoPanel: React.FC<{ expedienteId: string; onCambio?: () => void }> = ({ expedienteId, onCambio }) => {
  const [datos, setDatos] = useState<LineaTiempo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [otros, setOtros] = useState<{ usuarioId: string; nombres: string; haceSegundos: number }[]>([]);
  const { user } = useAuth();
  const [derivando, setDerivando] = useState<DestinatariosDerivacion | null>(null);
  const [reasignando, setReasignando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargar = useCallback(() => {
    TrazabilidadApi.obtener(expedienteId)
      .then((d) => {
        setDatos(d);
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudo cargar el seguimiento.'));
  }, [expedienteId]);

  useEffect(() => {
    setDatos(null);
    cargar();
  }, [cargar]);

  // Aviso de quién más lo tiene abierto: se renueva mientras esta pantalla está abierta. No bloquea a nadie.
  useEffect(() => {
    let vigente = true;
    const avisar = () =>
      TrazabilidadApi.presencia(expedienteId)
        .then((r) => vigente && setOtros(r.otros))
        .catch(() => undefined);
    avisar();
    const t = setInterval(avisar, PRESENCIA_CADA_MS);
    return () => {
      vigente = false;
      clearInterval(t);
    };
  }, [expedienteId]);

  const abrirDerivar = async () => {
    setError(null);
    try {
      setDerivando(await TrazabilidadApi.destinatarios(expedienteId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo preparar la derivación.');
    }
  };

  // Reasigna quien lo tiene, quien se lo asignó o el administrador; si no hay nadie asignado, cualquiera que trabaje la etapa.
  const puedeReasignar = !datos?.enManosDe || datos.enManosDe.usuarioId === user?.id || datos.enManosDe.derivadoPorId === user?.id || user?.rol === 'ADMIN';
  const asignadoAOtro = !!datos?.enManosDe && datos.enManosDe.usuarioId !== user?.id;

  if (!datos) {
    return error ? <Alert type="error">{error}</Alert> : <div className="py-[30px] text-center"><Spinner size={24} /></div>;
  }

  return (
    <div>
      {error && <Alert type="error">{error}</Alert>}
      {mensaje && <Alert type="success">{mensaje}</Alert>}
      {asignadoAOtro && datos.enManosDe && (
        <Alert type="info">
          Este expediente está asignado a <strong>{datos.enManosDe.nombres}</strong>. Coordina con esa persona antes de editarlo.
        </Alert>
      )}
      {otros.length > 0 && (
        <Alert type="warning">
          <strong>{otros.map((o) => o.nombres).join(', ')}</strong> {otros.length === 1 ? 'tiene' : 'tienen'} abierto este expediente ahora. Coordina con {otros.length === 1 ? 'esa persona' : 'ellas'} antes de
          editar.
        </Alert>
      )}

      <div className="flex gap-[16px] flex-wrap mb-[18px]">
        <div className="flex-1 min-w-[220px] border border-border rounded-md p-[14px] bg-white">
          <div className="text-[11px] font-bold uppercase tracking-[0.6px] text-text-muted mb-[6px]">Etapa actual</div>
          <Badge variant="info" size="md">{datos.etapaActual.etiqueta}</Badge>
          <div className="text-[12.5px] text-text-secondary mt-[6px]">{datos.etapaActual.detalle}</div>
        </div>
        <div className="flex-1 min-w-[220px] border border-border rounded-md p-[14px] bg-white">
          <div className="text-[11px] font-bold uppercase tracking-[0.6px] text-text-muted mb-[6px]">En manos de</div>
          {datos.enManosDe ? (
            <>
              <div className="text-[14px] font-bold text-text-main">{datos.enManosDe.nombres}</div>
              <div className="text-[12.5px] text-text-secondary">
                Derivado por {datos.enManosDe.derivadoPor} el {formatearFechaHora(datos.enManosDe.desde)} para <em>{datos.enManosDe.paraEtapa}</em>
              </div>
              {datos.enManosDe.comentario && <div className="text-[12.5px] text-text-muted mt-[4px]">“{datos.enManosDe.comentario}”</div>}
            </>
          ) : (
            <div className="text-[13px] text-text-muted">Todavía no se derivó a nadie en esta etapa.</div>
          )}
          {puedeReasignar && (
            <button type="button" onClick={() => setReasignando(true)} className="mt-[8px] p-0 bg-transparent border-0 cursor-pointer text-[12.5px] font-semibold text-primary-600 hover:underline">
              {datos.enManosDe ? 'Reasignar a otra persona' : 'Asignar a una persona'}
            </button>
          )}
        </div>
      </div>

      {datos.siguienteEtapa && (
        <div className="mb-[22px]">
          <Button variant="primary" onClick={abrirDerivar}>
            Derivar a {datos.siguienteEtapa.etiqueta}
          </Button>
          <span className="text-[12px] text-text-muted ml-[10px]">Eliges a quién se lo entregas.</span>
        </div>
      )}

      <h4 className="text-[13px] font-bold uppercase tracking-[0.5px] text-text-muted mb-[12px]">Línea de tiempo</h4>
      {datos.eventos.length === 0 ? (
        <p className="text-[13px] text-text-muted">Todavía no hay hechos registrados.</p>
      ) : (
        <ol className="list-none p-0 m-0">
          {datos.eventos.map((e, i) => (
            <Evento key={`${e.tipo}-${e.fecha}-${i}`} e={e} ultimo={i === datos.eventos.length - 1} />
          ))}
        </ol>
      )}

      {reasignando && (
        <ReasignarModal
          expedienteId={expedienteId}
          etapa={datos.etapaActual.etiqueta}
          onCerrar={() => setReasignando(false)}
          onReasignado={(nombre) => {
            setReasignando(false);
            setMensaje(`Expediente asignado a ${nombre}.`);
            cargar();
            onCambio?.();
          }}
        />
      )}

      {derivando && (
        <DerivarModal
          expedienteId={expedienteId}
          info={derivando}
          onCerrar={() => setDerivando(null)}
          onDerivado={(nombre) => {
            setDerivando(null);
            setMensaje(`Expediente derivado a ${nombre}.`);
            cargar();
            onCambio?.();
          }}
        />
      )}
    </div>
  );
};

const ReasignarModal: React.FC<{ expedienteId: string; etapa: string; onCerrar: () => void; onReasignado: (nombre: string) => void }> = ({ expedienteId, etapa, onCerrar, onReasignado }) => {
  const [destinatarioId, setDestinatarioId] = useState('');
  const [comentario, setComentario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nombres, setNombres] = useState<Record<string, string>>({});

  useEffect(() => {
    TrazabilidadApi.personas()
      .then((p) => setNombres(Object.fromEntries(p.map((x) => [x.id, x.nombres]))))
      .catch(() => undefined);
  }, []);

  const guardar = async () => {
    if (!destinatarioId) return setError('Elige a quién se lo asignas.');
    setGuardando(true);
    setError(null);
    try {
      await TrazabilidadApi.reasignar(expedienteId, destinatarioId, comentario);
      onReasignado(nombres[destinatarioId] ?? 'la persona elegida');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo asignar.');
      setGuardando(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onCerrar}
      title="Asignar el expediente a otra persona"
      maxWidth="520px"
      footer={
        <>
          <Button variant="secondary" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={guardar} loading={guardando}>
            Asignar
          </Button>
        </>
      }
    >
      <p className="text-[13px] text-text-secondary mt-0">Sigue en la misma etapa; solo cambia quién lo trabaja. Desde ese momento solo esa persona lo verá en su bandeja. Queda constancia en la línea de tiempo.</p>
      {error && <Alert type="error">{error}</Alert>}
      <EntregarA etapa={etapa} destinatarioId={destinatarioId} comentario={comentario} onDestinatario={setDestinatarioId} onComentario={setComentario} />
    </Modal>
  );
};

const DerivarModal: React.FC<{ expedienteId: string; info: DestinatariosDerivacion; onCerrar: () => void; onDerivado: (nombre: string) => void }> = ({
  expedienteId,
  info,
  onCerrar,
  onDerivado,
}) => {
  const [destinatarioId, setDestinatarioId] = useState('');
  const [comentario, setComentario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const guardar = async () => {
    if (!destinatarioId) return setError('Elige a quién se lo derivas.');
    setGuardando(true);
    setError(null);
    try {
      await TrazabilidadApi.derivar(expedienteId, destinatarioId, comentario);
      onDerivado(info.destinatarios.find((d) => d.id === destinatarioId)?.nombres ?? 'la persona elegida');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo derivar.');
      setGuardando(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onCerrar}
      title={`Derivar a ${info.siguienteEtapaEtiqueta ?? 'la siguiente etapa'}`}
      maxWidth="520px"
      footer={
        <>
          <Button variant="secondary" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={guardar} loading={guardando}>
            Derivar
          </Button>
        </>
      }
    >
      {error && <Alert type="error">{error}</Alert>}
      <EntregarA etapa={info.siguienteEtapaEtiqueta ?? 'la siguiente etapa'} destinatarioId={destinatarioId} comentario={comentario} onDestinatario={setDestinatarioId} onComentario={setComentario} />
    </Modal>
  );
};
