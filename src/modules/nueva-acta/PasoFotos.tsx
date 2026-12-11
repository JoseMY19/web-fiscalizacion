import React, { useEffect, useMemo, useState } from 'react';
import { Alert } from '../../components/common/Common';
import { DigitalizacionApi, TipoFotoActa } from '../../api/digitalizacion';
import { Seccion } from './campos';
import { PadFirma } from './PadFirma';
import { FormNuevaActa, fotosEsperadas, guardadasDe } from './tipos';

interface Props {
  form: FormNuevaActa;
  onCambio: (p: Partial<FormNuevaActa>) => void;
}

export const Miniatura: React.FC<{ archivo: File; onQuitar?: () => void }> = ({ archivo, onQuitar }) => {
  const url = useMemo(() => URL.createObjectURL(archivo), [archivo]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div className="relative w-[96px] h-[96px] rounded-sm overflow-hidden border border-border bg-bg-subtle">
      <a href={url} target="_blank" rel="noreferrer" title="Abrir en grande">
        <img src={url} alt={archivo.name} className="w-full h-full object-cover" />
      </a>
      {onQuitar && (
        <button
          type="button"
          onClick={onQuitar}
          title="Quitar"
          className="absolute top-[2px] right-[2px] w-[22px] h-[22px] rounded-full bg-black/60 text-white border-0 cursor-pointer text-[13px] leading-none"
        >
          ×
        </button>
      )}
    </div>
  );
};

/** Foto que ya estaba guardada: se ve igual que las nuevas y se puede quitar (se quita al guardar los cambios). */
const MiniaturaGuardada: React.FC<{ fotoId: string; onQuitar: () => void }> = ({ fotoId, onQuitar }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    let vivo = true;
    let creada: string | null = null;
    DigitalizacionApi.fotoGuardadaUrl(fotoId).then((u) => {
      if (!vivo) return u && URL.revokeObjectURL(u);
      creada = u;
      setUrl(u);
      setFallo(!u);
    });
    return () => {
      vivo = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [fotoId]);
  return (
    <div className="relative w-[96px] h-[96px] rounded-sm overflow-hidden border border-border bg-bg-subtle flex items-center justify-center text-[11px] text-text-muted text-center">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" title="Abrir en grande">
          <img src={url} alt="Foto guardada" className="w-full h-full object-cover" />
        </a>
      ) : fallo ? (
        'No se pudo cargar'
      ) : (
        'Cargando…'
      )}
      <button
        type="button"
        onClick={onQuitar}
        title="Quitar esta foto"
        className="absolute top-[2px] right-[2px] w-[22px] h-[22px] rounded-full bg-black/60 text-white border-0 cursor-pointer text-[13px] leading-none"
      >
        ×
      </button>
    </div>
  );
};

/** Fotos o escaneos de las actas en papel (con las firmas). Son la evidencia que verá el validador. */
export const PasoFotos: React.FC<Props> = ({ form, onCambio }) => {
  const esperadas = fotosEsperadas(form);

  const agregar = (tipo: TipoFotoActa, archivos: FileList | null) => {
    if (!archivos || archivos.length === 0) return;
    const nuevas = Array.from(archivos).filter((a) => a.type.startsWith('image/'));
    onCambio({ fotos: { ...form.fotos, [tipo]: [...(form.fotos[tipo] ?? []), ...nuevas] } });
  };

  const quitarGuardada = (id: string) => onCambio({ fotosQuitadas: [...form.fotosQuitadas, id] });

  const quitar = (tipo: TipoFotoActa, i: number) => {
    onCambio({ fotos: { ...form.fotos, [tipo]: (form.fotos[tipo] ?? []).filter((_, j) => j !== i) } });
  };

  return (
    <Seccion titulo="Fotos de las actas" descripcion="Adjunta la foto o el escaneo de cada acta en papel, donde se vean los datos y las firmas. Formato JPG, PNG o WEBP, hasta 10 MB cada una.">
      {esperadas.map((x) => {
        const lista = form.fotos[x.tipo] ?? [];
        const guardadas = guardadasDe(form, x.tipo);
        return (
          <div key={x.tipo} className="border border-border rounded-md p-[14px] mb-[12px] bg-white">
            <div className="flex items-center justify-between gap-[10px] flex-wrap">
              <div className="text-[13px] font-bold text-text-main">
                {x.etiqueta}
                {x.principal && <span className="text-text-muted font-normal"> · recomendada</span>}
                {guardadas.length > 0 && <span className="text-success font-normal"> · ya hay {guardadas.length} guardada(s)</span>}
              </div>
              <label className="inline-flex">
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { agregar(x.tipo, e.target.files); e.target.value = ''; }} />
                <span className="inline-flex items-center justify-center py-[7px] px-[14px] rounded-sm border border-border bg-white text-[13px] font-semibold text-text-main cursor-pointer hover:border-border-dark">
                  {lista.length + guardadas.length === 0 ? 'Adjuntar foto' : 'Agregar otra'}
                </span>
              </label>
            </div>
            {lista.length + guardadas.length > 0 && (
              <div className="flex gap-[8px] flex-wrap mt-[10px]">
                {guardadas.map((g) => (
                  <MiniaturaGuardada key={g.id} fotoId={g.id} onQuitar={() => quitarGuardada(g.id)} />
                ))}
                {lista.map((a, i) => (
                  <Miniatura key={`${a.name}-${i}`} archivo={a} onQuitar={() => quitar(x.tipo, i)} />
                ))}
              </div>
            )}
          </div>
        );
      })}
      {esperadas.length === 0 && <Alert type="info">Primero elige el tipo de actuación.</Alert>}
    </Seccion>
  );
};

/** Firmas dibujadas en pantalla: opcionales, para que salgan en los documentos que arma el sistema. */
export const SeccionFirmas: React.FC<Props> = ({ form, onCambio }) => {
  const seNego = form.ncSeNegoFirmar && form.actuacion === 'INICIA_PAS';
  return (
    <Seccion
      titulo="Firmas (opcional)"
      descripcion="La firma válida es la del papel, que ya está en la foto. Si quieres, dibuja aquí las firmas para que también salgan en los documentos que arma el sistema. Si el administrado se negó a firmar, no se firma."
    >
      <div className="grid grid-cols-2 gap-[12px] max-md:grid-cols-1">
        <PadFirma etiqueta="Firma del fiscalizador" valor={form.firmaInspector} guardada={form.firmasGuardadas.includes('INSPECTOR')} onChange={(b) => onCambio({ firmaInspector: b })} />
        <PadFirma
          etiqueta="Firma del administrado"
          valor={form.firmaAdministrado}
          guardada={form.firmasGuardadas.includes('ADMINISTRADO')}
          bloqueadoPor={seNego ? 'Se negó a firmar (marcado en la notificación de cargo)' : undefined}
          onChange={(b) => onCambio({ firmaAdministrado: b })}
        />
      </div>
    </Seccion>
  );
};
