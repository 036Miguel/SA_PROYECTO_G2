import { useState } from 'react';
import { certificates, type Certificate } from '../data/certificates';

function truncateHash(hash: string) {
  return hash.slice(0, 16) + '...' + hash.slice(-8);
}

const EXAMPLE_HASHES = [
  'a3f8c2e1d9b74056fe230a91cc845b2d7e638f0412a95dbc176e3084f9d25c71',
  'b7d4190fc3a52e86d0174c28b93f5e12a6447b8c309d2f65e84a17cb25f0e93d',
  'c1e2a5f9d3b80467ae591c34bc72f80d5e253a17042dc98ef301b64c18f79b42e',
];

function StatusBadge({ status }: { status: Certificate['status'] }) {
  const map = {
    valid: { bg: 'rgba(34,197,94,0.12)', text: '#16a34a', label: 'VÁLIDO ✓' },
    revoked: { bg: 'rgba(239,68,68,0.12)', text: '#dc2626', label: 'REVOCADO ✗' },
    expired: { bg: 'rgba(234,179,8,0.12)', text: '#ca8a04', label: 'EXPIRADO ⚠' },
  };
  const s = map[status];
  return (
    <span
      className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold"
      style={{ background: s.bg, color: s.text, fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}
    >
      {s.label}
    </span>
  );
}

function CertificateResult({ cert }: { cert: Certificate }) {
  const isValid = cert.status === 'valid';
  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        border: `2px solid ${isValid ? 'var(--accent)' : '#ef4444'}`,
        background: 'var(--card)',
      }}
    >
      {/* Header stripe */}
      <div className="px-6 py-4" style={{ background: isValid ? 'var(--primary)' : '#991b1b' }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold mb-0.5" style={{ color: isValid ? 'var(--accent)' : '#fca5a5', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}>
              YOUSAC CERTIHUB — DIPLOMA DIGITAL
            </div>
            <div className="font-display text-xl text-white">{cert.eventTitle}</div>
          </div>
          <StatusBadge status={cert.status} />
        </div>
      </div>

      <div className="p-6 space-y-5">
        {/* Key fields */}
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'ESTUDIANTE', value: cert.studentName },
            { label: 'CÓDIGO', value: cert.studentId },
            { label: 'CURSO', value: cert.course },
            { label: 'DIPLOMA ID', value: cert.diplomaId, mono: true },
            { label: 'CRÉDITOS', value: `${cert.credits} créditos` },
            { label: 'EMISIÓN', value: new Date(cert.issueDate).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) },
          ].map((f) => (
            <div key={f.label}>
              <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>{f.label}</div>
              <div
                className="text-sm font-semibold"
                style={{ color: 'var(--foreground)', fontFamily: f.mono ? 'var(--font-mono)' : undefined }}
              >
                {f.value}
              </div>
            </div>
          ))}
          {cert.expiryDate && (
            <div>
              <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>VENCIMIENTO</div>
              <div className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                {new Date(cert.expiryDate).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}
              </div>
            </div>
          )}
          <div className="col-span-2">
            <div className="text-xs mb-0.5" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>INSTITUCIÓN EMISORA</div>
            <div className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{cert.issuer}</div>
          </div>
        </div>

        {/* Hash */}
        <div className="rounded-xl p-4 space-y-2" style={{ background: 'var(--secondary)' }}>
          <div className="text-xs font-semibold" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>HASH SHA-256 DEL DIPLOMA</div>
          <div
            className="text-xs break-all leading-relaxed"
            style={{ color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}
          >
            {cert.hash}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
            FIRMA: {cert.signature}
          </div>
        </div>

        {/* Integrity check visualization */}
        <div className="space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--foreground)', fontFamily: 'var(--font-mono)' }}>VERIFICACIÓN CRIPTOGRÁFICA</div>
          {[
            { check: 'Integridad del hash', ok: isValid },
            { check: 'Firma digital RSA-4096', ok: isValid },
            { check: 'Cadena de custodia CA', ok: isValid },
            { check: 'Estado de revocación (CRL)', ok: isValid },
            { check: 'Vigencia del diploma', ok: isValid && (!cert.expiryDate || new Date(cert.expiryDate) > new Date()) },
          ].map((c) => (
            <div key={c.check} className="flex items-center justify-between text-xs py-1" style={{ borderBottom: '1px solid var(--border)' }}>
              <span style={{ color: 'var(--muted-foreground)' }}>{c.check}</span>
              <span style={{ color: c.ok ? '#22c55e' : '#ef4444', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                {c.ok ? '● PASS' : '● FAIL'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Verification() {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Certificate | 'not_found' | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = () => {
    if (!query.trim()) return;
    setLoading(true);
    setResult(null);
    setTimeout(() => {
      const found = certificates.find(
        (c) => c.hash.toLowerCase() === query.trim().toLowerCase() || c.diplomaId.toLowerCase() === query.trim().toLowerCase()
      );
      setResult(found ?? 'not_found');
      setLoading(false);
    }, 1200);
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <div className="mb-8">
        <p className="text-xs font-semibold mb-1" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}>
          PORTAL DE VERIFICACIÓN PÚBLICA
        </p>
        <h1 className="font-display text-4xl" style={{ color: 'var(--foreground)' }}>
          Verificar Diploma Digital
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--muted-foreground)' }}>
          Ingresa el hash SHA-256 o el ID del diploma para verificar su autenticidad e integridad criptográfica.
        </p>
      </div>

      {/* Search */}
      <div
        className="rounded-2xl p-6 mb-6 space-y-4"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div>
          <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--foreground)', fontFamily: 'var(--font-mono)' }}>
            HASH SHA-256 O DIPLOMA ID
          </label>
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="Ej: a3f8c2e1d9b74056... ó YOUSAC-2026-DIP-00142"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
              className="flex-1 px-4 py-3 rounded-xl text-sm outline-none transition-all"
              style={{
                background: 'var(--secondary)',
                border: '1px solid var(--border)',
                color: 'var(--foreground)',
                fontFamily: query.length > 20 ? 'var(--font-mono)' : undefined,
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--accent)')}
              onBlur={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
            />
            <button
              onClick={handleVerify}
              disabled={loading || !query.trim()}
              className="px-6 py-3 rounded-xl font-semibold text-sm transition-all"
              style={{
                background: loading || !query.trim() ? 'var(--border)' : 'var(--primary)',
                color: loading || !query.trim() ? 'var(--muted-foreground)' : 'white',
                cursor: loading || !query.trim() ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? '...' : 'Verificar'}
            </button>
          </div>
        </div>

        {/* Example hashes */}
        <div>
          <div className="text-xs mb-2" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
            EJEMPLOS DE PRUEBA:
          </div>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_HASHES.map((h) => (
              <button
                key={h}
                onClick={() => setQuery(h)}
                className="text-xs px-3 py-1.5 rounded-lg transition-all"
                style={{
                  background: 'var(--secondary)',
                  color: 'var(--primary)',
                  border: '1px solid var(--border)',
                  fontFamily: 'var(--font-mono)',
                }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--accent)')}
                onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border)')}
              >
                {truncateHash(h)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="text-center py-12 space-y-3">
          <div className="text-xs font-semibold" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
            CONSULTANDO SERVICIO DE CERTIFICADOS...
          </div>
          <div className="flex justify-center gap-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="w-1.5 h-6 rounded-full"
                style={{
                  background: 'var(--accent)',
                  animation: `pulse 0.8s ease-in-out ${i * 0.1}s infinite alternate`,
                  opacity: 0.3,
                }}
              />
            ))}
          </div>
          <style>{`@keyframes pulse { from{opacity:.3;transform:scaleY(0.4)} to{opacity:1;transform:scaleY(1)} }`}</style>
        </div>
      )}

      {/* Result */}
      {!loading && result === 'not_found' && (
        <div
          className="rounded-2xl p-8 text-center"
          style={{ background: 'var(--card)', border: '2px solid #ef4444' }}
        >
          <div className="text-4xl mb-3">✗</div>
          <div className="font-display text-xl mb-2" style={{ color: '#dc2626' }}>Diploma no encontrado</div>
          <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
            No se encontró ningún diploma con ese hash o ID en la base de datos de YOUSAC. El diploma puede ser inválido o haber sido adulterado.
          </p>
        </div>
      )}

      {!loading && result && result !== 'not_found' && <CertificateResult cert={result} />}

      {/* Info panel */}
      {!result && !loading && (
        <div
          className="rounded-xl p-5 mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4"
          style={{ background: 'rgba(47,93,124,0.05)', border: '1px solid var(--border)' }}
        >
          {[
            { icon: '◈', title: 'SHA-256', desc: 'Cada diploma tiene un hash único que garantiza que el contenido no ha sido alterado.' },
            { icon: '◉', title: 'RSA-4096', desc: 'Firmado digitalmente con claves RSA de 4096 bits emitidas por la CA de YOUSAC.' },
            { icon: '⊡', title: 'CRL / OCSP', desc: 'Verificación en tiempo real del estado de revocación en el registro académico.' },
          ].map((item) => (
            <div key={item.title} className="space-y-1">
              <div className="flex items-center gap-2">
                <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{item.icon}</span>
                <span className="text-sm font-semibold" style={{ color: 'var(--foreground)', fontFamily: 'var(--font-mono)' }}>{item.title}</span>
              </div>
              <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
