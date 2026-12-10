import { ActaDigitalizadaPayload, BaseCalculo, CuisCatalogoItem, OrigenActa, TipoFotoActa } from '../../api/digitalizacion';

/**
 * Todo lo que se digitaliza ya existe en papel: los N° de acta, las fechas y el fiscalizador se copian tal cual del
 * documento. El sistema nunca genera un correlativo ni completa una fecha por su cuenta.
 */

export type Actuacion = 'EXHORTACION' | 'CONSTATACION' | 'INICIA_PAS';

export const ACTUACIONES: { valor: Actuacion; titulo: string; detalle: string }[] = [
  { valor: 'EXHORTACION', titulo: 'Exhortación', detalle: 'Se exhortó al administrado. Solo hay acta de exhortación.' },
  { valor: 'CONSTATACION', titulo: 'Constatación', detalle: 'Solo se constató lo encontrado. Acta de fiscalización, sin notificación de cargo.' },
  { valor: 'INICIA_PAS', titulo: 'Inicia PAS', detalle: 'Acta de fiscalización y notificación de cargo. Genera expediente.' },
];

export const ORIGENES: { valor: OrigenActa; etiqueta: string }[] = [
  { valor: 'INOPINADA', etiqueta: 'Inopinada (de oficio)' },
  { valor: 'DENUNCIA', etiqueta: 'Denuncia' },
  { valor: 'ORDEN_SUPERIOR', etiqueta: 'Orden superior' },
  { valor: 'DOC_EXTERNO', etiqueta: 'Documento externo' },
  { valor: 'OTROS', etiqueta: 'Otros' },
];

export const MOTIVOS_NO_IDENTIFICADO = [
  { valor: 'VIA_PUBLICA', etiqueta: 'Vía pública (sin establecimiento)' },
  { valor: 'SIN_OCUPANTE', etiqueta: 'Sin ocupante' },
  { valor: 'SE_NEGO', etiqueta: 'Se negó a identificarse' },
  { valor: 'OTRO', etiqueta: 'Otro motivo' },
];

export const BASES_CALCULO: { valor: BaseCalculo; etiqueta: string }[] = [
  { valor: 'UIT_FIJO', etiqueta: 'UIT (monto fijo)' },
  { valor: 'VALOR_OBRA', etiqueta: 'Valor de la obra' },
  { valor: 'POR_VOLUMEN', etiqueta: 'Por volumen' },
  { valor: 'OTROS', etiqueta: 'Otra forma de cálculo' },
];

export const TIPOS_MEDIDA = [
  { valor: 'CLAUSURA', etiqueta: 'Clausura' },
  { valor: 'PARALIZACION', etiqueta: 'Paralización de obra' },
  { valor: 'RETENCION', etiqueta: 'Retención' },
  { valor: 'DECOMISO', etiqueta: 'Decomiso' },
  { valor: 'CANCELACION_EVENTO', etiqueta: 'Cancelación de evento' },
  { valor: 'RETIRO_ANIMAL', etiqueta: 'Retiro de animal' },
  { valor: 'OTROS', etiqueta: 'Otros' },
];

export interface CuisElegido {
  item: CuisCatalogoItem;
  escalaId: string;
}

export interface FormNuevaActa {
  // 1. Datos generales
  actuacion: Actuacion | '';
  origen: OrigenActa;
  referenciaOrigen: string;
  /** datetime-local: fecha y hora REALES de la intervención, como dice el acta. */
  fechaHora: string;
  direccion: string;
  fiscalizadorDni: string;
  fiscalizadorNombres: string;
  // 2. Administrado
  identificado: boolean;
  motivoNoIdentificado: string;
  motivoNoIdentificadoDetalle: string;
  tipoDocumento: string;
  numeroDocumento: string;
  nombresRazonSocial: string;
  domicilio: string;
  distrito: string;
  giroUso: string;
  numeroLicencia: string;
  // 3. Infracción
  cuis: CuisElegido[];
  // 4. Actas
  exhNumero: string;
  exhPresunta: string;
  exhBase: BaseCalculo | '';
  exhMonto: string;
  exhPlazo: string;
  exhObservaciones: string;
  fisNumero: string;
  fisHechos: string;
  fisObservacionesAdministrado: string;
  ncNumero: string;
  ncBase: BaseCalculo | '';
  ncMonto: string;
  ncMedidaComplementaria: string;
  ncPlaca: string;
  ncFechaDeteccion: string;
  /** null = el papel no dice si se entregó; true = se entregó en el acto; false = quedó pendiente de notificar. */
  ncEntregada: boolean | null;
  ncFechaNotificacion: string;
  ncSeNegoFirmar: boolean;
  ncSeNegoIdentificarse: boolean;
  ncReceptorNombre: string;
  ncReceptorDocumento: string;
  ncReceptorRelacion: string;
  testigos: { nombre: string; documento: string }[];
  medidas: { numero: string; tipo: string; descripcion: string; lugar: string; observaciones: string; seEjecuto: boolean | null }[];
  valorizaciones: { numero: string; estadoObra: string }[];
  adicionales: { tipo: 'RETENCION_VEHICULO' | 'DECOMISO'; numero: string; detalle: string }[];
  // 5. Fotos
  fotos: Partial<Record<TipoFotoActa, File[]>>;
}

export function formInicial(): FormNuevaActa {
  return {
    actuacion: '',
    origen: 'INOPINADA',
    referenciaOrigen: '',
    fechaHora: '',
    direccion: '',
    fiscalizadorDni: '',
    fiscalizadorNombres: '',
    identificado: true,
    motivoNoIdentificado: 'VIA_PUBLICA',
    motivoNoIdentificadoDetalle: '',
    tipoDocumento: 'DNI',
    numeroDocumento: '',
    nombresRazonSocial: '',
    domicilio: '',
    distrito: '',
    giroUso: '',
    numeroLicencia: '',
    cuis: [],
    exhNumero: '',
    exhPresunta: '',
    exhBase: '',
    exhMonto: '',
    exhPlazo: '',
    exhObservaciones: '',
    fisNumero: '',
    fisHechos: '',
    fisObservacionesAdministrado: '',
    ncNumero: '',
    ncBase: '',
    ncMonto: '',
    ncMedidaComplementaria: '',
    ncPlaca: '',
    ncFechaDeteccion: '',
    ncEntregada: null,
    ncFechaNotificacion: '',
    ncSeNegoFirmar: false,
    ncSeNegoIdentificarse: false,
    ncReceptorNombre: '',
    ncReceptorDocumento: '',
    ncReceptorRelacion: '',
    testigos: [],
    medidas: [],
    valorizaciones: [],
    adicionales: [],
    fotos: {},
  };
}

export const tieneExhortacion = (f: FormNuevaActa) => f.actuacion === 'EXHORTACION';
export const tieneFiscalizacion = (f: FormNuevaActa) => f.actuacion === 'CONSTATACION' || f.actuacion === 'INICIA_PAS';
export const tieneNotificacionCargo = (f: FormNuevaActa) => f.actuacion === 'INICIA_PAS';

/** Las actas que hay que fotografiar según lo que se llenó. */
export function fotosEsperadas(f: FormNuevaActa): { tipo: TipoFotoActa; etiqueta: string; principal: boolean }[] {
  const lista: { tipo: TipoFotoActa; etiqueta: string; principal: boolean }[] = [];
  if (tieneExhortacion(f)) lista.push({ tipo: 'ACTA_EXHORTACION', etiqueta: 'Acta de exhortación', principal: true });
  if (tieneFiscalizacion(f)) lista.push({ tipo: 'ACTA_FISCALIZACION', etiqueta: 'Acta de fiscalización', principal: true });
  if (tieneNotificacionCargo(f)) lista.push({ tipo: 'NOTIFICACION_CARGO', etiqueta: 'Notificación de cargo', principal: true });
  if (f.medidas.length > 0) lista.push({ tipo: 'ACTA_MEDIDA_PROVISIONAL', etiqueta: 'Acta de medida provisional', principal: false });
  if (f.valorizaciones.length > 0) lista.push({ tipo: 'ACTA_VALORIZACION_OBRA', etiqueta: 'Acta de valorización de obra', principal: false });
  if (f.adicionales.length > 0) lista.push({ tipo: 'ACTA_ADICIONAL', etiqueta: 'Acta de retención o decomiso', principal: false });
  return lista;
}

// ─── Validación por paso ──────────────────────────────────────────────────

const vacio = (s: string) => !s.trim();
const DOCUMENTO_VALIDO = /^(\d{8}|[A-Za-z0-9]{9,12})$/;

export function erroresDatos(f: FormNuevaActa): string[] {
  const e: string[] = [];
  if (!f.actuacion) e.push('Elige el tipo de actuación.');
  if (vacio(f.fechaHora)) e.push('Indica la fecha y hora en que se levantó el acta.');
  else if (new Date(f.fechaHora).getTime() > Date.now()) e.push('La fecha y hora del acta no pueden ser futuras.');
  if (vacio(f.direccion)) e.push('Indica la dirección o el lugar de la intervención.');
  if (!DOCUMENTO_VALIDO.test(f.fiscalizadorDni.trim())) e.push('Escribe el DNI del fiscalizador tal como figura en el acta (8 dígitos).');
  if (vacio(f.fiscalizadorNombres)) e.push('Escribe el nombre del fiscalizador tal como figura en el acta.');
  return e;
}

export function erroresAdministrado(f: FormNuevaActa): string[] {
  const e: string[] = [];
  if (f.identificado) {
    if (vacio(f.numeroDocumento)) e.push('Escribe el DNI o RUC del administrado.');
    if (vacio(f.nombresRazonSocial)) e.push('Escribe el nombre o la razón social del administrado.');
    if (vacio(f.domicilio)) e.push('Escribe el domicilio del administrado (ahí se notifican el IFI y la resolución).');
  } else {
    if (f.motivoNoIdentificado === 'OTRO' && f.motivoNoIdentificadoDetalle.trim().length < 10) e.push('Explica el motivo (mínimo 10 caracteres).');
  }
  return e;
}

export function erroresInfraccion(f: FormNuevaActa): string[] {
  const e: string[] = [];
  if (f.actuacion === 'INICIA_PAS' && f.cuis.length === 0) e.push('Elige al menos un código de infracción del catálogo.');
  for (const c of f.cuis) {
    if (c.item.escalas.length > 0 && !c.escalaId) e.push(`Elige la escala del código ${c.item.codigo}: define la multa.`);
  }
  return e;
}

export function erroresActas(f: FormNuevaActa): string[] {
  const e: string[] = [];
  if (tieneExhortacion(f)) {
    if (vacio(f.exhNumero)) e.push('Escribe el N° del acta de exhortación.');
    if (vacio(f.exhPresunta)) e.push('Describe la presunta infracción del acta de exhortación.');
    if (!f.exhBase) e.push('Elige la base de cálculo del acta de exhortación.');
  }
  if (tieneFiscalizacion(f)) {
    if (vacio(f.fisNumero)) e.push('Escribe el N° del acta de fiscalización.');
    if (vacio(f.fisHechos)) e.push('Escribe los hechos verificados del acta de fiscalización.');
  }
  if (tieneNotificacionCargo(f)) {
    if (vacio(f.ncNumero)) e.push('Escribe el N° de la notificación de cargo.');
    if (!f.ncBase) e.push('Elige la base de cálculo de la notificación de cargo.');
    if (vacio(f.ncFechaDeteccion)) e.push('Indica la fecha de detección de la notificación de cargo.');
    if (f.ncEntregada === null) e.push('Indica si la notificación de cargo se entregó en el acto o quedó pendiente.');
    if (f.ncEntregada === true && vacio(f.ncFechaNotificacion)) e.push('Indica la fecha y hora reales en que se entregó la notificación de cargo.');
  }
  f.testigos.forEach((t, i) => {
    if (vacio(t.nombre) || vacio(t.documento)) e.push(`Completa nombre y documento del testigo ${i + 1}, o quítalo.`);
  });
  f.medidas.forEach((m, i) => {
    if (vacio(m.numero)) e.push(`Escribe el N° del acta de medida provisional ${i + 1}.`);
  });
  f.valorizaciones.forEach((v, i) => {
    if (vacio(v.numero)) e.push(`Escribe el N° del acta de valorización de obra ${i + 1}.`);
  });
  f.adicionales.forEach((a, i) => {
    if (vacio(a.numero)) e.push(`Escribe el N° del acta de retención o decomiso ${i + 1}.`);
  });
  return e;
}

/** Fotos principales que faltan (no bloquea: se avisa y la persona decide). */
export function fotosFaltantes(f: FormNuevaActa): string[] {
  return fotosEsperadas(f)
    .filter((x) => x.principal && (f.fotos[x.tipo]?.length ?? 0) === 0)
    .map((x) => x.etiqueta);
}

// ─── Armado de lo que se envía ───────────────────────────────────────────

const opt = (s: string): string | undefined => (s.trim() ? s.trim() : undefined);
const num = (s: string): number | undefined => (s.trim() && Number.isFinite(Number(s)) ? Number(s) : undefined);

export function armarPayload(f: FormNuevaActa, id: string): ActaDigitalizadaPayload {
  if (!f.actuacion) throw new Error('Falta el tipo de actuación.');
  const payload: ActaDigitalizadaPayload = {
    id,
    fechaHoraInicio: new Date(f.fechaHora).toISOString(),
    origenUbicacion: 'DIRECCION_MANUAL',
    direccionAproximada: f.direccion.trim(),
    origen: f.origen,
    referenciaOrigen: opt(f.referenciaOrigen),
    tipoActuacion: f.actuacion,
    versionLocal: 1,
    fiscalizador: { dni: f.fiscalizadorDni.trim(), nombres: f.fiscalizadorNombres.trim() },
    administrado: f.identificado
      ? {
          identificado: true,
          tipoDocumento: opt(f.tipoDocumento),
          numeroDocumento: f.numeroDocumento.trim(),
          nombresRazonSocial: f.nombresRazonSocial.trim(),
          domicilio: opt(f.domicilio),
          distrito: opt(f.distrito),
          giroUso: opt(f.giroUso),
          numeroLicenciaFuncionamiento: opt(f.numeroLicencia),
        }
      : {
          identificado: false,
          motivoNoIdentificado: f.motivoNoIdentificado,
          motivoNoIdentificadoDetalle: f.motivoNoIdentificado === 'OTRO' ? f.motivoNoIdentificadoDetalle.trim() : undefined,
        },
    cuis: f.cuis.map((c) => ({ cuisCodigoId: c.item.id, cuisEscalaMontoId: c.escalaId || undefined })),
    testigos: f.testigos.map((t, i) => ({ orden: (i + 1) as 1 | 2, nombre: t.nombre.trim(), documento: t.documento.trim() })),
    actasMedidaProvisional: f.medidas.map((m) => ({
      numeroCorrelativo: m.numero.trim(),
      tipoMedida: m.tipo,
      descripcion: opt(m.descripcion),
      lugarEjecucion: opt(m.lugar),
      observacionesAdministrado: opt(m.observaciones),
      seEjecutoEnActo: m.seEjecuto === null ? undefined : m.seEjecuto,
    })),
    actasValorizacionObra: f.valorizaciones.map((v) => ({ numeroCorrelativo: v.numero.trim(), estadoObra: opt(v.estadoObra) })),
    actasAdicionales: f.adicionales.map((a) => ({ tipo: a.tipo, numeroCorrelativo: a.numero.trim(), detalle: opt(a.detalle) })),
  };

  if (tieneExhortacion(f)) {
    payload.actaExhortacion = {
      numeroCorrelativo: f.exhNumero.trim(),
      presuntaInfraccion: f.exhPresunta.trim(),
      baseCalculo: f.exhBase,
      montoPosibleDeuda: num(f.exhMonto),
      plazoSubsanacion: opt(f.exhPlazo),
      observaciones: opt(f.exhObservaciones),
    };
  }
  if (tieneFiscalizacion(f)) {
    payload.actaFiscalizacion = {
      numeroCorrelativo: f.fisNumero.trim(),
      hechosVerificados: f.fisHechos.trim(),
      observacionesAdministrado: opt(f.fisObservacionesAdministrado),
    };
  }
  if (tieneNotificacionCargo(f)) {
    const entregada = f.ncEntregada === true;
    payload.notificacionCargo = {
      numeroCorrelativo: f.ncNumero.trim(),
      baseCalculo: f.ncBase,
      montoPasibleMulta: num(f.ncMonto),
      medidaComplementaria: opt(f.ncMedidaComplementaria),
      placaRodaje: opt(f.ncPlaca),
      fechaDeteccion: f.ncFechaDeteccion,
      // La fecha de notificación nace vacía y solo se llena con la fecha REAL de entrega que dice el papel.
      fechaNotificacion: entregada ? new Date(f.ncFechaNotificacion).toISOString() : undefined,
      modoNotificacion: entregada ? (f.ncSeNegoFirmar ? 'PERSONAL_NEGATIVA' : 'PERSONAL_FIRMA') : 'DOMICILIARIA_PENDIENTE',
      receptorNombre: entregada ? opt(f.ncReceptorNombre) : undefined,
      receptorDocumento: entregada ? opt(f.ncReceptorDocumento) : undefined,
      receptorRelacion: entregada ? opt(f.ncReceptorRelacion) : undefined,
      seNegoIdentificarse: entregada ? f.ncSeNegoIdentificarse : undefined,
      seNegoFirmar: entregada ? f.ncSeNegoFirmar : undefined,
    };
  }
  return payload;
}
