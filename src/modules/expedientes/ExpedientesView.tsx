import React, { useEffect, useState } from 'react';
import {
  ExpedientesApi,
  ExpedienteItem,
} from '../../api';
import { ExpedientesObservadosApi, ExpedienteObservadoItem } from '../../api/expedientesObservados';
import { Button, Input, Modal, Textarea, Alert } from '../../components/common/Common';
import { Buscador, PageHeader, PanelTabla, SegmentedTabs, TABLA } from '../../components/common/PageKit';
import { TodoAlDia } from '../../components/common/TodoAlDia';
import { EsqueletoTarjetas } from '../../components/common/EsqueletoTarjetas';
import { useConfirm } from '../../context/ConfirmContext';
import { ChecklistValidacionApi } from '../../api';
import { RefreshCwIcon, PlusIcon } from '../../components/icons/Icons';
import { ExpedienteDetallePanel } from './ExpedienteDetallePanel';
import { socket } from '../../lib/socket';
import { TarjetaObservada, TarjetaPorValidar } from './TarjetasBandeja';
import { NuevaActaWizard } from '../nueva-acta/NuevaActaWizard';
import { EditarActa } from '../nueva-acta/EditarActa';
import { ActaAnulada, DigitalizacionApi } from '../../api/digitalizacion';
import { useAuth } from '../../context/AuthContext';
import { tieneAccion } from '../../lib/permisos';
import { formatearFecha, formatearFechaHora } from '../../lib/fechas';

import { Paginado } from '../../components/common/Paginacion';
import { EntregarA } from '../../components/common/EntregarA';
type Pestana = 'validar' | 'observadas' | 'digitalizar' | 'anuladas';

/** Expediente abierto en el panel de detalle; `decidir` = viene de la bandeja y se puede aprobar u observar desde ahí. */
interface DetalleAbierto {
  intervencionId: string;
  expedienteId: string;
  numeroExpediente: string;
  decidir: boolean;
}

export const ExpedientesView: React.FC = () => {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState<Pestana>('validar');
  const [expedientes, setExpedientes] = useState<ExpedienteItem[]>([]);
  const [observadas, setObservadas] = useState<ExpedienteObservadoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Panel de detalle (expediente completo)
  const [detalle, setDetalle] = useState<DetalleAbierto | null>(null);

  // Corregir un acta digitalizada en el mismo lugar (sin observarla) y anular actas (no se borran: quedan como registro).
  const { user } = useAuth();
  const puedeAnular = tieneAccion(user?.permisos, 'ANULAR_ACTAS');
  const [editando, setEditando] = useState<{ intervencionId: string; numero?: string } | null>(null);
  const [anularModal, setAnularModal] = useState<{ intervencionId: string; numero?: string } | null>(null);
  const [anularMotivo, setAnularMotivo] = useState('');
  const [anularReemplazo, setAnularReemplazo] = useState('');
  const [anuladas, setAnuladas] = useState<ActaAnulada[] | null>(null);

  const cargarAnuladas = () => {
    DigitalizacionApi.listarAnuladas()
      .then(setAnuladas)
      .catch((err) => setMessage({ type: 'error', text: err instanceof Error ? err.message : 'No se pudieron cargar las actas anuladas.' }));
  };

  const confirmarAnulacion = async () => {
    if (!anularModal) return;
    if (anularMotivo.trim().length < 10) {
      setMessage({ type: 'error', text: 'Explica por qué se anula el acta (mínimo 10 caracteres).' });
      return;
    }
    setActionLoading(true);
    try {
      await DigitalizacionApi.anular(anularModal.intervencionId, anularMotivo.trim(), anularReemplazo);
      setMessage({ type: 'success', text: `Acta${anularModal.numero ? ` del expediente ${anularModal.numero}` : ''} anulada: queda como registro.` });
      setAnularModal(null);
      setAnularMotivo('');
      setAnularReemplazo('');
      setDetalle(null);
      cargar();
      if (puedeAnular) cargarAnuladas();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'No se pudo anular el acta.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Modal de Observación (SP2)
  const [observarModal, setObservarModal] = useState<{ isOpen: boolean; id: string; numero: string }>({
    isOpen: false,
    id: '',
    numero: '',
  });
  const [observacionesTexto, setObservacionesTexto] = useState('');

  // Al aprobar hay que decir a quién pasa el expediente (Instrucción). Se pide en un diálogo y se espera su respuesta.
  const [entrega, setEntrega] = useState<{ numero: string; resolver: (v: { destinatarioId: string; comentario: string } | null) => void } | null>(null);
  const [entregaDestinatario, setEntregaDestinatario] = useState('');
  const [entregaComentario, setEntregaComentario] = useState('');
  const [entregaError, setEntregaError] = useState<string | undefined>(undefined);
  const pedirEntrega = (numero: string) =>
    new Promise<{ destinatarioId: string; comentario: string } | null>((resolver) => {
      setEntregaDestinatario('');
      setEntregaComentario('');
      setEntregaError(undefined);
      setEntrega({ numero, resolver });
    });
  const cerrarEntrega = (valor: { destinatarioId: string; comentario: string } | null) => {
    entrega?.resolver(valor);
    setEntrega(null);
  };

  const cargar = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const [pendientesData, observadasData] = await Promise.allSettled([
        ExpedientesApi.getPendientes(),
        ExpedientesObservadosApi.listar(),
      ]);

      if (pendientesData.status === 'fulfilled') {
        setExpedientes(Array.isArray(pendientesData.value) ? pendientesData.value : []);
      }
      if (observadasData.status === 'fulfilled') {
        setObservadas(Array.isArray(observadasData.value) ? observadasData.value : []);
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error al cargar expedientes.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
    socket.on('expediente:nuevo', cargar);
    return () => {
      socket.off('expediente:nuevo', cargar);
    };
  }, []);

  /** true si se aprobó (el panel de detalle se cierra); false si se canceló o falló. */
  const handleAprobar = async (id: string, numero: string): Promise<boolean> => {
    // Validación = revisar que esté completo: avisar qué falta antes de aprobar.
    const checklist = await ChecklistValidacionApi.obtener(id).catch(() => null);
    const faltan = checklist?.items.filter((x) => !x.ok && x.obligatorio) ?? [];
    const ok = await confirm(
      faltan.length > 0
        ? {
            title: 'Expediente incompleto',
            message: `Al expediente ${numero} le falta: ${faltan.map((x) => x.etiqueta).join('; ')}. Puedes completarlo aquí con "Corregir" o en el checklist del detalle. ¿Aprobar igual?`,
            confirmLabel: 'Aprobar igual',
            variant: 'danger',
          }
        : { message: `¿Confirmas la aprobación del expediente ${numero}? Pasará a la fase de Instrucción (SP4).` },
    );
    if (!ok) return false;
    const destino = await pedirEntrega(numero);
    if (!destino) return false;
    setActionLoading(true);
    try {
      await ExpedientesApi.aprobar(id, destino.destinatarioId, destino.comentario);
      setMessage({ type: 'success', text: `Expediente ${numero} aprobado exitosamente.` });
      cargar();
      return true;
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'No se pudo aprobar el expediente.' });
      return false;
    } finally {
      setActionLoading(false);
    }
  };

  const handleObservarSubmit = async () => {
    if (!observacionesTexto.trim()) {
      setMessage({ type: 'error', text: 'Debes ingresar el motivo de la observación.' });
      return;
    }
    setActionLoading(true);
    try {
      await ExpedientesApi.observar(observarModal.id, observacionesTexto.trim());
      setMessage({ type: 'success', text: `Expediente ${observarModal.numero} marcado como observado. Derivado a subsanación.` });
      setObservarModal({ isOpen: false, id: '', numero: '' });
      setObservacionesTexto('');
      setDetalle(null);
      cargar();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'No se pudo observar el expediente.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleIngresoFisico = async (id: string, numero: string) => {
    setActionLoading(true);
    try {
      await ExpedientesApi.registrarIngresoFisico(id);
      setMessage({ type: 'success', text: `Ingreso físico de actas registrado para el expediente ${numero}.` });
      cargar();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'No se pudo registrar el ingreso físico.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReenviarValidacion = async (obs: ExpedienteObservadoItem) => {
    const ok = await confirm({
      message: `¿Confirmas el envío del expediente ${obs.numeroExpediente} a validación? Los cambios registrados quedarán trazables.`,
    });
    if (!ok) return;
    setActionLoading(true);
    try {
      await ExpedientesObservadosApi.reenviarValidacion(obs.id);
      setMessage({ type: 'success', text: `Expediente ${obs.numeroExpediente} reenviado a validación.` });
      cargar();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'No se pudo reenviar el expediente.' });
    } finally {
      setActionLoading(false);
    }
  };

  const filteredExpedientes = expedientes.filter(
    (e) =>
      e.numeroExpediente?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.fiscalizadorNombre?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const digitalizando = activeTab === 'digitalizar';

  return (
    <div>
      <PageHeader
        etiqueta="Procedimiento sancionador · Paso 2"
        titulo="Validación de Expedientes"
        descripcion="Revisa que cada expediente de campo esté completo antes de pasar a Instrucción."
        acciones={
          <>
            <Button variant="secondary" icon={<RefreshCwIcon size={14} />} loading={loading} onClick={cargar}>
              Actualizar
            </Button>
            {!digitalizando && (
              <Button variant="primary" icon={<PlusIcon size={15} />} onClick={() => setActiveTab('digitalizar')}>
                Nueva acta
              </Button>
            )}
          </>
        }
      />

      {message && <Alert type={message.type}>{message.text}</Alert>}

      {editando ? (
        <EditarActa
          intervencionId={editando.intervencionId}
          numeroExpediente={editando.numero}
          onCancelar={() => setEditando(null)}
          onGuardado={(texto) => {
            setMessage({ type: 'success', text: texto });
            setEditando(null);
            cargar();
          }}
        />
      ) : digitalizando ? (
        <NuevaActaWizard
          onCancelar={() => setActiveTab('validar')}
          onRegistrado={(texto) => {
            setMessage({ type: 'success', text: texto });
            setActiveTab('validar');
            cargar();
          }}
        />
      ) : (
        <div className="flex flex-col gap-[16px]">
          {/* Pestañas de la bandeja, con su contador */}
          <div className="animate-aparecer [animation-delay:80ms]">
            <SegmentedTabs<Pestana>
              items={[
                { clave: 'validar', etiqueta: 'Por validar', contador: loading ? undefined : expedientes.length },
                // "Observadas" solo aparece si hay alguna (las actas digitalizadas se corrigen en el mismo lugar, no se observan).
                ...(observadas.length > 0 || activeTab === 'observadas'
                  ? [{ clave: 'observadas' as Pestana, etiqueta: 'Observadas', contador: observadas.length > 0 ? observadas.length : undefined, tono: 'danger' as const }]
                  : []),
                ...(puedeAnular ? [{ clave: 'anuladas' as Pestana, etiqueta: 'Anuladas', contador: anuladas ? anuladas.length : undefined }] : []),
              ]}
              activa={activeTab}
              onChange={(p) => {
                setActiveTab(p);
                if (p === 'anuladas') cargarAnuladas();
              }}
            />
          </div>

          {/* Qué se está viendo y búsqueda */}
          <div className="flex items-center justify-between gap-[12px] flex-wrap py-[12px] px-[16px] rounded-lg bg-bg-card border border-border shadow-xs animate-aparecer [animation-delay:150ms]">
            <p key={activeTab} className="text-[13px] text-text-muted m-0 animate-aparecer [animation-duration:300ms]">
              {activeTab === 'anuladas' ? (
                <>
                  <span className="font-bold text-text-main">Anuladas:</span> actas que se anularon. No se borran: quedan como registro, con su motivo.
                </>
              ) : activeTab === 'observadas' ? (
                <>
                  <span className="font-bold text-text-main">Observadas:</span> corrige los datos y envíalas de nuevo a validación.
                </>
              ) : (
                <>
                  <span className="font-bold text-text-main">Por validar:</span> revisa el expediente completo y apruébalo. Si un acta digitalizada tiene un error, edítala ahí mismo; solo las del celular se observan.
                </>
              )}
            </p>
            {activeTab === 'validar' && <Buscador value={searchTerm} onChange={setSearchTerm} placeholder="Buscar por N° de expediente o fiscalizador" />}
          </div>

          {/* ACTAS ANULADAS (solo quien puede anular) */}
          {activeTab === 'anuladas' &&
            (!anuladas ? (
              <EsqueletoTarjetas />
            ) : anuladas.length === 0 ? (
              <TodoAlDia titulo="Ninguna acta anulada" descripcion="Cuando se anule un acta, aparecerá aquí con su motivo." />
            ) : (
              <PanelTabla>
                <Paginado items={anuladas}>
                  {(enPagina) => (
                    <div className="overflow-x-auto">
                      <table className={TABLA.tabla}>
                        <thead>
                          <tr className={TABLA.encabezado}>
                            <th className={TABLA.th}>Acta</th>
                            <th className={TABLA.th}>Motivo</th>
                            <th className={TABLA.th}>Anulada</th>
                            <th className={TABLA.th}>Reemplazada por</th>
                          </tr>
                        </thead>
                        <tbody>
                          {enPagina.map((a) => (
                            <tr key={a.intervencionId} className={TABLA.fila}>
                              <td className={TABLA.td}>
                                <div className="text-[14px] font-bold text-midnight-900">{a.numeroExpediente ?? a.correlativos.join(', ') ?? '—'}</div>
                                <div className="text-[12px] text-text-muted">
                                  {a.administrado ?? 'Administrado no identificado'} · acta del {formatearFecha(a.fechaActa)} · {a.fiscalizador}
                                </div>
                              </td>
                              <td className={`${TABLA.td} text-text-secondary`}>{a.motivo}</td>
                              <td className={`${TABLA.td} text-text-secondary`}>
                                {formatearFechaHora(a.anuladaEn)}
                                {a.anuladaPor && <div className="text-[12px] text-text-muted">{a.anuladaPor}</div>}
                              </td>
                              <td className={`${TABLA.td} text-text-secondary`}>{a.reemplazadaPor ?? '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Paginado>
              </PanelTabla>
            ))}

          {/* BANDEJA DE VALIDACIÓN */}
          {activeTab === 'validar' &&
            (loading ? (
              <EsqueletoTarjetas />
            ) : filteredExpedientes.length === 0 ? (
              <div className="rounded-lg bg-bg-card border border-dashed border-border-dark py-[24px] flex items-center justify-center min-h-[max(280px,calc(100vh-390px))]">
                <TodoAlDia
                  titulo={searchTerm ? 'Sin resultados' : 'Bandeja al día'}
                  descripcion={
                    searchTerm
                      ? 'Ningún expediente coincide con este filtro.'
                      : 'No hay expedientes pendientes de validación en este momento.'
                  }
                />
              </div>
            ) : (
              <div className="flex flex-col gap-[12px]">
                <Paginado items={filteredExpedientes}>{(enPagina) => <>{enPagina.map((exp, i) => (
                  <TarjetaPorValidar
                    key={exp.id}
                    expediente={exp}
                    indice={i}
                    onRevisar={() =>
                      setDetalle({ intervencionId: exp.intervencionId, expedienteId: exp.id, numeroExpediente: exp.numeroExpediente, decidir: true })
                    }
                    acciones={[
                      { etiqueta: 'Aprobar', tono: 'ok', deshabilitada: actionLoading, onClick: () => handleAprobar(exp.id, exp.numeroExpediente) },
                      {
                        etiqueta: 'Observar',
                        tono: 'peligro',
                        deshabilitada: actionLoading,
                        onClick: () => setObservarModal({ isOpen: true, id: exp.id, numero: exp.numeroExpediente }),
                      },
                      ...(!exp.fechaIngresoFisico
                        ? [{ etiqueta: 'Registrar ingreso físico', deshabilitada: actionLoading, onClick: () => handleIngresoFisico(exp.id, exp.numeroExpediente) }]
                        : []),
                    ]}
                  />
                ))}</>}</Paginado>
              </div>
            ))}

          {/* EXPEDIENTES OBSERVADOS */}
          {activeTab === 'observadas' &&
            (observadas.length === 0 ? (
              <div className="rounded-lg bg-bg-card border border-dashed border-border-dark py-[24px] flex items-center justify-center min-h-[max(280px,calc(100vh-390px))]">
                <TodoAlDia titulo="Sin expedientes observados" descripcion="No hay expedientes observados pendientes de corrección." />
              </div>
            ) : (
              <div className="flex flex-col gap-[12px]">
                <Paginado items={observadas}>{(enPagina) => <>{enPagina.map((obs, i) => (
                  <TarjetaObservada
                    key={obs.id}
                    observada={obs}
                    indice={i}
                    onRevisar={() => setDetalle({ intervencionId: obs.intervencionId, expedienteId: obs.id, numeroExpediente: obs.numeroExpediente, decidir: false })}
                    onCorregido={cargar}
                    acciones={[{ etiqueta: 'Enviar a validación', deshabilitada: actionLoading, onClick: () => handleReenviarValidacion(obs) }]}
                  />
                ))}</>}</Paginado>
              </div>
            ))}
        </div>
      )}

      {/* Anular un acta: no se borra, queda como registro */}
      <Modal
        isOpen={!!anularModal}
        onClose={() => setAnularModal(null)}
        title={`Anular el acta${anularModal?.numero ? ` · ${anularModal.numero}` : ''}`}
        maxWidth="520px"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAnularModal(null)} disabled={actionLoading}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={confirmarAnulacion} loading={actionLoading}>
              Anular acta
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-text-secondary mt-0">El acta no se borra: queda como registro con su motivo, y sale de las bandejas. Solo quienes pueden anular la ven.</p>
        <Textarea label="Motivo *" rows={3} value={anularMotivo} onChange={(e) => setAnularMotivo(e.target.value)} placeholder="Ej. Se registró dos veces / se reemplaza por otra acta" />
        <Input label="Reemplazada por (opcional)" value={anularReemplazo} onChange={(e) => setAnularReemplazo(e.target.value)} placeholder="N° del acta que la reemplaza" />
      </Modal>

      {/* Al aprobar: a quién pasa el expediente (Instrucción) */}
      <Modal
        isOpen={!!entrega}
        onClose={() => cerrarEntrega(null)}
        title={`Aprobar ${entrega?.numero ?? ''} y pasarlo a Instrucción`}
        maxWidth="520px"
        footer={
          <>
            <Button variant="secondary" onClick={() => cerrarEntrega(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!entregaDestinatario) return setEntregaError('Elige a quién se entrega el expediente.');
                cerrarEntrega({ destinatarioId: entregaDestinatario, comentario: entregaComentario });
              }}
            >
              Aprobar y entregar
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-text-secondary mt-0 mb-0">Al aprobar, el expediente pasa a la elaboración del IFI. Dile a quién se lo entregas.</p>
        {entrega && (
          <EntregarA
            etapa="Instrucción (IFI)"
            destinatarioId={entregaDestinatario}
            comentario={entregaComentario}
            onDestinatario={(v) => {
              setEntregaDestinatario(v);
              setEntregaError(undefined);
            }}
            onComentario={setEntregaComentario}
            error={entregaError}
          />
        )}
      </Modal>

      {/* Modal para Observar (SP2) */}
      <Modal
        isOpen={observarModal.isOpen}
        onClose={() => setObservarModal({ isOpen: false, id: '', numero: '' })}
        title={`Observar Expediente: ${observarModal.numero}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setObservarModal({ isOpen: false, id: '', numero: '' })}>
              Cancelar
            </Button>
            <Button variant="danger" loading={actionLoading} onClick={handleObservarSubmit}>
              Confirmar Observación
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-text-secondary mb-[14px]">
          Indique de forma motivada los defectos formales o materiales subsanables del acta de fiscalización:
        </p>
        <Textarea
          label="Detalle de Observaciones (Requerido)"
          placeholder="Ej. Falta firma de testigo, error en numeración de predio o datos incompletos..."
          value={observacionesTexto}
          onChange={(e) => setObservacionesTexto(e.target.value)}
          rows={4}
        />
      </Modal>

      {/* Panel de detalle: el expediente completo, con la decisión de validar a la mano */}
      <ExpedienteDetallePanel
        abierto={detalle !== null}
        onClose={() => setDetalle(null)}
        intervencionId={detalle?.intervencionId ?? null}
        numeroExpediente={detalle?.numeroExpediente}
        expedienteId={detalle?.expedienteId}
        onEditar={(id) => {
          setEditando({ intervencionId: id, numero: detalle?.numeroExpediente });
          setDetalle(null);
        }}
        onAnular={puedeAnular ? (id) => setAnularModal({ intervencionId: id, numero: detalle?.numeroExpediente }) : undefined}
        pie={(datos) =>
          detalle?.decidir ? (
            <>
              {/* Las actas digitalizadas se corrigen con "Editar acta"; solo las que vienen del celular se observan. */}
              {!datos?.digitalizada && (
                <Button
                  variant="outline"
                  disabled={actionLoading}
                  onClick={() => setObservarModal({ isOpen: true, id: detalle.expedienteId, numero: detalle.numeroExpediente })}
                  className="border-danger! text-danger! hover:bg-danger-bg!"
                >
                  Observar
                </Button>
              )}
              <Button
                variant="success"
                loading={actionLoading}
                onClick={async () => {
                  if (await handleAprobar(detalle.expedienteId, detalle.numeroExpediente)) setDetalle(null);
                }}
              >
                Aprobar expediente
              </Button>
            </>
          ) : undefined
        }
      />
    </div>
  );
};
