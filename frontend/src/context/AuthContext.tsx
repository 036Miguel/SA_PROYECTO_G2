import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { authApi } from '../api/authApi';
import { SessionUser } from '../types';

export interface Perfil {
  usuarioId: string;
  correoInstitucional: string;
  nombre: string;
  apellido: string;
  carnet: string;
  carrera: string;
  semestreActual: number;
}

interface AuthContextValue {
  user: SessionUser | null;
  perfil: Perfil | null;
  loading: boolean;
  login: (correo: string, password: string) => Promise<{ success: boolean; message: string }>;
  loginWithGoogle: (idToken: string) => Promise<{ success: boolean; message: string }>;
  logout: () => Promise<void>;
  refetchPerfil: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [loading, setLoading] = useState(true);

  const cargarPerfil = useCallback(async () => {
    const res = await authApi.getMe();
    if (res.ok && res.data.found) {
      setPerfil({
        usuarioId: res.data.usuarioId,
        correoInstitucional: res.data.correoInstitucional,
        nombre: res.data.nombre,
        apellido: res.data.apellido,
        carnet: res.data.carnet,
        carrera: res.data.carrera,
        semestreActual: res.data.semestreActual,
      });
    }
  }, []);

  useEffect(() => {
    authApi
      .session()
      .then(async (res) => {
        if (res.ok && res.data.success && res.data.usuarioId) {
          setUser({ usuarioId: res.data.usuarioId, roles: res.data.roles ?? [] });
          await cargarPerfil();
        }
      })
      .finally(() => setLoading(false));
  }, [cargarPerfil]);

  async function login(correo: string, password: string) {
    const res = await authApi.login({ correoInstitucional: correo, password });
    if (res.ok && res.data.success && res.data.usuarioId) {
      setUser({ usuarioId: res.data.usuarioId, roles: res.data.roles ?? [] });
      await cargarPerfil();
    }
    return { success: res.data.success, message: res.data.message };
  }

  async function loginWithGoogle(idToken: string) {
    const res = await authApi.loginWithGoogle(idToken);
    if (res.ok && res.data.success && res.data.usuarioId) {
      setUser({ usuarioId: res.data.usuarioId, roles: res.data.roles ?? [] });
      await cargarPerfil();
    }
    return { success: res.data.success, message: res.data.message };
  }

  async function logout() {
    await authApi.logout();
    setUser(null);
    setPerfil(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, perfil, loading, login, loginWithGoogle, logout, refetchPerfil: cargarPerfil }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
