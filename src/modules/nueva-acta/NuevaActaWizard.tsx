import React, { useRef, useState } from 'react';
import { Alert, Button } from '../../components/common/Common';
import { useConfirm } from '../../context/ConfirmContext';
import { DigitalizacionApi, TipoFotoActa } from '../../api/digitalizacion';
import { ApiError } from '../../api/client';
import { generarUuid } from '../../lib/uuid';
import { cn } from '../../lib/cn';
import { PasoDatos } from './PasoDatos';
import { PasoAdministrado } from './PasoAdministrado';
import { PasoInfraccion } from './PasoInfraccion';
import { PasoActas } from './PasoActas';
import { PasoFotos } from './PasoFotos';
import { PasoResumen } from './PasoResumen';
import { VistaPrevia } from './VistaPrevia';
import { armarPayload, erroresActas, erroresAdministrado, erroresDatos, erroresInfraccion, fotosEsperadas, fotosFaltantes, formInicial, FormNuevaActa } from './tipos';

const PASOS = ['Datos del acta', 'Administrado', 'Infracción', 'Actas', 'Fotos', 'Revisión'] as const;

interface Props {
  onCancelar: () => void;
  onRegistrado: (mensaje: string) => void;
}

/**
 * Digitalizar un acta ya levantada en papel. Sigue el mismo recorrido del celular (datos, administrado, infracción,
 * actas, evidencia), pero copiando lo que dice el papel: ningún N° ni fecha lo genera el sistema.
 */
export const NuevaActaWizard: React.FC<Props> = ({ onCancelar, onRegistrado }) => {
  const confirm = useConfirm();
  const [form, setForm] = useState<FormNuevaActa>(formInicial);
  const [paso, setPaso] = useState(0);
  const [errores, setErrores] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [progreso, setProgreso] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  // El id se genera una sola vez: si el guardado se repite, el servidor lo reconoce y no duplica el acta.
  const idRef = useRef(generarUuid());
  const creadaRef = useRef(false);
  const fotosSubidasRef = useRef<Set<string>>(new Set());

  const cambiar = (p: Partial<FormNuevaActa>) => setForm((f) => ({ ...f, ...p }));

  const validarPaso = (n: number): string[] => {
    if (n === 0) return erroresDatos(form);
    if (n === 1) return erroresAdministrado(form);
    if (n === 2) return erroresInfraccion(form);
    if (n === 3) return erroresActas(form);
    return [];
  };

  const siguiente = () => {
    const e = validarPaso(paso);
    setErrores(e);
    if (e.length === 0) setPaso((p) => Math.min(p + 1, PASOS.length - 1));
  };

  const irA = (n: number) => {
    if (n <= paso) {
      setErrores([]);
      return setPaso(n);
    }
    // Para avanzar saltando pasos, los anteriores tienen que estar bien.
    for (let i = paso; i < n; i++) {
      const e = validarPaso(i);
      if (e.length > 0) {
        setPaso(i);
        return setErrores(e);
      }
    }
    setErrores([]);
    setPaso(n);
  };

  const registrar = async () => {
    for (let i = 0; i < 4; i++) {
      const e = validarPaso(i);
      if (e.length > 0) {
        setPaso(i);
        return setErrores(e);
      }
    }
    const faltan = fotosFaltantes(form);
    if (faltan.length > 0) {
      const seguir = await confirm({
        title: 'Faltan fotos de las actas',
        message: `No adjuntaste la foto de: ${faltan.join(', ')}.\n\nPuedes registrar igual, pero el validador no podrá ver el documento hasta que se adjunte. ¿Registrar sin foto?`,
        confirmLabel: 'Registrar sin foto',
        cancelLabel: 'Volver',
      });
      if (!seguir) return;
    }

    setGuardando(true);
    setErrorGuardado(null);
    try {
      if (!creadaRef.current) {
        setProgreso('Registrando el acta…');
        await DigitalizacionApi.crear(armarPayload(form, idRef.current));
        creadaRef.current = true;
      }
      const pendientes: { tipo: TipoFotoActa; archivo: File; clave: string }[] = [];
      for (const x of fotosEsperadas(form)) {
        (form.fotos[x.tipo] ?? []).forEach((archivo, i) => {
          const clave = `${x.tipo}:${i}:${archivo.name}:${archivo.size}`;
          if (!fotosSubidasRef.current.has(clave)) pendientes.push({ tipo: x.tipo, archivo, clave });
        });
      }
      let n = 0;
      for (const p of pendientes) {
        n += 1;
        setProgreso(`Subiendo foto ${n} de ${pendientes.length}…`);
        await DigitalizacionApi.subirFoto(idRef.current, p.tipo, p.archivo);
        fotosSubidasRef.current.add(p.clave);
      }
      onRegistrado(`Acta digitalizada y registrada${tieneExpediente(form) ? ': ya está en la bandeja de validación' : '.'}`);
    } catch (err) {
      const mensaje = err instanceof ApiError || err instanceof Error ? err.message : 'No se pudo registrar el acta.';
      setErrorGuardado(
        creadaRef.current
          ? `El acta ya quedó registrada, pero una foto no se pudo subir: ${mensaje} Vuelve a tocar "Registrar" para reintentar solo las fotos que faltan.`
          : mensaje,
      );
    } finally {
      setGuardando(false);
      setProgreso(null);
    }
  };

  const ultimo = paso === PASOS.length - 1;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-[20px] items-start max-xl:grid-cols-1">
    <div className="bg-bg-card rounded-lg border border-border shadow-xs py-[28px] px-[32px] animate-aparecer max-sm:px-[16px] min-w-0">
      <button
        type="button"
        onClick={onCancelar}
        disabled={guardando}
        className="group inline-flex items-center gap-[6px] bg-transparent border-0 p-0 mb-[18px] text-[13px] font-bold text-blue-800 cursor-pointer"
      >
        <span className="[transition:transform_200ms] group-hover:-translate-x-[3px]">←</span> Volver a la bandeja
      </button>
      <h3 className="text-[20px] font-bold text-text-main m-0">Nueva acta</h3>
      <p className="text-[13px] text-text-muted mt-[6px] mb-[20px]">Digitaliza un acta que ya se levantó en papel: copia sus datos y adjunta las fotos.</p>

      {/* Pasos: círculos numerados unidos por una línea */}
      <ol className="list-none p-0 m-0 mb-[28px] flex items-start">
        {PASOS.map((nombre, i) => (
          <li key={nombre} className={cn('flex items-center', i < PASOS.length - 1 && 'flex-1')}>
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
                  i === paso ? 'bg-primary-600 border-primary-600 text-white shadow-[0_0_0_4px_var(--color-primary-100)]' : i < paso ? 'bg-primary-600 border-primary-600 text-white' : 'bg-white border-border-dark text-text-muted',
                )}
              >
                {i < paso ? '✓' : i + 1}
              </span>
              <span className={cn('text-[12px] font-semibold whitespace-nowrap max-md:hidden', i === paso ? 'text-text-main' : 'text-text-muted')}>{nombre}</span>
            </button>
            {i < PASOS.length - 1 && <span aria-hidden className={cn('flex-1 h-[2px] mx-[8px] mb-[22px] max-md:mb-0', i < paso ? 'bg-primary-600' : 'bg-border')} />}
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

      {paso === 0 && <PasoDatos form={form} onCambio={cambiar} />}
      {paso === 1 && <PasoAdministrado form={form} onCambio={cambiar} />}
      {paso === 2 && <PasoInfraccion form={form} onCambio={cambiar} />}
      {paso === 3 && <PasoActas form={form} onCambio={cambiar} />}
      {paso === 4 && <PasoFotos form={form} onCambio={cambiar} />}
      {paso === 5 && <PasoResumen form={form} />}

      <div className="flex justify-between items-center gap-[10px] pt-[20px] mt-[8px] border-t border-border flex-wrap">
        <Button variant="secondary" onClick={paso === 0 ? onCancelar : () => irA(paso - 1)} disabled={guardando}>
          {paso === 0 ? 'Cancelar' : 'Atrás'}
        </Button>
        <div className="flex items-center gap-[12px]">
          {progreso && <span className="text-[12.5px] text-text-muted">{progreso}</span>}
          {ultimo ? (
            <Button variant="primary" onClick={registrar} loading={guardando}>
              Registrar acta
            </Button>
          ) : (
            <Button variant="primary" onClick={siguiente}>
              Siguiente
            </Button>
          )}
        </div>
      </div>
    </div>
    <VistaPrevia form={form} paso={paso} total={PASOS.length} />
    </div>
  );
};

const tieneExpediente = (f: FormNuevaActa) => f.actuacion === 'INICIA_PAS';
