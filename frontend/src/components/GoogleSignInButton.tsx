import { useEffect, useRef } from 'react';

const GOOGLE_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

function loadGoogleScript(): Promise<void> {
return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
    resolve();
    return;
    }
    const existing = document.querySelector(`script[src="${GOOGLE_SCRIPT_SRC}"]`);
    if (existing) {
    existing.addEventListener('load', () => resolve());
    return;
    }
    const script = document.createElement('script');
    script.src = GOOGLE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('No se pudo cargar Google Identity Services.'));
    document.head.appendChild(script);
});
}

/**
 * Boton oficial "Sign in with Google". Al elegir una cuenta, Google
 * entrega un ID token FIRMADO (JWT) directamente en el navegador —
 * este componente solo lo reenvia via onCredential; la verificacion
 * criptografica real ocurre en identity-service (GoogleTokenVerifier),
 * nunca se confia en nada de lo que pase aqui en el cliente.
 */
export function GoogleSignInButton({ onCredential }: { onCredential: (idToken: string) => void }) {
const buttonRef = useRef<HTMLDivElement>(null);

useEffect(() => {
    let cancelled = false;

    loadGoogleScript()
    .then(() => {
        if (cancelled || !window.google || !buttonRef.current) return;

        window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => onCredential(response.credential),
        });

        window.google.accounts.id.renderButton(buttonRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        width: 328,
        text: 'continue_with',
        });
    })
    .catch((err) => console.error('[GoogleSignInButton]', err));

    return () => {
    cancelled = true;
    };
}, [onCredential]);

if (!GOOGLE_CLIENT_ID) {
    return (
    <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-center text-xs text-slate-400">
        Configura VITE_GOOGLE_CLIENT_ID para habilitar el acceso con Google.
    </p>
    );
}

return <div ref={buttonRef} className="flex justify-center" />;
}
