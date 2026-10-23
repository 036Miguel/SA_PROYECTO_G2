import { Download, FileArchive, FileCode, FileText, Paperclip } from 'lucide-react';
import { catalogApi, MaterialAdjuntoBody } from '../api/catalogApi';

interface AttachmentListProps {
materiales: MaterialAdjuntoBody[];
}

function iconoPara(extension: string) {
if (extension === '.pdf' || extension === '.docx' || extension === '.pptx' || extension === '.md' || extension === '.txt') {
    return FileText;
}
if (extension === '.zip') return FileArchive;
if (extension === '.py' || extension === '.go' || extension === '.sql') return FileCode;
return Paperclip;
}

function formatBytes(bytes: number): string {
if (bytes < 1024) return `${bytes} B`;
if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Repositorio de Material Adjunto (Fase 2): lista de solo lectura + descarga, para el reproductor. */
export function AttachmentList({ materiales }: AttachmentListProps) {
if (materiales.length === 0) return null;

return (
    <div className="rounded-xl2 bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h3 className="mb-3 text-sm font-bold text-brand-950">Material Adjunto</h3>
        <ul className="space-y-1">
            {materiales.map((m) => {
                const Icon = iconoPara(m.extension);
                return (
                    <li key={m.adjuntoId}>
                        <a
                            href={m.urlExterna ?? catalogApi.urlDescargaMaterial(m.adjuntoId)}
                            {...(m.urlExterna ? { target: '_blank', rel: 'noreferrer' } : {})}
                            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-brand-700 hover:bg-brand-100/60"
                        >
                            <Icon className="h-4 w-4 flex-shrink-0" />
                            <span className="flex-1 truncate">{m.nombreOriginal}</span>
                            {m.version > 1 && (
                                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                    v{m.version}
                                </span>
                            )}
                            {m.tamanoBytes > 0 && (
                                <span className="text-[11px] text-slate-400">{formatBytes(m.tamanoBytes)}</span>
                            )}
                            <Download className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
                        </a>
                        {!m.urlExterna && (
                            <p className="pl-8 text-[10px] text-slate-400">{m.contadorDescargas} descargas</p>
                        )}
                    </li>
                );
            })}
        </ul>
    </div>
);
}
