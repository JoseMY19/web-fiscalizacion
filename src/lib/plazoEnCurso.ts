import { ApiError } from '../api/client';

/** La persona vio el aviso del plazo y decidió no continuar. No es un error: no se muestra nada. */
export class AccionCanceladaError extends Error {
  constructor() {
    super('Acción cancelada');
    this.name = 'AccionCanceladaError';
  }
}

export const esPlazoEnCurso = (e: unknown): e is ApiError => e instanceof ApiError && e.codigo === 'PLAZO_EN_CURSO';

type Confirmar = (opciones: { title?: string; message: string; confirmLabel?: string; cancelLabel?: string; variant?: 'primary' | 'danger' }) => Promise<boolean>;

/**
 * Los plazos legales no bloquean: si el servidor avisa que uno todavía corre, se muestra el aviso y la persona
 * decide. Si continúa, la acción se repite confirmando el plazo (y el servidor deja constancia de quién avanzó).
 * Si no continúa, lanza AccionCanceladaError para que quien llama no muestre un éxito.
 */
export async function conAvisoDePlazo<T>(confirmar: Confirmar, accion: (confirmarPlazo: boolean) => Promise<T>): Promise<T> {
  try {
    return await accion(false);
  } catch (e) {
    if (!esPlazoEnCurso(e)) throw e;
    const seguir = await confirmar({
      title: 'El plazo todavía corre',
      message: `${e.message}\n\nPuedes continuar, pero quedará registrado a tu nombre que se avanzó antes de que venciera. ¿Continuar?`,
      confirmLabel: 'Continuar de todas formas',
      cancelLabel: 'Esperar',
      variant: 'danger',
    });
    if (!seguir) throw new AccionCanceladaError();
    return accion(true);
  }
}
