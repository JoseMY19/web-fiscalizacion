import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, EmptyState, Modal, Spinner } from '../../components/common/Common';
import { Buscador, PageHeader, PanelTabla, SegmentedTabs, TABLA } from '../../components/common/PageKit';
import { CheckCircleIcon } from '../../components/icons/Icons';
import { DerivadoAMi, EtapaCodigo, FilaSeguimiento, TrazabilidadApi } from '../../api/trazabilidad';
import { formatearFecha, formatearFechaHora } from '../../lib/fechas';
import { SeguimientoPanel } from './SeguimientoPanel';
import { Paginado } from '../../components/common/Paginacion';

type Pestana = 'todos' | 'mios';

const ETAPAS: { codigo: EtapaCodigo | 'TODAS'; etiqueta: string }[] = [
  { codigo: 'TODAS', etiqueta: 'Todas las etapas' },
  { codigo: 'VALIDACION', etiqueta: 'Validación' },
  { codigo: 'NOTIFICACION_NC', etiqueta: 'Notificación de la NC' },
  { codigo: 'INSTRUCCION', etiqueta: 'Instrucción (IFI)' },
  { codigo: 'RESOLUCION', etiqueta: 'Resolución' },
  { codigo: 'RECURSOS', etiqueta: 'Recursos' },
  { codigo: 'ACTO_FIRME', etiqueta: 'Acto firme' },
  { codigo: 'COACTIVA', etiqueta: 'Ejecución coactiva' },
  { codigo: 'CONCLUIDO', etiqueta: 'Concluidos' },
];

const TONO: Record<EtapaCodigo, 'info' | 'warning' | 'success' | 'purple' | 'neutral'> = {
  VALIDACION: 'warning',
  NOTIFICACION_NC: 'info',
  INSTRUCCION: 'info',
  RESOLUCION: 'purple',
  RECURSOS: 'purple',
  ACTO_FIRME: 'info',
  COACTIVA: 'info',
  CONCLUIDO: 'success',
};

/** Registro general: todos los expedientes con la etapa en que están y en manos de quién; desde aquí se abre su seguimiento. */
export const SeguimientoView: React.FC = () => {
  const [pestana, setPestana] = useState<Pestana>('todos');
  const [filas, setFilas] = useState<FilaSeguimiento[] | null>(null);
  const [limitado, setLimitado] = useState(false);
  const [mios, setMios] = useState<DerivadoAMi[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [etapa, setEtapa] = useState<EtapaCodigo | 'TODAS'>('TODAS');
  const [abierto, setAbierto] = useState<{ id: string; numero: string } | null>(null);

  const cargar = useCallback(() => {
    setError(null);
    Promise.all([TrazabilidadApi.listar(), TrazabilidadApi.derivadosAMi()])
      .then(([lista, derivados]) => {
        setFilas(lista.filas);
        setLimitado(lista.limitado);
        setMios(derivados);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudo cargar el seguimiento.'));
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (filas ?? []).filter(
      (f) =>
        (etapa === 'TODAS' || f.etapa.codigo === etapa) &&
        (!q || f.numeroExpediente.toLowerCase().includes(q) || (f.administrado ?? '').toLowerCase().includes(q) || (f.enManosDe?.nombres ?? '').toLowerCase().includes(q)),
    );
  }, [filas, busqueda, etapa]);

  return (
    <div>
      <PageHeader
        etiqueta="Inicio"
        titulo="Seguimiento de expedientes"
        descripcion="En qué etapa está cada expediente y en manos de quién. Ábrelo para ver su línea de tiempo y derivarlo a la siguiente etapa."
      />

      {error && <Alert type="error">{error}</Alert>}

      <div className="mb-[16px]">
        <SegmentedTabs<Pestana>
          items={[
            { clave: 'todos', etiqueta: 'Todos los expedientes', contador: filas?.length },
            { clave: 'mios', etiqueta: 'Derivados a mí', contador: mios.length > 0 ? mios.length : undefined, tono: 'danger' },
          ]}
          activa={pestana}
          onChange={setPestana}
        />
      </div>

      {!filas ? (
        <div className="py-[56px] text-center">
          <Spinner size={32} />
        </div>
      ) : pestana === 'mios' ? (
        <PanelTabla>
          {mios.length === 0 ? (
            <EmptyState icon={<CheckCircleIcon size={40} color="var(--color-success)" />} title="Nada derivado a ti" description="Cuando alguien te derive un expediente, aparecerá aquí." />
          ) : (
            <div className="overflow-x-auto">
              <Paginado items={mios}>
                {(enPagina) => (
                  <table className={TABLA.tabla}>
                <thead>
                  <tr className={TABLA.encabezado}>
                    <th className={TABLA.th}>Expediente</th>
                    <th className={TABLA.th}>Para la etapa</th>
                    <th className={TABLA.th}>Te lo derivó</th>
                    <th className={TABLA.th}>Cuándo</th>
                  </tr>
                </thead>
                <tbody>
                  {enPagina.map((m) => (
                    <tr key={m.expedienteId} className={`${TABLA.fila} cursor-pointer`} onClick={() => setAbierto({ id: m.expedienteId, numero: m.numeroExpediente })}>
                      <td className={TABLA.td}>
                        <div className="text-[14px] font-bold text-midnight-900">{m.numeroExpediente}</div>
                        {m.comentario && <div className="text-[12px] text-text-muted">“{m.comentario}”</div>}
                      </td>
                      <td className={TABLA.td}>{m.etapaEtiqueta}</td>
                      <td className={TABLA.td}>{m.derivadoPor}</td>
                      <td className={TABLA.td}>{formatearFechaHora(m.fecha)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
                )}
              </Paginado>
            </div>
          )}
        </PanelTabla>
      ) : (
        <PanelTabla
          barra={
            <>
              <div className="flex items-center gap-[10px] flex-wrap">
                <Buscador value={busqueda} onChange={setBusqueda} placeholder="N° de expediente, administrado o responsable" />
                <select
                  value={etapa}
                  onChange={(e) => setEtapa(e.target.value as EtapaCodigo | 'TODAS')}
                  className="h-[38px] px-[10px] text-[13px] rounded-sm border border-border bg-white text-text-main"
                  aria-label="Filtrar por etapa"
                >
                  {ETAPAS.map((x) => (
                    <option key={x.codigo} value={x.codigo}>
                      {x.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-[12.5px] text-text-muted">{visibles.length} expediente{visibles.length === 1 ? '' : 's'}</span>
            </>
          }
        >
          {visibles.length === 0 ? (
            <EmptyState title="Sin resultados" description="No hay expedientes con esos filtros." />
          ) : (
            <div className="overflow-x-auto">
              <Paginado items={visibles}>
                {(enPagina) => (
                  <table className={TABLA.tabla}>
                <thead>
                  <tr className={TABLA.encabezado}>
                    <th className={TABLA.th}>Expediente</th>
                    <th className={TABLA.th}>Etapa</th>
                    <th className={TABLA.th}>En manos de</th>
                    <th className={TABLA.th}>Creado</th>
                  </tr>
                </thead>
                <tbody>
                  {enPagina.map((f) => (
                    <tr key={f.expedienteId} className={`${TABLA.fila} cursor-pointer`} onClick={() => setAbierto({ id: f.expedienteId, numero: f.numeroExpediente })}>
                      <td className={TABLA.td}>
                        <div className="text-[14px] font-bold text-midnight-900">{f.numeroExpediente}</div>
                        {f.administrado && <div className="text-[12px] text-text-muted">{f.administrado}</div>}
                      </td>
                      <td className={TABLA.td}>
                        <Badge variant={TONO[f.etapa.codigo]}>{f.etapa.etiqueta}</Badge>
                        <div className="text-[12px] text-text-muted mt-[4px] max-w-[320px]">{f.etapa.detalle}</div>
                      </td>
                      <td className={TABLA.td}>
                        {f.enManosDe ? (
                          <>
                            <div className="text-[13px] font-semibold text-text-main">{f.enManosDe.nombres}</div>
                            <div className="text-[12px] text-text-muted">para {f.enManosDe.paraEtapa}</div>
                          </>
                        ) : (
                          <span className="text-text-light">—</span>
                        )}
                      </td>
                      <td className={`${TABLA.td} text-text-secondary`}>{formatearFecha(f.creadoEn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
                )}
              </Paginado>
            </div>
          )}
          {limitado && <p className="text-[12px] text-text-muted p-[14px] m-0">Se muestran los 500 expedientes más recientes. Usa el buscador para encontrar uno anterior.</p>}
        </PanelTabla>
      )}

      {abierto && (
        <Modal isOpen onClose={() => setAbierto(null)} title={`Seguimiento — ${abierto.numero}`} maxWidth="760px">
          <SeguimientoPanel expedienteId={abierto.id} onCambio={cargar} />
        </Modal>
      )}
    </div>
  );
};
