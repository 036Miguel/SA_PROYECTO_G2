import { useState, useEffect } from 'react';
import { events, categoryLabels, type AcademicEvent } from '../data/events';

interface ReservationProps {
  preselected?: AcademicEvent | null;
}

type Step = 'select' | 'form' | 'queue' | 'confirm';

function generateTicketId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = 'TKT-';
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) id += chars[Math.floor(Math.random() * chars.length)];
    if (i < 2) id += '-';
  }
  return id;
}

function QueueAnimation({ position, onComplete }: { position: number; onComplete: () => void }) {
  const [current, setCurrent] = useState(position);
  const [dots, setDots] = useState('.');

  useEffect(() => {
    const dotsInterval = setInterval(() => setDots((d) => (d.length >= 3 ? '.' : d + '.')), 500);
    const queue = setInterval(() => {
      setCurrent((c) => {
        if (c <= 1) {
          clearInterval(queue);
          setTimeout(onComplete, 800);
          return 0;
        }
        return c - 1;
      });
    }, 600);
    return () => { clearInterval(dotsInterval); clearInterval(queue); };
  }, [onComplete]);

  return (
    <div className="text-center space-y-8 py-8">
      <div>
        <div
          className="text-xs font-semibold mb-3 tracking-widest"
          style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}
        >
          MENSAJE BROKER — COLA DE RESERVAS
        </div>
        <div className="font-display text-2xl mb-2" style={{ color: 'var(--foreground)' }}>
          Procesando solicitud{dots}
        </div>
        <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
          Tu solicitud fue encolada en el sistema SOA. El Servicio de Reservas/Ticketing está procesando de forma asíncrona.
        </p>
      </div>

      <div className="mx-auto max-w-xs space-y-3">
        <div
          className="rounded-xl p-5 space-y-4"
          style={{ background: 'var(--secondary)', border: '1px solid var(--border)' }}
        >
          <div className="flex items-center justify-between text-xs" style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}>
            <span>POSICIÓN EN COLA</span>
            <span style={{ color: current === 0 ? '#22c55e' : 'var(--foreground)' }}>
              {current === 0 ? '✓ PROCESADO' : `#${current}`}
            </span>
          </div>

          <div className="space-y-1.5">
            {Array.from({ length: Math.min(5, position) }).map((_, i) => {
              const pos = i + 1;
              const done = pos > current;
              return (
                <div key={i} className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full transition-all duration-300"
                    style={{ background: done ? 'var(--accent)' : 'var(--muted)', opacity: done ? 1 : 0.4 }}
                  />
                  <div
                    className="flex-1 h-1.5 rounded-full transition-all duration-500"
                    style={{ background: done ? 'var(--accent)' : 'var(--border)' }}
                  />
                  <span className="text-xs w-4" style={{ fontFamily: 'var(--font-mono)', color: done ? 'var(--accent)' : 'var(--muted-foreground)' }}>
                    {done ? '✓' : `${pos}`}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="text-center">
            <div className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
              THROUGHPUT DEL BROKER
            </div>
            <div className="text-lg font-semibold" style={{ color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
              ~2,400 msg/s
            </div>
          </div>
        </div>

        <div className="text-xs text-center" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
          Arquitectura SOA · Apache Kafka · Partición P-{Math.floor(Math.random() * 8)}
        </div>
      </div>

      <div className="flex justify-center gap-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-2 h-2 rounded-full"
            style={{
              background: 'var(--accent)',
              animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </div>
      <style>{`@keyframes bounce { 0%,100%{transform:translateY(0);opacity:.4} 50%{transform:translateY(-8px);opacity:1} }`}</style>
    </div>
  );
}

function TicketConfirm({ event, ticketId, studentName, onDone }: {
  event: AcademicEvent;
  ticketId: string;
  studentName: string;
  onDone: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="text-4xl mb-3">✓</div>
        <div className="font-display text-2xl mb-1" style={{ color: 'var(--foreground)' }}>¡Cupo reservado!</div>
        <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
          Tu acreditación fue emitida por el Servicio de Certificados.
        </p>
      </div>

      <div
        className="rounded-2xl overflow-hidden"
        style={{ border: '2px dashed var(--accent)', background: 'var(--card)' }}
      >
        <div className="px-6 py-4" style={{ background: 'var(--primary)' }}>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}>
                YOUSAC · ACADEMIX PASS
              </div>
              <div className="font-display text-xl text-white mt-0.5">{event.title}</div>
            </div>
            <div className="text-right">
              <div className="font-display text-white text-opacity-80 text-sm">
                {categoryLabels[event.category]}
              </div>
              <div className="text-xs" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                {event.credits} créditos
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-5 grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>ESTUDIANTE</div>
            <div className="font-semibold text-sm" style={{ color: 'var(--foreground)' }}>{studentName}</div>
          </div>
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>TICKET ID</div>
            <div className="font-semibold text-sm" style={{ color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>{ticketId}</div>
          </div>
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>FECHA</div>
            <div className="text-sm" style={{ color: 'var(--foreground)' }}>
              {new Date(event.date).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
          </div>
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>HORA</div>
            <div className="text-sm" style={{ color: 'var(--foreground)' }}>{event.time} · {event.duration}</div>
          </div>
          <div className="col-span-2">
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>LUGAR</div>
            <div className="text-sm" style={{ color: 'var(--foreground)' }}>{event.location}</div>
          </div>
          <div className="col-span-2">
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>PONENTE</div>
            <div className="text-sm" style={{ color: 'var(--foreground)' }}>{event.speaker.name} — {event.speaker.title}</div>
          </div>
        </div>

        <div
          className="px-6 py-3 flex items-center justify-between"
          style={{ borderTop: '1px dashed var(--accent)' }}
        >
          <div className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
            Emitido por Servicio de Ticketing · SOA
          </div>
          <div
            className="text-xs px-2 py-0.5 rounded"
            style={{ background: 'rgba(126,200,227,0.15)', color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}
          >
            VÁLIDO
          </div>
        </div>
      </div>

      <button
        onClick={onDone}
        className="w-full py-3 rounded-lg font-semibold transition-all"
        style={{ background: 'var(--primary)', color: 'white' }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = '#1a3d54')}
        onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.background = 'var(--primary)')}
      >
        Volver al catálogo
      </button>
    </div>
  );
}

export default function Reservation({ preselected }: ReservationProps) {
  const [step, setStep] = useState<Step>(preselected ? 'form' : 'select');
  const [selected, setSelected] = useState<AcademicEvent | null>(preselected ?? null);
  const [form, setForm] = useState({ name: '', studentId: '', email: '', program: '' });
  const [queuePos] = useState(() => Math.floor(Math.random() * 8) + 3);
  const [ticketId] = useState(generateTicketId);

  const handleSelect = (e: AcademicEvent) => { setSelected(e); setStep('form'); };
  const handleSubmit = (ev: React.FormEvent) => { ev.preventDefault(); setStep('queue'); };
  const handleQueueDone = () => setStep('confirm');
  const handleDone = () => { setSelected(null); setStep('select'); setForm({ name: '', studentId: '', email: '', program: '' }); };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <div className="mb-8">
        <p className="text-xs font-semibold mb-1" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}>
          MÓDULO DE RESERVA / TICKETING
        </p>
        <h1 className="font-display text-4xl" style={{ color: 'var(--foreground)' }}>
          Reservar Cupo
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--muted-foreground)' }}>
          Las reservas se procesan de forma asíncrona mediante un Message Broker para garantizar consistencia ante alta concurrencia.
        </p>
      </div>

      {/* Progress */}
      <div className="flex items-center gap-2 mb-8">
        {(['select', 'form', 'queue', 'confirm'] as Step[]).map((s, i) => {
          const labels: Record<Step, string> = { select: 'Elegir evento', form: 'Datos', queue: 'Cola', confirm: 'Ticket' };
          const idx = ['select', 'form', 'queue', 'confirm'].indexOf(step);
          const done = i < idx;
          const active = i === idx;
          return (
            <div key={s} className="flex items-center gap-2">
              <div className="flex items-center gap-2">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{
                    background: done ? 'var(--accent)' : active ? 'var(--primary)' : 'var(--border)',
                    color: done ? '#1a2e3b' : active ? 'white' : 'var(--muted-foreground)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {done ? '✓' : i + 1}
                </div>
                <span className="text-xs font-medium" style={{ color: active ? 'var(--foreground)' : 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                  {labels[s].toUpperCase()}
                </span>
              </div>
              {i < 3 && <div className="w-8 h-px" style={{ background: done ? 'var(--accent)' : 'var(--border)' }} />}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left panel */}
        <div className="lg:col-span-2">
          {step === 'select' && (
            <div className="space-y-3">
              <p className="text-sm font-semibold mb-4" style={{ color: 'var(--foreground)', fontFamily: 'var(--font-mono)' }}>
                SELECCIONA UN EVENTO
              </p>
              {events.map((e) => (
                <button
                  key={e.id}
                  onClick={() => e.availableSlots > 0 && handleSelect(e)}
                  disabled={e.availableSlots === 0}
                  className="w-full text-left rounded-xl p-4 transition-all duration-200"
                  style={{
                    background: selected?.id === e.id ? 'var(--secondary)' : 'var(--card)',
                    border: `1px solid ${selected?.id === e.id ? 'var(--primary)' : 'var(--border)'}`,
                    cursor: e.availableSlots === 0 ? 'not-allowed' : 'pointer',
                    opacity: e.availableSlots === 0 ? 0.5 : 1,
                  }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm truncate" style={{ color: 'var(--foreground)' }}>{e.title}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)' }}>
                        {new Date(e.date).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })} · {e.location}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono" style={{ color: e.availableSlots <= 5 ? '#e05a4a' : 'var(--accent)' }}>
                        {e.availableSlots} cupos
                      </div>
                      <div className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                        {categoryLabels[e.category].toUpperCase()}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {step === 'form' && selected && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <p className="text-sm font-semibold mb-2" style={{ color: 'var(--foreground)', fontFamily: 'var(--font-mono)' }}>
                DATOS DEL ESTUDIANTE
              </p>
              {([
                { id: 'name', label: 'Nombre completo', type: 'text', placeholder: 'Ej: Camila Fernández Ortiz' },
                { id: 'studentId', label: 'Código estudiantil', type: 'text', placeholder: 'Ej: 2023-07845' },
                { id: 'email', label: 'Correo institucional', type: 'email', placeholder: 'usuario@yousac.edu.co' },
                { id: 'program', label: 'Programa académico', type: 'text', placeholder: 'Ej: Ingeniería de Sistemas' },
              ] as const).map((f) => (
                <div key={f.id}>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--foreground)', fontFamily: 'var(--font-mono)' }}>
                    {f.label.toUpperCase()}
                  </label>
                  <input
                    type={f.type}
                    placeholder={f.placeholder}
                    value={form[f.id]}
                    onChange={(e) => setForm((p) => ({ ...p, [f.id]: e.target.value }))}
                    required
                    className="w-full px-4 py-2.5 rounded-lg text-sm outline-none transition-all"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--foreground)' }}
                    onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--accent)')}
                    onBlur={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
                  />
                </div>
              ))}

              <div
                className="rounded-lg p-3 text-xs"
                style={{ background: 'rgba(126,200,227,0.1)', border: '1px solid rgba(126,200,227,0.3)', color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}
              >
                Al confirmar, tu solicitud será encolada en el Message Broker (Kafka). El Servicio de Reservas procesará la transacción de forma asíncrona garantizando la integridad del cupo.
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('select')}
                  className="flex-1 py-2.5 rounded-lg font-semibold text-sm transition-all"
                  style={{ background: 'var(--secondary)', color: 'var(--primary)', border: '1px solid var(--border)' }}
                >
                  Volver
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg font-semibold text-sm transition-all"
                  style={{ background: 'var(--primary)', color: 'white' }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = '#1a3d54')}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.background = 'var(--primary)')}
                >
                  Confirmar y encolar →
                </button>
              </div>
            </form>
          )}

          {step === 'queue' && (
            <div className="rounded-xl p-8" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
              <QueueAnimation position={queuePos} onComplete={handleQueueDone} />
            </div>
          )}

          {step === 'confirm' && selected && (
            <TicketConfirm
              event={selected}
              ticketId={ticketId}
              studentName={form.name}
              onDone={handleDone}
            />
          )}
        </div>

        {/* Right panel — selected event summary */}
        <div className="lg:col-span-1">
          {selected ? (
            <div
              className="rounded-xl p-5 sticky top-6 space-y-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}>
                EVENTO SELECCIONADO
              </div>
              <div className="font-display text-lg leading-snug" style={{ color: 'var(--foreground)' }}>
                {selected.title}
              </div>
              <div className="space-y-2 text-sm" style={{ color: 'var(--muted-foreground)' }}>
                <div className="flex justify-between">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>CATEGORÍA</span>
                  <span>{categoryLabels[selected.category]}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>FECHA</span>
                  <span>{new Date(selected.date).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>HORA</span>
                  <span>{selected.time} ({selected.duration})</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>CRÉDITOS</span>
                  <span className="font-semibold" style={{ color: 'var(--primary)' }}>{selected.credits}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>CUPOS</span>
                  <span
                    className="font-semibold"
                    style={{ color: selected.availableSlots <= 5 ? '#e05a4a' : 'var(--accent)', fontFamily: 'var(--font-mono)' }}
                  >
                    {selected.availableSlots}/{selected.totalSlots}
                  </span>
                </div>
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                <div className="text-xs mb-1" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>PONENTE</div>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                    style={{ background: 'var(--secondary)', color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
                    {selected.speaker.avatar}
                  </div>
                  <div>
                    <div className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{selected.speaker.name}</div>
                    <div className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{selected.speaker.title}</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="rounded-xl p-8 text-center"
              style={{ background: 'var(--card)', border: '1px dashed var(--border)' }}
            >
              <div className="text-3xl mb-3" style={{ color: 'var(--muted)' }}>⊡</div>
              <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                Selecciona un evento de la lista para ver sus detalles.
              </p>
            </div>
          )}

          <div
            className="rounded-xl p-4 mt-4 text-xs space-y-2"
            style={{ background: 'rgba(47,93,124,0.06)', border: '1px solid var(--border)', fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}
          >
            <div className="font-semibold" style={{ color: 'var(--primary)' }}>SOA — SERVICIOS ACTIVOS</div>
            {[
              { name: 'Servicio de Talleres', status: 'UP' },
              { name: 'Servicio de Reservas', status: 'UP' },
              { name: 'Servicio de Certificados', status: 'UP' },
              { name: 'Message Broker (Kafka)', status: 'UP' },
            ].map((s) => (
              <div key={s.name} className="flex items-center justify-between">
                <span>{s.name}</span>
                <span style={{ color: '#22c55e' }}>● {s.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
