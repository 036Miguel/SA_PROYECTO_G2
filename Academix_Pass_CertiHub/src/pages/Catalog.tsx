import { useState } from 'react';
import { events, categoryLabels, type EventCategory, type AcademicEvent } from '../data/events';

interface CatalogProps {
  onReserve: (event: AcademicEvent) => void;
}

const allCategories: EventCategory[] = ['workshop', 'conference', 'lab', 'certification'];

function SlotBar({ total, available }: { total: number; available: number }) {
  const pct = (available / total) * 100;
  const color = pct <= 15 ? '#e05a4a' : pct <= 40 ? '#e8a83a' : 'var(--accent)';
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
          CUPOS
        </span>
        <span className="text-xs font-semibold" style={{ color, fontFamily: 'var(--font-mono)' }}>
          {available}/{total}
        </span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}

function CategoryBadge({ category }: { category: EventCategory }) {
  const styles: Record<EventCategory, { bg: string; text: string }> = {
    workshop: { bg: 'rgba(47,93,124,0.12)', text: 'var(--primary)' },
    conference: { bg: 'rgba(126,200,227,0.2)', text: '#1a6a8a' },
    lab: { bg: 'rgba(74,143,168,0.12)', text: '#2d6a82' },
    certification: { bg: 'rgba(26,61,84,0.12)', text: '#1a3d54' },
  };
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
      style={{ background: styles[category].bg, color: styles[category].text, fontFamily: 'var(--font-mono)', letterSpacing: '0.05em' }}
    >
      {categoryLabels[category].toUpperCase()}
    </span>
  );
}

function EventCard({ event, onReserve }: { event: AcademicEvent; onReserve: (e: AcademicEvent) => void }) {
  const [hovered, setHovered] = useState(false);
  const soldOut = event.availableSlots === 0;

  return (
    <div
      className="rounded-xl overflow-hidden transition-all duration-300 cursor-pointer"
      style={{
        background: 'var(--card)',
        border: `1px solid ${hovered ? 'var(--accent)' : 'var(--border)'}`,
        boxShadow: hovered ? '0 8px 32px rgba(47,93,124,0.12)' : '0 2px 8px rgba(47,93,124,0.04)',
        transform: hovered ? 'translateY(-2px)' : 'none',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <CategoryBadge category={event.category} />
          <span className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
            {event.credits} cr.
          </span>
        </div>

        <div>
          <h3 className="font-display text-lg leading-snug mb-1" style={{ color: 'var(--foreground)' }}>
            {event.title}
          </h3>
          <p className="text-xs font-medium" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
            {event.course}
          </p>
        </div>

        <p className="text-sm leading-relaxed line-clamp-2" style={{ color: 'var(--muted-foreground)' }}>
          {event.description}
        </p>

        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            style={{ background: 'var(--secondary)', color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}
          >
            {event.speaker.avatar}
          </div>
          <div>
            <div className="text-sm font-semibold leading-none" style={{ color: 'var(--foreground)' }}>
              {event.speaker.name}
            </div>
            <div className="text-xs mt-0.5 leading-none" style={{ color: 'var(--muted-foreground)' }}>
              {event.speaker.title}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 py-3" style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>FECHA</div>
            <div className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {new Date(event.date).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>HORA / DURACIÓN</div>
            <div className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {event.time} · {event.duration}
            </div>
          </div>
          <div className="col-span-2">
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>LUGAR</div>
            <div className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {event.location}
            </div>
          </div>
        </div>

        {event.prerequisites.length > 0 && (
          <div>
            <div className="text-xs mb-1.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>PRERREQUISITOS</div>
            <div className="flex flex-wrap gap-1">
              {event.prerequisites.map((p) => (
                <span key={p} className="text-xs px-2 py-0.5 rounded" style={{ background: 'var(--secondary)', color: 'var(--primary)' }}>
                  {p}
                </span>
              ))}
            </div>
          </div>
        )}

        <SlotBar total={event.totalSlots} available={event.availableSlots} />

        <button
          onClick={() => !soldOut && onReserve(event)}
          disabled={soldOut}
          className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all duration-200"
          style={{
            background: soldOut ? 'var(--border)' : 'var(--primary)',
            color: soldOut ? 'var(--muted-foreground)' : 'white',
            cursor: soldOut ? 'not-allowed' : 'pointer',
          }}
          onMouseEnter={(e) => { if (!soldOut) (e.currentTarget as HTMLButtonElement).style.background = '#1a3d54'; }}
          onMouseLeave={(e) => { if (!soldOut) (e.currentTarget as HTMLButtonElement).style.background = 'var(--primary)'; }}
        >
          {soldOut ? 'Sin cupos disponibles' : 'Reservar cupo'}
        </button>
      </div>
    </div>
  );
}

export default function Catalog({ onReserve }: CatalogProps) {
  const [filter, setFilter] = useState<EventCategory | 'all'>('all');
  const [search, setSearch] = useState('');

  const filtered = events.filter((e) => {
    const matchCat = filter === 'all' || e.category === filter;
    const matchSearch = search.trim() === '' ||
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      e.speaker.name.toLowerCase().includes(search.toLowerCase()) ||
      e.course.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const stats = {
    total: events.length,
    available: events.filter((e) => e.availableSlots > 0).length,
    slots: events.reduce((a, e) => a + e.availableSlots, 0),
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-semibold mb-1" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}>
            CATÁLOGO ACADÉMICO — 2026
          </p>
          <h1 className="font-display text-4xl" style={{ color: 'var(--foreground)' }}>
            Eventos Disponibles
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted-foreground)' }}>
            Talleres, conferencias, laboratorios y exámenes de certificación vinculados a tus cursos YOUSAC.
          </p>
        </div>
        <div className="flex gap-4">
          {[
            { label: 'Eventos', value: stats.total },
            { label: 'Disponibles', value: stats.available },
            { label: 'Cupos libres', value: stats.slots },
          ].map((s) => (
            <div key={s.label} className="text-center px-5 py-3 rounded-xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
              <div className="font-display text-3xl" style={{ color: 'var(--primary)' }}>{s.value}</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>{s.label.toUpperCase()}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Buscar por título, ponente o curso..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2.5 rounded-lg text-sm outline-none transition-all"
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            color: 'var(--foreground)',
          }}
          onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--accent)')}
          onBlur={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
        />
        <div className="flex gap-2 flex-wrap">
          {(['all', ...allCategories] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className="px-3 py-2 rounded-lg text-xs font-semibold transition-all"
              style={{
                background: filter === cat ? 'var(--primary)' : 'var(--card)',
                color: filter === cat ? 'white' : 'var(--muted-foreground)',
                border: `1px solid ${filter === cat ? 'var(--primary)' : 'var(--border)'}`,
                fontFamily: 'var(--font-mono)',
                letterSpacing: '0.05em',
              }}
            >
              {cat === 'all' ? 'TODOS' : categoryLabels[cat].toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-24" style={{ color: 'var(--muted-foreground)' }}>
          <div className="text-5xl mb-4 font-mono">◎</div>
          <p className="text-lg">No se encontraron eventos</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((e) => (
            <EventCard key={e.id} event={e} onReserve={onReserve} />
          ))}
        </div>
      )}
    </div>
  );
}
