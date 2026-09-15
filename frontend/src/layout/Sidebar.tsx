import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutGrid,
  LibraryBig,
  ClipboardList,
  BarChart3,
  UserRound,
  Layers,
  ChevronLeft,
  ChevronRight,
  School,
  ShieldCheck,
  FileSpreadsheet,
  ListVideo,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Items que ve TODO rol, en este orden fijo. "Cuenta" queda deliberadamente
// fuera de esta lista base: siempre se agrega al final, despues de
// cualquier item especifico de rol (ver mas abajo).
const NAV_ITEMS_BASE = [
  { to: '/', label: 'Inicio', icon: LayoutGrid },
  { to: '/catalogo', label: 'Catálogo', icon: LibraryBig },
  { to: '/analitica', label: 'Analítica', icon: BarChart3 },
  { to: '/playlists', label: 'Playlists', icon: ListVideo },
];

const ITEM_ASIGNACIONES = { to: '/asignaciones', label: 'Asignaciones', icon: ClipboardList };
const ITEM_CUENTA = { to: '/cuenta', label: 'Cuenta', icon: UserRound };

export function Sidebar() {
  const { user, perfil } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const roles = user?.roles ?? [];
  const rolPrincipal = roles[0] ?? 'Estudiante';
  const nombreCompleto = perfil ? `${perfil.nombre} ${perfil.apellido}`.trim() : `Usuario #${user?.usuarioId ?? ''}`;
  const iniciales = perfil
    ? `${perfil.nombre[0] ?? ''}${perfil.apellido[0] ?? ''}`.toUpperCase() || 'US'
    : 'US';

  const esAdmin = roles.includes('Admin');
  const esCatedraticoOAuxiliar = roles.includes('Catedratico') || roles.includes('Auxiliar');
  // "Asignaciones" es una vista de estudiante (mis cursos inscritos,
  // mi historial) — no tiene sentido para quien administra o dicta
  // secciones, aunque tecnicamente conserve el rol base Estudiante.
  const mostrarAsignaciones = !esAdmin && !esCatedraticoOAuxiliar;

  const navItems = [...NAV_ITEMS_BASE];

  if (esCatedraticoOAuxiliar) {
    navItems.splice(2, 0, { to: '/secciones', label: 'Mis Secciones', icon: School });
  }
  if (mostrarAsignaciones) {
    navItems.splice(2, 0, ITEM_ASIGNACIONES);
  }
  if (esAdmin) {
    navItems.push({ to: '/admin/usuarios', label: 'Usuarios', icon: ShieldCheck });
    navItems.push({ to: '/admin/catalogo', label: 'Catálogo Académico', icon: School });
    navItems.push({ to: '/admin/clases', label: 'Catálogo de Clases', icon: FileSpreadsheet });
  }

  // "Cuenta" siempre al final, sin importar el rol.
  navItems.push(ITEM_CUENTA);

  return (
    <aside
      className={`flex h-screen flex-shrink-0 flex-col bg-brand-950 text-white transition-all duration-200 ${collapsed ? 'w-20' : 'w-60'
        }`}
    >
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-brand-300">
          <Layers className="h-5 w-5 text-brand-950" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold leading-tight">AcadémicaVOD</p>
            <p className="truncate text-[11px] leading-tight text-brand-100/60">
              Facultad de Ingeniería
            </p>
          </div>
        )}
      </div>

      <nav className="mt-2 flex-1 space-y-1 overflow-y-auto px-3" aria-label="Navegación principal">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            title={label}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive
                ? 'bg-brand-700 text-white'
                : 'text-brand-100/70 hover:bg-brand-900 hover:text-white'
              }`
            }
          >
            <Icon className="h-4 w-4 flex-shrink-0" />
            {!collapsed && label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-brand-300 text-sm font-bold text-brand-950">
            {iniciales}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{nombreCompleto}</p>
              <p className="truncate text-xs text-brand-100/60">{rolPrincipal}</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 py-2 text-xs font-medium text-brand-100/80 hover:bg-brand-900"
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          {!collapsed && 'Colapsar'}
        </button>
      </div>
    </aside>
  );
}
