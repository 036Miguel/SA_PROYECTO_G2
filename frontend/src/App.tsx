import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { RoleProtectedRoute } from './routes/RoleProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { HomePage } from './pages/HomePage';
import { CatalogoPage } from './pages/CatalogoPage';
import { CursoDetailPage } from './pages/CursoDetailPage';
import { ClaseDetailPage } from './pages/ClaseDetailPage';
import { AsignacionesPage } from './pages/AsignacionesPage';
import { AnaliticaPage } from './pages/AnaliticaPage';
import { CuentaPage } from './pages/CuentaPage';
import { MisSeccionesPage } from './pages/staff/MisSeccionesPage';
import { SeccionDetailPage } from './pages/staff/SeccionDetailPage';
import { AdminUsuariosPage } from './pages/admin/AdminUsuariosPage';
import { AdminCatalogoPage } from './pages/admin/AdminCatalogoPage';
import { AdminClasesPage } from './pages/admin/AdminClasesPage';
import { PlaylistsPage } from './pages/PlaylistsPage';
import { PlaylistDetailPage } from './pages/PlaylistDetailPage';
import { PlaylistPublicaPage } from './pages/PlaylistPublicaPage';
import { MisReservasAcademixPage } from './pages/MisReservasAcademixPage';
import { MisCertificacionesAcademixPage } from './pages/MisCertificacionesAcademixPage';

function ClaseDetailPorId() {
  const { claseId } = useParams<{ claseId: string }>();
  return <ClaseDetailPage key={claseId} />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Estudiante (y accesible para cualquier rol, ya que todos conservan Estudiante) */}
          <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
          <Route path="/catalogo" element={<ProtectedRoute><CatalogoPage /></ProtectedRoute>} />
          <Route path="/catalogo/curso/:cursoId" element={<ProtectedRoute><CursoDetailPage /></ProtectedRoute>} />
          <Route path="/clase/:claseId" element={<ProtectedRoute><ClaseDetailPorId /></ProtectedRoute>} />
          <Route path="/asignaciones" element={<ProtectedRoute><AsignacionesPage /></ProtectedRoute>} />
          <Route path="/analitica" element={<ProtectedRoute><AnaliticaPage /></ProtectedRoute>} />
          <Route path="/cuenta" element={<ProtectedRoute><CuentaPage /></ProtectedRoute>} />
          <Route path="/academix/reservas" element={<ProtectedRoute><MisReservasAcademixPage /></ProtectedRoute>} />
          <Route path="/academix/certificaciones" element={<ProtectedRoute><MisCertificacionesAcademixPage /></ProtectedRoute>} />

          <Route path="/playlists" element={<ProtectedRoute><PlaylistsPage /></ProtectedRoute>} />
          <Route path="/playlists/:playlistId" element={<ProtectedRoute><PlaylistDetailPage /></ProtectedRoute>} />
          <Route path="/p/:slug" element={<ProtectedRoute><PlaylistPublicaPage /></ProtectedRoute>} />

          {/* Catedratico / Auxiliar */}
          <Route
            path="/secciones"
            element={
              <RoleProtectedRoute allowedRoles={['Catedratico', 'Auxiliar', 'Admin']}>
                <MisSeccionesPage />
              </RoleProtectedRoute>
            }
          />
          <Route
            path="/secciones/:seccionId"
            element={
              <RoleProtectedRoute allowedRoles={['Catedratico', 'Auxiliar', 'Admin']}>
                <SeccionDetailPage />
              </RoleProtectedRoute>
            }
          />

          {/* Admin */}
          <Route
            path="/admin/usuarios"
            element={
              <RoleProtectedRoute allowedRoles={['Admin']}>
                <AdminUsuariosPage />
              </RoleProtectedRoute>
            }
          />
          <Route
            path="/admin/catalogo"
            element={
              <RoleProtectedRoute allowedRoles={['Admin']}>
                <AdminCatalogoPage />
              </RoleProtectedRoute>
            }
          />
          <Route
            path="/admin/clases"
            element={
              <RoleProtectedRoute allowedRoles={['Admin']}>
                <AdminClasesPage />
              </RoleProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
