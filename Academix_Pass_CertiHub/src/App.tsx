import { useState } from 'react';
import Navbar from './components/Navbar';
import Catalog from './pages/Catalog';
import Reservation from './pages/Reservation';
import Verification from './pages/Verification';
import type { AcademicEvent } from './data/events';

type Page = 'catalog' | 'reservation' | 'verification';

export default function App() {
  const [page, setPage] = useState<Page>('catalog');
  const [preselected, setPreselected] = useState<AcademicEvent | null>(null);

  const handleReserve = (event: AcademicEvent) => {
    setPreselected(event);
    setPage('reservation');
  };

  const handleNav = (p: Page) => {
    if (p !== 'reservation') setPreselected(null);
    setPage(p);
  };

  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>
      <Navbar current={page} onChange={handleNav} />
      <main className="pb-16">
        {page === 'catalog' && <Catalog onReserve={handleReserve} />}
        {page === 'reservation' && <Reservation preselected={preselected} />}
        {page === 'verification' && <Verification />}
      </main>
      <footer
        className="py-4 text-center text-xs"
        style={{
          borderTop: '1px solid var(--border)',
          color: 'var(--muted-foreground)',
          fontFamily: 'var(--font-mono)',
          background: 'var(--card)',
        }}
      >
        YOUSAC Academix Pass & CertiHub · Arquitectura SOA · Servicio de Talleres · Servicio de Reservas · Servicio de Certificados
      </footer>
    </div>
  );
}
