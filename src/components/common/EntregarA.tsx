import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Input, Spinner, Textarea } from './Common';
import { PersonaActiva, TrazabilidadApi } from '../../api/trazabilidad';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/cn';

interface Props {
  /** Etapa que sigue, para el título ("Resolución"). */
  etapa: string;
  destinatarioId: string;
  comentario: string;
  onDestinatario: (id: string) => void;
  onComentario: (texto: string) => void;
  error?: string;
}

const sinTildes = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

/** Elegir a quién se entrega el expediente: todas las personas activas, con buscador. Uno mismo aparece como "(yo)". */
export const EntregarA: React.FC<Props> = ({ etapa, destinatarioId, comentario, onDestinatario, onComentario, error }) => {
  const { user } = useAuth();
  const [personas, setPersonas] = useState<PersonaActiva[] | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    TrazabilidadApi.personas()
      .then(setPersonas)
      .catch((e) => setErrorCarga(e instanceof Error ? e.message : 'No se pudo cargar la lista de personas.'));
  }, []);

  const visibles = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    return (personas ?? []).filter((p) => !q || sinTildes(`${p.nombres} ${p.cargo ?? ''} ${p.rolNombre} ${p.dni}`).includes(q));
  }, [personas, busqueda]);

  if (errorCarga) return <Alert type="error">{errorCarga}</Alert>;
  if (!personas) return <div className="py-[14px] text-center"><Spinner size={20} /></div>;

  return (
    <div className="mt-[14px] pt-[14px] border-t border-border-subtle">
      <div className="block text-[13px] font-semibold text-text-secondary mb-[6px]">Entregar el expediente a ({etapa}) *</div>
      <Input placeholder="Buscar por nombre, cargo o rol…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      <ul className={cn('list-none p-0 m-0 mb-[10px] border rounded-sm max-h-[220px] overflow-y-auto bg-white', error ? 'border-danger' : 'border-border')}>
        {visibles.length === 0 && <li className="py-[12px] px-[14px] text-[13px] text-text-muted">Nadie coincide con la búsqueda.</li>}
        {visibles.map((p) => {
          const elegido = p.id === destinatarioId;
          return (
            <li key={p.id} className="border-b border-border-subtle last:border-b-0">
              <button
                type="button"
                onClick={() => onDestinatario(p.id)}
                aria-pressed={elegido}
                className={cn('w-full text-left py-[9px] px-[14px] border-0 cursor-pointer flex items-center justify-between gap-[10px]', elegido ? 'bg-primary-50' : 'bg-transparent hover:bg-bg-subtle')}
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-text-main">
                    {p.nombres}
                    {p.dni === user?.dni ? ' (yo)' : ''}
                  </span>
                  <span className="block text-[12px] text-text-muted">{[p.cargo, p.rolNombre].filter(Boolean).join(' · ')}</span>
                </span>
                {elegido && <span className="text-primary-600 font-bold shrink-0">✓</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="text-[12px] text-danger mt-0 mb-[10px]">{error}</p>}
      <Textarea label="Comentario (opcional)" rows={2} value={comentario} onChange={(e) => onComentario(e.target.value)} placeholder="Algo que deba saber quien lo recibe" />
    </div>
  );
};
