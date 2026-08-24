export function formatDurationShort(totalSeconds: number): string {
const h = Math.floor(totalSeconds / 3600);
const m = Math.floor((totalSeconds % 3600) / 60);
if (h > 0) return `${h}h ${m}m`;
return `${m}m`;
}

/** Formatea segundos como reloj: "1:47:30" (con horas) o "28:15" (sin horas). */
export function formatClock(totalSeconds: number): string {
const s = Math.max(0, Math.floor(totalSeconds));
const h = Math.floor(s / 3600);
const m = Math.floor((s % 3600) / 60);
const sec = s % 60;

if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
return `${m}:${String(sec).padStart(2, '0')}`;
}

export function formatFechaRelativa(isoDate: string): string {
if (!isoDate) return '';
const date = new Date(isoDate);
if (Number.isNaN(date.getTime())) return '';
return date.toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' });
}
