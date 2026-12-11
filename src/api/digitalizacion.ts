import { apiClient, BASE_URL, getToken } from './client';
import { VistaNoDisponibleError } from './vistaPreviaDocumentos';

export type OrigenActa = 'DENUNCIA' | 'INOPINADA' | 'ORDEN_SUPERIOR' | 'DOC_EXTERNO' | 'OTROS';
export type BaseCalculo = 'UIT_FIJO' | 'VALOR_OBRA' | 'POR_VOLUMEN' | 'OTROS';

export interface EscalaCuis {
  id: string;
  escala: string;
  condicion: string | null;
  porcentaje: number;
  medidaProvisional: string | null;
}

/** Código del catálogo CUIS con sus escalas (el mismo que descarga el celular). */
export interface CuisCatalogoItem {
  id: string;
  codigo: string;
  descripcion: string | null;
  requiereDesambiguacion: boolean;
  escalas: EscalaCuis[];
  sugiereValorizacionObra: boolean;
}

export interface FiscalizadorConsultado {
  fuente: 'SISTEMA' | 'GESTIONATE' | null;
  nombres: string | null;
}

/** Lo que recibe el servidor para digitalizar un acta ya levantada en papel. */
export interface ActaDigitalizadaPayload {
  id: string;
  fechaHoraInicio: string;
  origenUbicacion: 'DIRECCION_MANUAL';
  direccionAproximada?: string;
  origen: OrigenActa;
  referenciaOrigen?: string;
  tipoActuacion: 'EXHORTACION' | 'CONSTATACION' | 'INICIA_PAS';
  versionLocal: 1;
  fiscalizador: { dni: string; nombres: string };
  administrado?: Record<string, unknown>;
  cuis: { cuisCodigoId: string; cuisEscalaMontoId?: string }[];
  actaExhortacion?: Record<string, unknown>;
  actaFiscalizacion?: Record<string, unknown>;
  notificacionCargo?: Record<string, unknown>;
  testigos: { orden: 1 | 2; nombre: string; documento: string }[];
  actasMedidaProvisional: Record<string, unknown>[];
  actasValorizacionObra: Record<string, unknown>[];
  actasAdicionales: Record<string, unknown>[];
  /** Solo al corregir un acta ya guardada: por qué se cambia. */
  motivoCambio?: string;
}

export type TipoFotoActa =
  | 'ACTA_EXHORTACION'
  | 'ACTA_FISCALIZACION'
  | 'NOTIFICACION_CARGO'
  | 'ACTA_MEDIDA_PROVISIONAL'
  | 'ACTA_VALORIZACION_OBRA'
  | 'ACTA_ADICIONAL';

export interface CambioActa {
  campo: string;
  antes: string;
  despues: string;
}

export interface ActaAnulada {
  intervencionId: string;
  tipoActuacion: string;
  numeroExpediente: string | null;
  correlativos: string[];
  administrado: string | null;
  fiscalizador: string;
  fechaActa: string;
  anuladaEn: string;
  anuladaPor: string | null;
  motivo: string;
  reemplazadaPor: string | null;
}

export const DigitalizacionApi = {
  catalogoCuis: () => apiClient<CuisCatalogoItem[]>('/cuis/codigos/catalogo'),

  consultarFiscalizador: (dni: string) => apiClient<FiscalizadorConsultado>(`/digitalizacion/fiscalizadores/${encodeURIComponent(dni)}`),

  /** Disponible = ese N° no está registrado todavía. `tipo` es el de TipoActa del servidor. */
  correlativoDisponible: (tipo: 'EXHORTACION' | 'FISCALIZACION' | 'NOTIFICACION_CARGO' | 'MEDIDA_PROVISIONAL' | 'VALORIZACION_OBRA' | 'ADICIONAL', numero: string) =>
    apiClient<{ disponible: boolean }>(`/actas/correlativo-disponible?tipo=${tipo}&numero=${encodeURIComponent(numero)}`),

  crear: (payload: ActaDigitalizadaPayload) => apiClient<{ id: string; yaExistia: boolean }>('/digitalizacion/actas', { method: 'POST', body: JSON.stringify(payload) }),

  /** Corrige un acta digitalizada en el mismo lugar. Devuelve qué cambió. */
  editar: (id: string, payload: ActaDigitalizadaPayload) =>
    apiClient<{ cambios: CambioActa[]; limitado: boolean }>(`/digitalizacion/actas/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  /** Anula un acta (no se borra). Solo quien tiene la acción "Anular actas". */
  anular: (id: string, motivo: string, reemplazadaPor?: string) =>
    apiClient<{ ok: true }>(`/digitalizacion/actas/${id}/anular`, { method: 'POST', body: JSON.stringify({ motivo, reemplazadaPor: reemplazadaPor?.trim() || undefined }) }),

  listarAnuladas: () => apiClient<ActaAnulada[]>('/digitalizacion/anuladas'),

  /** Firma dibujada en pantalla (PNG) del fiscalizador o del administrado: sale en los documentos que arma el sistema. */
  subirFirma: (intervencionId: string, rol: 'INSPECTOR' | 'ADMINISTRADO', firma: Blob) => {
    const fd = new FormData();
    fd.append('rol', rol);
    fd.append('firma', firma, 'firma.png');
    return apiClient<{ id: string }>(`/digitalizacion/actas/${intervencionId}/firmas`, { method: 'POST', body: fd });
  },

  /** Quita una foto ya guardada del acta (mientras el expediente sigue en validación). */
  quitarFoto: (intervencionId: string, fotoId: string) => apiClient<{ ok: true }>(`/digitalizacion/actas/${intervencionId}/fotos/${fotoId}`, { method: 'DELETE' }),

  /** Foto ya guardada, lista para mostrar en un <img>. null si no se puede traer. */
  fotoGuardadaUrl: async (fotoId: string): Promise<string | null> => {
    const token = getToken();
    try {
      const res = await fetch(`${BASE_URL}/intervenciones/fotos/${fotoId}/archivo`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      return res.ok ? URL.createObjectURL(await res.blob()) : null;
    } catch {
      return null;
    }
  },

  /**
   * Cómo quedaría el documento (acta o notificación de cargo) con lo que ya se escribió, ANTES de guardar. `vista` = 'pdf'
   * lo entrega listo para ver; '1' entrega el Word/Excel tal cual.
   */
  vistaPrevia: async (tipo: 'EXHORTACION' | 'FISCALIZACION' | 'MEDIDA_PROVISIONAL' | 'NOTIFICACION_CARGO', payload: ActaDigitalizadaPayload, vista: 'pdf' | '1', medida?: string): Promise<Blob> => {
    const token = getToken();
    const res = await fetch(`${BASE_URL}/digitalizacion/vista-previa/${tipo}?vista=${vista}${medida ? `&medida=${encodeURIComponent(medida)}` : ''}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const cuerpo = await res.json().catch(() => null);
      const mensaje = Array.isArray(cuerpo?.message) ? cuerpo.message.join(', ') : cuerpo?.message || 'No se pudo armar la vista previa.';
      throw res.status === 503 ? new VistaNoDisponibleError(mensaje) : new Error(mensaje);
    }
    return res.blob();
  },

  subirFoto: (intervencionId: string, actaTipo: TipoFotoActa, archivo: File) => {
    const fd = new FormData();
    fd.append('foto', archivo);
    fd.append('actaTipo', actaTipo);
    return apiClient<{ id: string }>(`/digitalizacion/actas/${intervencionId}/fotos`, { method: 'POST', body: fd });
  },
};
