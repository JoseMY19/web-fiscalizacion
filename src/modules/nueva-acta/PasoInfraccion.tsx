import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Input, Select, Spinner } from '../../components/common/Common';
import { CuisCatalogoItem, DigitalizacionApi, EscalaCuis } from '../../api/digitalizacion';
import { Seccion } from './campos';
import { FormNuevaActa } from './tipos';

interface Props {
  form: FormNuevaActa;
  onCambio: (p: Partial<FormNuevaActa>) => void;
}

const etiquetaEscala = (e: EscalaCuis) => `${e.escala}${e.condicion ? ` · ${e.condicion}` : ''} · ${e.porcentaje}% de la UIT`;

/** Elige los códigos de infracción del catálogo CUIS (el mismo del celular). Un código puede tener varias escalas. */
export const PasoInfraccion: React.FC<Props> = ({ form, onCambio }) => {
  const [catalogo, setCatalogo] = useState<CuisCatalogoItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState('');

  useEffect(() => {
    DigitalizacionApi.catalogoCuis()
      .then(setCatalogo)
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo CUIS.'));
  }, []);

  const resultados = useMemo(() => {
    const q = texto.trim().toLowerCase();
    if (!catalogo || q.length < 2) return [];
    const elegidos = new Set(form.cuis.map((c) => c.item.id));
    return catalogo.filter((c) => !elegidos.has(c.id) && (c.codigo.toLowerCase().includes(q) || (c.descripcion ?? '').toLowerCase().includes(q))).slice(0, 25);
  }, [catalogo, texto, form.cuis]);

  const agregar = (item: CuisCatalogoItem) => {
    onCambio({ cuis: [...form.cuis, { item, escalaId: item.escalas.length === 1 ? item.escalas[0].id : '' }] });
    setTexto('');
  };

  return (
    <Seccion
      titulo="Infracción (catálogo CUIS)"
      descripcion={form.actuacion === 'INICIA_PAS' ? 'Obligatoria: define la multa.' : 'Opcional en exhortación y constatación; agrégala si el acta la menciona.'}
    >
      {error && <Alert type="error">{error}</Alert>}
      {!catalogo && !error && (
        <div className="py-[20px] text-center">
          <Spinner size={22} />
        </div>
      )}

      {catalogo && (
        <>
          <Input
            label="Buscar por código o descripción"
            placeholder="Ej. 7.01.06 o clausura"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            helperText="Algunos códigos de la ordenanza se repiten con infracciones distintas: lee la descripción antes de elegir."
          />
          {resultados.length > 0 && (
            <ul className="list-none p-0 m-0 mb-[16px] border border-border rounded-sm max-h-[260px] overflow-y-auto bg-white">
              {resultados.map((c) => (
                <li key={c.id} className="border-b border-border-subtle last:border-b-0">
                  <button
                    type="button"
                    onClick={() => agregar(c)}
                    className="w-full text-left py-[10px] px-[12px] bg-transparent border-0 cursor-pointer hover:bg-bg-subtle"
                  >
                    <span className="font-mono font-bold text-[13px] text-text-main">{c.codigo}</span>
                    <span className="text-[12.5px] text-text-secondary"> — {c.descripcion || 'Sin descripción'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {form.cuis.length === 0 ? (
        <p className="text-[13px] text-text-muted">Aún no elegiste ninguna infracción.</p>
      ) : (
        <div className="flex flex-col gap-[10px]">
          {form.cuis.map((c, i) => (
            <div key={c.item.id} className="border border-border rounded-md p-[12px] bg-white">
              <div className="flex items-start justify-between gap-[10px]">
                <div>
                  <span className="font-mono font-bold text-[13px] text-text-main">{c.item.codigo}</span>
                  <div className="text-[12.5px] text-text-secondary">{c.item.descripcion || 'Sin descripción'}</div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onCambio({ cuis: form.cuis.filter((_, j) => j !== i) })}>
                  Quitar
                </Button>
              </div>
              {c.item.escalas.length > 0 && (
                <div className="mt-[10px]">
                  <Select
                    label="Escala *"
                    value={c.escalaId}
                    onChange={(e) => onCambio({ cuis: form.cuis.map((x, j) => (j === i ? { ...x, escalaId: e.target.value } : x)) })}
                  >
                    <option value="">Elige la escala que corresponde…</option>
                    {c.item.escalas.map((e) => (
                      <option key={e.id} value={e.id}>
                        {etiquetaEscala(e)}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              {c.item.sugiereValorizacionObra && (
                <p className="text-[12px] text-text-muted m-0">Este código es de urbanismo: suele llevar acta de valorización de obra (paso siguiente).</p>
              )}
            </div>
          ))}
        </div>
      )}
    </Seccion>
  );
};
