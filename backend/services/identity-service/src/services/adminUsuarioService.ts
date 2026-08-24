import { IAdminUsuarioRepository, UsuarioAdminRow } from '../repositories/adminUsuarioRepository';

const ROLES_VALIDOS = ['Estudiante', 'Catedratico', 'Auxiliar', 'Admin'];
const ESTADOS_VALIDOS = ['ACTIVO', 'SUSPENDIDO'];

export class AdminUsuarioService {
constructor(private readonly repository: IAdminUsuarioRepository) {}

listUsuarios(busqueda: string, limite: number): Promise<UsuarioAdminRow[]> {
    return this.repository.listUsuarios(busqueda, limite || 50);
}

async updateRoles(usuarioId: number, roles: string[]): Promise<{ success: boolean; message: string }> {
    const invalidos = roles.filter((r) => !ROLES_VALIDOS.includes(r));
    if (invalidos.length > 0) {
    return { success: false, message: `Rol(es) invalido(s): ${invalidos.join(', ')}` };
    }
    if (roles.length === 0) {
    return { success: false, message: 'El usuario debe tener al menos un rol.' };
    }

    await this.repository.replaceRoles(usuarioId, roles);
    // trg_auditoria_credenciales NO cubre cambios de rol (solo password/
    // estado_cuenta) — el cambio de roles queda registrado implicitamente
    // en usuario_rol (se puede auditar comparando snapshots si hiciera falta).
    return { success: true, message: 'Roles actualizados exitosamente.' };
}

async updateEstadoCuenta(usuarioId: number, estado: string): Promise<{ success: boolean; message: string }> {
    if (!ESTADOS_VALIDOS.includes(estado)) {
    return { success: false, message: `Estado invalido: ${estado}` };
    }
    // Este UPDATE dispara trg_auditoria_credenciales automaticamente.
    await this.repository.updateEstadoCuenta(usuarioId, estado);
    return { success: true, message: 'Estado de cuenta actualizado exitosamente.' };
}
}
