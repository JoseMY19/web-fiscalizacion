import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/common/Common';

interface Props {
  etiqueta: string;
  /** Firma ya dibujada (se vuelve a pintar si se cambia de paso y se regresa). */
  valor: Blob | null;
  onChange: (firma: Blob | null) => void;
  /** Ya hay una firma guardada en el servidor: la que se dibuje aquí la reemplaza. */
  guardada?: boolean;
  /** Si se da, el recuadro no se puede usar y se muestra este aviso (por ejemplo, se negó a firmar). */
  bloqueadoPor?: string;
}

/** Recuadro para firmar con el dedo, lápiz óptico o mouse. Entrega la firma como imagen PNG con fondo transparente. */
export const PadFirma: React.FC<Props> = ({ etiqueta, valor, onChange, guardada, bloqueadoPor }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dibujando = useRef(false);
  const [vacio, setVacio] = useState(!valor);

  // Ajusta la resolución al tamaño real del recuadro (si no, el trazo sale borroso) y repinta la firma previa.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111827';
    if (valor) {
      createImageBitmap(valor).then((img) => ctx.drawImage(img, 0, 0, c.offsetWidth, c.offsetHeight)).catch(() => undefined);
    }
    // Solo al montar: después el trazo vive en el propio recuadro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const punto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const empezar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (bloqueadoPor) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dibujando.current = true;
    const ctx = e.currentTarget.getContext('2d');
    const { x, y } = punto(e);
    ctx?.beginPath();
    ctx?.moveTo(x, y);
    // Un toque sin mover también deja un punto.
    ctx?.lineTo(x + 0.01, y + 0.01);
    ctx?.stroke();
  };

  const mover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dibujando.current) return;
    const ctx = e.currentTarget.getContext('2d');
    const { x, y } = punto(e);
    ctx?.lineTo(x, y);
    ctx?.stroke();
  };

  const terminar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dibujando.current) return;
    dibujando.current = false;
    setVacio(false);
    e.currentTarget.toBlob((b) => onChange(b), 'image/png');
  };

  const limpiar = () => {
    const c = canvas.current;
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    setVacio(true);
    onChange(null);
  };

  return (
    <div className="border border-border rounded-md p-[14px] bg-white">
      <div className="flex items-center justify-between gap-[10px] flex-wrap mb-[8px]">
        <div className="text-[13px] font-bold text-text-main">
          {etiqueta}
          {guardada && !valor && <span className="text-success font-normal"> · ya hay una guardada</span>}
        </div>
        <Button size="sm" variant="secondary" onClick={limpiar} disabled={vacio || !!bloqueadoPor}>
          Borrar
        </Button>
      </div>
      <div className="relative">
        <canvas
          ref={canvas}
          onPointerDown={empezar}
          onPointerMove={mover}
          onPointerUp={terminar}
          onPointerCancel={terminar}
          aria-label={`Recuadro de firma: ${etiqueta}`}
          className={`block w-full h-[150px] rounded-sm border border-dashed border-border-dark touch-none ${bloqueadoPor ? 'bg-bg-subtle cursor-not-allowed' : 'bg-white cursor-crosshair'}`}
        />
        {(vacio || bloqueadoPor) && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-[13px] text-text-light text-center px-[12px]">
            {bloqueadoPor ?? 'Firma aquí con el dedo, lápiz óptico o mouse'}
          </div>
        )}
      </div>
    </div>
  );
};
