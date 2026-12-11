import React, { useCallback, useRef, useState } from 'react';
import { Alert, Button, Modal, Textarea } from '../../components/common/Common';
import { VisorDocumento } from '../../components/common/VisorDocumento';
import { useConfirm } from '../../context/ConfirmContext';
import { DigitalizacionApi, TipoFotoActa } from '../../api/digitalizacion';
import { ApiError } from '../../api/client';
import type { TipoActaDocumento } from '../../api';
import { descargarDocumentoWord } from '../../api';
import { verActaPdf, verActaWord } from '../../api/vistaPreviaDocumentos';
import { generarUuid } from '../../lib/uuid';
import { cn } from '../../lib/cn';
import { PasoDatos, SeccionFiscalizador } from './PasoDatos';
import { PasoAdministrado } from './PasoAdministrado';
import { PasoInfraccion } from './PasoInfraccion';
import { PasoActas } from './PasoActas';
import { PasoFotos, SeccionFirmas } from './PasoFotos';
import { PasoResumen } from './PasoResumen';
import { VistaPrevia } from './VistaPrevia';
import {
  armarPayload,
  erroresActas,
  erroresAdministrado,
  erroresDatos,
  erroresFiscalizador,
  erroresInfraccion,
  fotosEsperadas,
  fotosFaltantes,
  documentosDelFormulario,
  formInicial,
  FormNuevaActa,
} from './tipos';

type ClavePaso = 'datos' | 'fiscalizador' | 'administrado' | 'infraccion' | 'actas' | 'fotos' | 'revision';

const PASOS_COMPLETOS: { clave: ClavePaso; nombre: string }[] = [
  { clave: 'datos', nombre: 'Datos del acta' },
  { clave: 'administrado', nombre: 'Administrado' },
  { clave: 'infraccion', nombre: 'Infracción' },
  { clave: 'actas', nombre: 'Actas' },
  { clave: 'fotos', nombre: 'Fotos' },
  { clave: 'revision', nombre: 'Revisión' },
];

/** Con el expediente ya validado solo se corrigen errores de dato: el fiscalizador y el administrado. */
const PASOS_LIMITADOS: { clave: ClavePaso; nombre: string }[] = [
  { clave: 'fiscalizador', nombre: 'Fiscalizador' },
  { clave: 'administrado', nombre: 'Administrado' },
  { clave: 'revision', nombre: 'Revisión' },
];

interface Props {
  onCancelar: () => void;
  /** Se llama al terminar (al registrar, tras ver los documentos; o al guardar una corrección). */
  onRegistrado: (mensaje: string) => void;
  /** Por defecto "crear". En "editar" el formulario viene lleno con el acta ya guardada. */
  modo?: 'crear' | 'editar';
  intervencionId?: string;
  numeroExpediente?: string;
  formularioInicial?: FormNuevaActa;
  /** El expediente ya fue validado: solo se pueden corregir el fiscalizador y el administrado. */
  limitado?: boolean;
}

/**
 * Digitalizar un acta ya levantada en papel (o corregirla después). Sigue el mismo recorrido del celular (datos,
 * administrado, infracción, actas, evidencia), pero copiando lo que dice el papel: ningún N° ni fecha lo genera el sistema.
 */
export const NuevaActaWizard: React.FC<Props> = ({ onCancelar, onRegistrado, modo = 'crear', intervencionId, numeroExpediente, formularioInicial, limitado = false }) => {
  const editando = modo === 'editar';
  const confirm = useConfirm();
  const pasos = limitado ? PASOS_LIMITADOS : PASOS_COMPLETOS;
  const [form, setForm] = useState<FormNuevaActa>(() => formularioInicial ?? formInicial());
  const [paso, setPaso] = useState(0);
  const [errores, setErrores] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [progreso, setProgreso] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [registrada, setRegistrada] = useState<string | null>(null);
  // Al corregir un acta hay que decir por qué (queda en la constancia, como en toda corrección de dato).
  const [motivoCambio, setMotivoCambio] = useState('');
  const [documento, setDocumento] = useState<{ titulo: string; tipo: TipoActaDocumento; medida?: string } | null>(null);
  // Cómo quedaría un documento con lo escrito hasta ahora (antes de guardar). `version` fuerza a pedirlo de nuevo.
  const [previa, setPrevia] = useState<{ titulo: string; tipo: TipoActaDocumento; medida?: string } | null>(null);
  // El id se genera una sola vez: si el guardado se repite, el servidor lo reconoce y no duplica el acta.
  const idRef = useRef(intervencionId ?? generarUuid());
  const creadaRef = useRef(false);
  const fotosSubidasRef = useRef<Set<string>>(new Set());
  const firmasSubidasRef = useRef<Set<Blob>>(new Set());

  const cambiar = (p: Partial<FormNuevaActa>) => setForm((f) => ({ ...f, ...p }));

  // La vista previa se arma con lo que haya en el formulario al abrirla (no cambia mientras está abierta).
  const formRef = useRef(form);
  formRef.current = form;
  const cargarPrevia = useCallback(
    () => DigitalizacionApi.vistaPrevia(previa!.tipo, armarPayload(formRef.current, idRef.current), 'pdf', previa!.medida),
    [previa],
  );
  const cargarPreviaWord = useCallback(
    () => DigitalizacionApi.vistaPrevia(previa!.tipo, armarPayload(formRef.current, idRef.current), '1', previa!.medida),
    [previa],
  );
  const clave = pasos[paso].clave;

  const validarClave = (c: ClavePaso): string[] => {
    if (c === 'datos') return erroresDatos(form);
    if (c === 'fiscalizador') return erroresFiscalizador(form);
    if (c === 'administrado') return erroresAdministrado(form);
    if (c === 'infraccion') return erroresInfraccion(form);
    if (c === 'actas') return erroresActas(form);
    return [];
  };

  const siguiente = () => {
    const e = validarClave(clave);
    setErrores(e);
    if (e.length === 0) setPaso((p) => Math.min(p + 1, pasos.length - 1));
  };

  const irA = (n: number) => {
    if (n <= paso) {
      setErrores([]);
      return setPaso(n);
    }
    // Para avanzar saltando pasos, los anteriores tienen que estar bien.
    for (let i = paso; i < n; i++) {
      const e = validarClave(pasos[i].clave);
      if (e.length > 0) {
        setPaso(i);
        return setErrores(e);
      }
    }
    setErrores([]);
    setPaso(n);
  };

  const subirFotos = async () => {
    const pendientes: { tipo: TipoFotoActa; archivo: File; clave: string }[] = [];
    for (const x of fotosEsperadas(form)) {
      (form.fotos[x.tipo] ?? []).forEach((archivo, i) => {
        const c = `${x.tipo}:${i}:${archivo.name}:${archivo.size}`;
        if (!fotosSubidasRef.current.has(c)) pendientes.push({ tipo: x.tipo, archivo, clave: c });
      });
    }
    let n = 0;
    for (const p of pendientes) {
      n += 1;
      setProgreso(`Subiendo foto ${n} de ${pendientes.length}…`);
      await DigitalizacionApi.subirFoto(idRef.current, p.tipo, p.archivo);
      fotosSubidasRef.current.add(p.clave);
    }
    // Firmas dibujadas (si se negó a firmar, la del administrado no se sube aunque se haya dibujado).
    const firmas: { rol: 'INSPECTOR' | 'ADMINISTRADO'; firma: Blob }[] = [];
    if (form.firmaInspector) firmas.push({ rol: 'INSPECTOR', firma: form.firmaInspector });
    if (form.firmaAdministrado && !(form.ncSeNegoFirmar && form.actuacion === 'INICIA_PAS')) firmas.push({ rol: 'ADMINISTRADO', firma: form.firmaAdministrado });
    for (const f of firmas) {
      if (firmasSubidasRef.current.has(f.firma)) continue;
      setProgreso('Guardando las firmas…');
      await DigitalizacionApi.subirFirma(idRef.current, f.rol, f.firma);
      firmasSubidasRef.current.add(f.firma);
    }
  };

  /** Quita las fotos guardadas que se marcaron para quitar (solo al editar). */
  const quitarFotos = async () => {
    for (const id of form.fotosQuitadas) await DigitalizacionApi.quitarFoto(idRef.current, id);
    if (form.fotosQuitadas.length > 0) cambiar({ fotosGuardadas: form.fotosGuardadas.filter((f) => !form.fotosQuitadas.includes(f.id)), fotosQuitadas: [] });
  };

  const registrar = async () => {
    for (let i = 0; i < pasos.length; i++) {
      const e = validarClave(pasos[i].clave);
      if (e.length > 0) {
        setPaso(i);
        return setErrores(e);
      }
    }
    if (editando && motivoCambio.trim().length < 5) {
      setPaso(pasos.length - 1);
      return setErrores(['Indica por qué se corrige el acta (mínimo 5 caracteres).']);
    }
    if (!limitado) {
      const faltan = fotosFaltantes(form);
      if (faltan.length > 0) {
        const seguir = await confirm({
          title: 'Faltan fotos de las actas',
          message: `No adjuntaste la foto de: ${faltan.join(', ')}.\n\nPuedes continuar, pero el validador no podrá ver el documento hasta que se adjunte. ¿Continuar sin foto?`,
          confirmLabel: 'Continuar sin foto',
          cancelLabel: 'Volver',
        });
        if (!seguir) return;
      }
    }

    setGuardando(true);
    setErrorGuardado(null);
    try {
      if (editando) {
        if (!creadaRef.current) {
          setProgreso('Guardando los cambios…');
          const r = await DigitalizacionApi.editar(idRef.current, { ...armarPayload(form, idRef.current), motivoCambio: motivoCambio.trim() });
          creadaRef.current = true;
          setProgreso(null);
          if (!limitado) {
            await quitarFotos();
            await subirFotos();
          }
          onRegistrado(r.cambios.length === 0 ? 'No había cambios que guardar.' : `Cambios guardados (${r.cambios.length}): quedó constancia de lo que se corrigió.`);
          return;
        }
        await subirFotos();
        onRegistrado('Cambios guardados.');
        return;
      }
      if (!creadaRef.current) {
        setProgreso('Registrando el acta…');
        await DigitalizacionApi.crear(armarPayload(form, idRef.current));
        creadaRef.current = true;
      }
      await subirFotos();
      setRegistrada(`Acta digitalizada y registrada${form.actuacion === 'INICIA_PAS' ? ': ya está en la bandeja de validación' : '.'}`);
    } catch (err) {
      const mensaje = err instanceof ApiError || err instanceof Error ? err.message : 'No se pudo guardar.';
      setErrorGuardado(
        creadaRef.current
          ? `El acta ya quedó guardada, pero una foto no se pudo subir: ${mensaje} Vuelve a tocar el botón para reintentar solo las fotos que faltan.`
          : mensaje,
      );
    } finally {
      setGuardando(false);
      setProgreso(null);
    }
  };

  // ─── Pantalla final: acta registrada ────────────────────────────────────
  if (registrada) {
    const documentos = documentosDelFormulario(form);
    return (
      <div className="bg-bg-card rounded-lg border border-border shadow-xs py-[32px] px-[32px] max-w-[760px] animate-aparecer">
        <Alert type="success">{registrada}</Alert>
        <h3 className="text-[18px] font-bold text-text-main mt-[6px] mb-[6px]">Así quedaron los documentos</h3>
        <p className="text-[13px] text-text-muted mt-0 mb-[16px]">El sistema los arma con los datos que copiaste. Revísalos y, si algo está mal, corrígelo desde el expediente con "Editar acta".</p>
        <div className="flex gap-[10px] flex-wrap mb-[24px]">
          {documentos.map((d) => (
            <Button key={d.titulo} variant="outline" onClick={() => setDocumento(d)}>
              Ver {d.titulo.toLowerCase()}
            </Button>
          ))}
        </div>
        <div className="flex gap-[10px] flex-wrap pt-[16px] border-t border-border">
          <Button variant="primary" onClick={() => onRegistrado(registrada)}>
            Volver a la bandeja
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              idRef.current = generarUuid();
              creadaRef.current = false;
              fotosSubidasRef.current = new Set();
              setForm(formInicial());
              setPaso(0);
              setRegistrada(null);
            }}
          >
            Registrar otra acta
          </Button>
        </div>
        {documento && (
          <Modal isOpen onClose={() => setDocumento(null)} title={documento.titulo} maxWidth="900px">
            <div className="h-[70vh]">
              <VisorDocumento
                titulo={documento.titulo}
                cargarPdf={() => verActaPdf(idRef.current, documento.tipo, documento.medida)}
                cargarWord={documento.tipo === 'NOTIFICACION_CARGO' ? undefined : () => verActaWord(idRef.current, documento.tipo, documento.medida)}
                onDescargar={() => descargarDocumentoWord(idRef.current, documento.tipo, documento.medida)}
                onCerrar={() => setDocumento(null)}
              />
            </div>
          </Modal>
        )}
      </div>
    );
  }

  const ultimo = paso === pasos.length - 1;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-[20px] items-start max-xl:grid-cols-1">
      <div className="bg-bg-card rounded-lg border border-border shadow-xs py-[28px] px-[32px] animate-aparecer max-sm:px-[16px] min-w-0">
        <button
          type="button"
          onClick={onCancelar}
          disabled={guardando}
          className="group inline-flex items-center gap-[6px] bg-transparent border-0 p-0 mb-[18px] text-[13px] font-bold text-blue-800 cursor-pointer"
        >
          <span className="[transition:transform_200ms] group-hover:-translate-x-[3px]">←</span> {editando ? 'Volver al expediente' : 'Volver a la bandeja'}
        </button>
        <h3 className="text-[20px] font-bold text-text-main m-0">{editando ? `Editar acta${numeroExpediente ? ` · ${numeroExpediente}` : ''}` : 'Nueva acta'}</h3>
        <p className="text-[13px] text-text-muted mt-[6px] mb-[20px]">
          {editando
            ? limitado
              ? 'El expediente ya fue validado: solo se pueden corregir el fiscalizador y los datos del administrado. Cada cambio queda registrado.'
              : 'Corrige lo que haga falta; los cambios se guardan al instante y queda constancia de qué se cambió, quién y cuándo.'
            : 'Digitaliza un acta que ya se levantó en papel: copia sus datos y adjunta las fotos.'}
        </p>

        {/* Pasos: círculos numerados unidos por una línea */}
        <ol className="list-none p-0 m-0 mb-[28px] flex items-start">
          {pasos.map((p, i) => (
            <li key={p.clave} className={cn('flex items-center', i < pasos.length - 1 && 'flex-1')}>
              <button
                type="button"
                onClick={() => irA(i)}
                disabled={guardando}
                aria-current={i === paso ? 'step' : undefined}
                className="flex flex-col items-center gap-[6px] bg-transparent border-0 p-0 cursor-pointer"
              >
                <span
                  className={cn(
                    'w-[30px] h-[30px] rounded-full flex items-center justify-center text-[13px] font-bold border-2 [transition:all_150ms]',
                    i === paso
                      ? 'bg-primary-600 border-primary-600 text-white shadow-[0_0_0_4px_var(--color-primary-100)]'
                      : i < paso
                        ? 'bg-primary-600 border-primary-600 text-white'
                        : 'bg-white border-border-dark text-text-muted',
                  )}
                >
                  {i < paso ? '✓' : i + 1}
                </span>
                <span className={cn('text-[12px] font-semibold whitespace-nowrap max-md:hidden', i === paso ? 'text-text-main' : 'text-text-muted')}>{p.nombre}</span>
              </button>
              {i < pasos.length - 1 && <span aria-hidden className={cn('flex-1 h-[2px] mx-[8px] mb-[22px] max-md:mb-0', i < paso ? 'bg-primary-600' : 'bg-border')} />}
            </li>
          ))}
        </ol>

        {errores.length > 0 && (
          <Alert type="error">
            <ul className="m-0 pl-[18px]">
              {errores.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Alert>
        )}
        {errorGuardado && <Alert type="error">{errorGuardado}</Alert>}

        {clave === 'datos' && <PasoDatos form={form} onCambio={cambiar} />}
        {clave === 'fiscalizador' && <SeccionFiscalizador form={form} onCambio={cambiar} />}
        {clave === 'administrado' && <PasoAdministrado form={form} onCambio={cambiar} />}
        {clave === 'infraccion' && <PasoInfraccion form={form} onCambio={cambiar} />}
        {clave === 'actas' && <PasoActas form={form} onCambio={cambiar} />}
        {clave === 'fotos' && <PasoFotos form={form} onCambio={cambiar} />}
        {clave === 'fotos' && <SeccionFirmas form={form} onCambio={cambiar} />}
        {clave === 'revision' && <PasoResumen form={form} />}
        {clave === 'revision' && !limitado && (
          <div className="mb-[16px] p-[14px] rounded-md border border-border bg-bg-subtle">
            <div className="text-[13px] font-bold text-text-main mb-[4px]">Así quedarían los documentos</div>
            <p className="text-[12.5px] text-text-muted mt-0 mb-[10px]">El sistema los arma con lo que copiaste. Revísalos antes de guardar.</p>
            <div className="flex gap-[8px] flex-wrap">
              {documentosDelFormulario(form).map((d) => (
                <Button key={d.titulo} size="sm" variant="outline" onClick={() => setPrevia(d)}>
                  Ver {d.titulo.toLowerCase()}
                </Button>
              ))}
            </div>
          </div>
        )}
        {clave === 'revision' && editando && (
          <Textarea
            label="¿Por qué se corrige? *"
            rows={2}
            value={motivoCambio}
            onChange={(e) => setMotivoCambio(e.target.value)}
            placeholder="Ej. Error al transcribir el nombre del administrado"
          />
        )}

        {previa && (
          <Modal isOpen onClose={() => setPrevia(null)} title={`${previa.titulo} (vista previa)`} maxWidth="900px">
            <div className="h-[70vh]">
              <VisorDocumento
                titulo={previa.titulo}
                cargarPdf={cargarPrevia}
                cargarWord={previa.tipo === 'NOTIFICACION_CARGO' ? undefined : cargarPreviaWord}
                onCerrar={() => setPrevia(null)}
              />
            </div>
          </Modal>
        )}

        <div className="flex justify-between items-center gap-[10px] pt-[20px] mt-[8px] border-t border-border flex-wrap">
          <Button variant="secondary" onClick={paso === 0 ? onCancelar : () => irA(paso - 1)} disabled={guardando}>
            {paso === 0 ? 'Cancelar' : 'Atrás'}
          </Button>
          <div className="flex items-center gap-[12px]">
            {progreso && <span className="text-[12.5px] text-text-muted">{progreso}</span>}
            {ultimo ? (
              <Button variant="primary" onClick={registrar} loading={guardando}>
                {editando ? 'Guardar cambios' : 'Registrar acta'}
              </Button>
            ) : (
              <Button variant="primary" onClick={siguiente}>
                Siguiente
              </Button>
            )}
          </div>
        </div>
      </div>
      <VistaPrevia form={form} paso={paso} total={pasos.length} />
    </div>
  );
};
