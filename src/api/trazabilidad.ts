import { apiClient } from './client';

export type EtapaCodigo = 'VALIDACION' | 'NOTIFICACION_NC' | 'INSTRUCCION' | 'RESOLUCION' | 'RECURSOS' | 'ACTO_FIRME' | 'COACTIVA' | 'CONCLUIDO';

export interface EtapaInfo {
  codigo: EtapaCodigo;
  etiqueta: string;
  detalle: string;
}

export interface FilaSeguimiento {
  expedienteId: string;
  numeroExpediente: string;
  administrado: string | null;
  direccion: string | null;
  creadoEn: string;
  etapa: EtapaInfo;
  enManosDe: { nombres: string; paraEtapa: string } | null;
}

export interface EventoLinea {
  fecha: string;
  tipo: string;
  titulo: string;
  detalle: string | null;
  actorNombres: string | null;
}

export interface LineaTiempo {
  expediente: { id: string; numeroExpediente: string };
  etapaActual: EtapaInfo;
  siguienteEtapa: { codigo: EtapaCodigo; etiqueta: string } | null;
  enManosDe: { usuarioId: string; nombres: string; derivadoPorId: string; derivadoPor: string; desde: string; comentario: string | null; paraEtapa: string } | null;
  eventos: EventoLinea[];
}

export interface DestinatariosDerivacion {
  etapaActual: EtapaCodigo;
  siguienteEtapa: EtapaCodigo | null;
  siguienteEtapaEtiqueta: string | null;
  destinatarios: { id: string; dni: string; nombres: string; cargo: string | null }[];
}

export interface DerivadoAMi {
  expedienteId: string;
  numeroExpediente: string;
  etapa: string;
  etapaEtiqueta: string;
  derivadoPor: string;
  comentario: string | null;
  fecha: string;
}

export interface PersonaActiva {
  id: string;
  dni: string;
  nombres: string;
  cargo: string | null;
  rolNombre: string;
}

export const TrazabilidadApi = {
  /** Todas las personas activas (a cualquiera se le puede entregar un expediente). */
  personas: () => apiClient<PersonaActiva[]>('/trazabilidad/personas'),
  listar: (busqueda?: string) =>
    apiClient<{ filas: FilaSeguimiento[]; limitado: boolean }>(`/trazabilidad/expedientes${busqueda?.trim() ? `?busqueda=${encodeURIComponent(busqueda.trim())}` : ''}`),
  obtener: (id: string) => apiClient<LineaTiempo>(`/trazabilidad/expedientes/${id}`),
  destinatarios: (id: string) => apiClient<DestinatariosDerivacion>(`/trazabilidad/expedientes/${id}/destinatarios`),
  derivar: (id: string, destinatarioId: string, comentario?: string) =>
    apiClient<{ ok: true }>(`/trazabilidad/expedientes/${id}/derivar`, { method: 'POST', body: JSON.stringify({ destinatarioId, comentario: comentario?.trim() || undefined }) }),
  /** Cambia quién trabaja el expediente sin cambiarlo de etapa. */
  reasignar: (id: string, destinatarioId: string, comentario?: string) =>
    apiClient<{ ok: true }>(`/trazabilidad/expedientes/${id}/reasignar`, { method: 'POST', body: JSON.stringify({ destinatarioId, comentario: comentario?.trim() || undefined }) }),
  /** Avisa que esta persona tiene abierto el expediente y devuelve quiénes más lo tienen abierto. */
  presencia: (id: string) => apiClient<{ otros: { usuarioId: string; nombres: string; haceSegundos: number }[] }>(`/trazabilidad/expedientes/${id}/presencia`, { method: 'POST' }),
  derivadosAMi: () => apiClient<DerivadoAMi[]>('/trazabilidad/derivados-a-mi'),
};
