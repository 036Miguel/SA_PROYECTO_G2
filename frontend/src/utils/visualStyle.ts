import { Cpu, Database, Sigma, Code2, Network, ListTree, LucideIcon } from 'lucide-react';

const ICONS: LucideIcon[] = [Cpu, Database, Sigma, Code2, Network, ListTree];
const GRADIENTS = [
'from-slate-700 to-slate-900',
'from-amber-800 to-amber-950',
'from-indigo-900 to-slate-950',
'from-cyan-900 to-slate-950',
'from-teal-900 to-slate-950',
'from-slate-900 to-black',
];

/** Hash simple y estable: la misma clase siempre obtiene el mismo icono/color. */
export function getVisualStyle(seed: string | number): { icon: LucideIcon; gradient: string } {
const str = String(seed);
let hash = 0;
for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
return { icon: ICONS[hash % ICONS.length], gradient: GRADIENTS[hash % GRADIENTS.length] };
}
