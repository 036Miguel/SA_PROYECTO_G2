import { Navigate } from 'react-router-dom';
import { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Igual que ProtectedRoute, pero ademas exige que el usuario tenga
 * alguno de los roles indicados. El backend (requireRole en el
 * Gateway) es quien realmente aplica el control de acceso — esto es
 * solo UX: evita que alguien sin el rol vea una pantalla que de todas
 * formas el backend le rechazaria.
 */
export function RoleProtectedRoute({
allowedRoles,
children,
}: {
allowedRoles: string[];
children: ReactNode;
}) {
const { user, loading } = useAuth();

if (loading) {
    return (
    <div className="flex h-screen items-center justify-center bg-brand-100 text-brand-700">
        Verificando permisos…
    </div>
    );
}

if (!user) {
    return <Navigate to="/login" replace />;
}

const tieneAcceso = user.roles.some((r) => allowedRoles.includes(r));
if (!tieneAcceso) {
    return <Navigate to="/" replace />;
}

return <>{children}</>;
}
