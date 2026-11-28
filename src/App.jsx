import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import PublicLayout, { ConfigProvider } from './components/PublicLayout.jsx';
import { Spinner, ToastProvider } from './components/ui.jsx';
import Home from './pages/public/Home.jsx';
import { Historia, Carta, Vinos, Galeria, Contacto, NotFound } from './pages/public/Content.jsx';
import Reservas, { GestionReserva } from './pages/public/Reservas.jsx';
import CartaQR from './pages/public/CartaQR.jsx';
import { Privacidad, AvisoLegal, Cookies } from './pages/public/Legal.jsx';

// El panel se carga aparte: los visitantes de la web no descargan su código.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard.jsx'));
const AdminReservas = lazy(() => import('./pages/admin/Reservas.jsx'));
const AdminCarta = lazy(() => import('./pages/admin/Carta.jsx'));
const AdminAsistente = lazy(() => import('./pages/admin/Asistente.jsx'));
const AdminConfig = lazy(() => import('./pages/admin/Configuracion.jsx'));
const AdminActividad = lazy(() => import('./pages/admin/Actividad.jsx'));

export default function App() {
  return (
    <ToastProvider>
      <ConfigProvider>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route index element={<Home />} />
              <Route path="historia" element={<Historia />} />
              <Route path="carta" element={<Carta />} />
              <Route path="vinos" element={<Vinos />} />
              <Route path="galeria" element={<Galeria />} />
              <Route path="contacto" element={<Contacto />} />
              <Route path="reservas" element={<Reservas />} />
              <Route path="reserva/:token" element={<GestionReserva />} />
              <Route path="privacidad" element={<Privacidad />} />
              <Route path="aviso-legal" element={<AvisoLegal />} />
              <Route path="cookies" element={<Cookies />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="carta-qr" element={<CartaQR />} />
            <Route path="qr" element={<CartaQR />} />
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="reservas" element={<AdminReservas />} />
              <Route path="carta" element={<AdminCarta />} />
              <Route path="asistente" element={<AdminAsistente />} />
              <Route path="configuracion" element={<AdminConfig />} />
              <Route path="actividad" element={<AdminActividad />} />
            </Route>
          </Routes>
        </Suspense>
      </ConfigProvider>
    </ToastProvider>
  );
}
