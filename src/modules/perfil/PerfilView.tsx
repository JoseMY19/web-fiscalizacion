import React, { useEffect, useState } from 'react';
import { Alert, Button, Card } from '../../components/common/Common';
import { PageHeader } from '../../components/common/PageKit';
import { Avatar } from '../../components/common/Avatar';
import { CambiarContrasenaModal } from '../auth/CambiarContrasenaModal';
import { Usuario, UsuariosApi } from '../../api/usuarios';
import { BASE_URL, getToken } from '../../api/client';
import { formatearFechaHora } from '../../lib/fechas';

const Dato: React.FC<{ etiqueta: string; valor?: string | null; mono?: boolean }> = ({ etiqueta, valor, mono }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-bold uppercase tracking-[0.6px] text-text-muted mb-[2px]">{etiqueta}</dt>
    <dd className={`m-0 text-[14px] text-text-main break-words ${mono ? 'font-mono' : ''}`}>{valor || '—'}</dd>
  </div>
);

/** Cada persona ve aquí sus datos, su foto y su firma, y desde aquí cambia su contraseña. */
export const PerfilView: React.FC = () => {
  const [perfil, setPerfil] = useState<Usuario | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: 'success' | 'warning'; texto: string } | null>(null);
  const [versionFoto, setVersionFoto] = useState(0);
  const [actualizandoFoto, setActualizandoFoto] = useState(false);
  const [contrasenaAbierta, setContrasenaAbierta] = useState(false);
  const [firmaUrl, setFirmaUrl] = useState<string | null>(null);

  useEffect(() => {
    UsuariosApi.miPerfil()
      .then(setPerfil)
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudo cargar tu perfil.'));
  }, []);

  // La firma propia se guarda desde la app de campo; aquí solo se muestra.
  useEffect(() => {
    let vigente = true;
    let url: string | null = null;
    const token = getToken();
    fetch(`${BASE_URL}/auth/me/firma`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async (res) => (res.ok ? URL.createObjectURL(await res.blob()) : null))
      .then((u) => {
        url = u;
        if (vigente) setFirmaUrl(u);
        else if (u) URL.revokeObjectURL(u);
      })
      .catch(() => undefined);
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  const actualizarFoto = async () => {
    setActualizandoFoto(true);
    setMensaje(null);
    try {
      const r = await UsuariosApi.sincronizarMiFoto();
      if (r.fotoGuardada) {
        setVersionFoto((v) => v + 1);
        setMensaje({ tipo: 'success', texto: 'Tu foto se actualizó con la de Gestionate.' });
      } else {
        setMensaje({ tipo: 'warning', texto: 'No hay una foto tuya en Gestionate para traer.' });
      }
    } catch (e) {
      setMensaje({ tipo: 'warning', texto: e instanceof Error ? e.message : 'No se pudo actualizar la foto.' });
    } finally {
      setActualizandoFoto(false);
    }
  };

  return (
    <div>
      <PageHeader etiqueta="Cuenta" titulo="Mi perfil" descripcion="Tus datos en el sistema, tu foto y tu contraseña." />

      {error && <Alert type="error">{error}</Alert>}
      {mensaje && <Alert type={mensaje.tipo}>{mensaje.texto}</Alert>}

      {perfil && (
        <div className="grid grid-cols-[320px_1fr] gap-[20px] max-lg:grid-cols-1 items-start">
          <Card>
            <div className="flex flex-col items-center text-center gap-[12px]">
              <Avatar
                nombre={perfil.nombres}
                cargarFoto={() => UsuariosApi.miFotoUrl()}
                clave={versionFoto}
                className="w-[132px] h-[132px] bg-linear-to-br from-blue-500 to-blue-800 text-white text-[48px] ring-4 ring-white shadow-md"
              />
              <div>
                <div className="text-[16px] font-bold text-text-main">{perfil.nombres}</div>
                <div className="text-[13px] text-text-muted">{perfil.rol?.nombre}</div>
              </div>
              <Button variant="secondary" size="sm" onClick={actualizarFoto} loading={actualizandoFoto}>
                Actualizar foto desde Gestionate
              </Button>
              <p className="text-[12px] text-text-muted m-0">La foto sale de tu ficha en Gestionate (Recursos Humanos). Para cambiarla, pídelo allí.</p>
            </div>
          </Card>

          <div className="flex flex-col gap-[20px]">
            <Card title="Mis datos">
              <dl className="grid grid-cols-2 gap-[16px] m-0 max-sm:grid-cols-1">
                <Dato etiqueta="DNI / CE (tu usuario de ingreso)" valor={perfil.dni} mono />
                <Dato etiqueta="Rol" valor={perfil.rol?.nombre} />
                <Dato etiqueta="Cargo" valor={perfil.cargo} />
                <Dato etiqueta="Correo" valor={perfil.correo} />
                <Dato etiqueta="Último ingreso" valor={perfil.ultimoAcceso ? formatearFechaHora(perfil.ultimoAcceso) : null} />
              </dl>
              <p className="text-[12px] text-text-muted mt-[14px] mb-0">Si algún dato está mal, pídele al administrador del sistema que lo corrija.</p>
            </Card>

            <Card title="Contraseña">
              <p className="text-[13px] text-text-secondary mt-0 mb-[12px]">Cámbiala cuando quieras: mínimo 8 caracteres, con letras y números.</p>
              <Button variant="secondary" onClick={() => setContrasenaAbierta(true)}>
                Cambiar mi contraseña
              </Button>
            </Card>

            <Card title="Mi firma registrada">
              {firmaUrl ? (
                <img src={firmaUrl} alt="Mi firma" className="max-h-[90px] w-auto object-contain" />
              ) : (
                <p className="text-[13px] text-text-muted m-0">Aún no tienes firma registrada. Se guarda la primera vez que firmas en la app de campo.</p>
              )}
            </Card>
          </div>
        </div>
      )}

      <CambiarContrasenaModal isOpen={contrasenaAbierta} onClose={() => setContrasenaAbierta(false)} />
    </div>
  );
};
