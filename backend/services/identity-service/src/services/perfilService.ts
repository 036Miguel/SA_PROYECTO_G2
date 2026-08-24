import { IPerfilRepository, PerfilRow } from '../repositories/perfilRepository';
import { IUsuarioRepository } from '../repositories/usuarioRepository';
import { PasswordService } from '../utils/passwordService';

export interface AckResult {
success: boolean;
message: string;
}

export class PerfilService {
constructor(
    private readonly perfilRepository: IPerfilRepository,
    private readonly usuarioRepository: IUsuarioRepository,
    private readonly passwordService: PasswordService
) {}

getPerfil(usuarioId: number): Promise<PerfilRow | null> {
    return this.perfilRepository.getPerfil(usuarioId);
}

async updatePerfil(
    usuarioId: number,
    data: { nombre: string; apellido: string; carnet: string; carrera: string; semestreActual: number }
): Promise<AckResult> {
    if (!data.nombre?.trim() || !data.apellido?.trim()) {
    return { success: false, message: 'Nombre y apellido son obligatorios.' };
    }
    await this.perfilRepository.updatePerfil(usuarioId, data);
    return { success: true, message: 'Perfil actualizado exitosamente.' };
}

async changePassword(usuarioId: number, actual: string, nueva: string): Promise<AckResult> {
    if (nueva.length < 8) {
    return { success: false, message: 'La nueva contraseña debe tener al menos 8 caracteres.' };
    }

    const usuario = await this.usuarioRepository.findById(usuarioId);
    if (!usuario) {
    return { success: false, message: 'Usuario no encontrado.' };
    }
    if (!usuario.hash_password) {
    return {
        success: false,
        message: 'Esta cuenta usa inicio de sesión con Google y no tiene contraseña local que cambiar.',
    };
    }

    const passwordValida = await this.passwordService.compare(actual, usuario.hash_password);
    if (!passwordValida) {
    return { success: false, message: 'La contraseña actual es incorrecta.' };
    }

    const nuevoHash = await this.passwordService.hash(nueva);
    await this.perfilRepository.updatePasswordHash(usuarioId, nuevoHash);
    return { success: true, message: 'Contraseña actualizada exitosamente.' };
}
}
