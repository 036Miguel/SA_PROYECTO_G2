type Page = 'catalog' | 'reservation' | 'verification';

interface NavbarProps {
  current: Page;
  onChange: (p: Page) => void;
}

const links: { id: Page; label: string; icon: string }[] = [
  { id: 'catalog', label: 'Catálogo', icon: '◈' },
  { id: 'reservation', label: 'Reservar Cupo', icon: '⊡' },
  { id: 'verification', label: 'Verificar Diploma', icon: '◉' },
];

export default function Navbar({ current, onChange }: NavbarProps) {
  return (
    <header style={{ background: 'var(--primary)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
      <div className="max-w-7xl mx-auto px-6 py-0 flex items-center justify-between h-16">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold"
            style={{ background: 'var(--accent)', color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}
          >
            YA
          </div>
          <div>
            <div className="font-display text-white text-lg leading-none">YOUSAC</div>
            <div className="text-xs leading-none" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em' }}>
              Academix Pass & CertiHub
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-1">
          {links.map((l) => (
            <button
              key={l.id}
              onClick={() => onChange(l.id)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
              style={{
                background: current === l.id ? 'rgba(126,200,227,0.2)' : 'transparent',
                color: current === l.id ? 'var(--accent)' : 'rgba(255,255,255,0.7)',
                borderBottom: current === l.id ? '2px solid var(--accent)' : '2px solid transparent',
              }}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85em' }}>{l.icon}</span>
              {l.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: 'rgba(126,200,227,0.25)', color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}
          >
            E
          </div>
          <div className="text-sm text-white/70">Estudiante</div>
        </div>
      </div>
    </header>
  );
}
