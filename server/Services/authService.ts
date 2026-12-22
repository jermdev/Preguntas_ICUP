import { createClient } from '@supabase/supabase-js';
import type {SupabaseServerConfig } from '../types.ts';
import { asCleanString } from './helpers.ts'

interface AutenticacionResponse {
    ok: boolean;
    autenticado: boolean;
    session?: {
        access_token: string;
        expires_in: number;
    };
    user?: AuthUser;
    error?: AuthError;
}

interface AuthUser {
    id: string;
    email: string;
    name:   string;
    last_names: string;
    email_verified: boolean;
    provider: string;
    is_anonymous: boolean;
}

interface AuthError {
    code: string;
    message: string;
}

export interface patloadLogin {
    email: string;
    password: string;
}

interface patloadRegistro {
    email: string;
    password: string;
    name: string;
    last_name: string;
}


function normlalizarRespuesta(data: any): AutenticacionResponse {
    if (!data || typeof data !== 'object') {
        return {
            ok: false,
            autenticado: false,
            error: {
                code: 'Error desconocido',
                message: 'Respuesta inválida'
            }
        };
    }

    const { session, user, error } = data;

    if (error) {
        return {
            ok: false,
            autenticado: false,
            error: {
                code: asCleanString(error.code, 'Error desconocido'),
                message: asCleanString(error.message, 'Error desconocido')
            }
        };
    }

    if (!data || !user || typeof user.id !== 'string') {
        return {
            ok: false,
            autenticado: false,
            error: { code: 'Error desconocido', message: 'No se recibió información del usuario.' }
        };
    }

    if (Array.isArray(user.identities) && user.identities.length === 0) {
        return { ok: false, autenticado: false, error: { code: 'USUARIO_EXISTENTE', message: 'Este correo ya está registrado.' } };
    }

    return {
        ok: true,
        autenticado: true,
        session: {
            access_token: asCleanString(session?.access_token),
            expires_in: session?.expires_in ?? 0
        },
        user: {
            id: asCleanString(user.id),
            email: asCleanString(user.email),
            name: asCleanString(user.user_metadata?.name),
            last_names: asCleanString(user.user_metadata?.last_names),
            email_verified: Boolean(user.email_verified),
            provider: asCleanString(user.app_metadata?.provider),
            is_anonymous: Boolean(user.is_anonymous)
        }
    };
}


export async function loginUsuario(
    config: SupabaseServerConfig,
    payload: patloadLogin
) : Promise<AutenticacionResponse> 
{
    
    const {serviceRoleKey, supabaseUrl } = config;
    
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    console.log("paso el cliente");
    

    const { data, error } = await supabase.auth.signInWithPassword({
        email: payload.email,
        password: payload.password,
    });

    if (error) {
        return {
            ok: false,
            autenticado: false,
            error: {
                code: error.code ?? 'Error desconocido',
                message: error.message
            }
        };
    }
    
    return normlalizarRespuesta(data);
}


export async function registrarUsuario(
    config: SupabaseServerConfig,
    payload: patloadRegistro
): Promise<AutenticacionResponse> {
    const {serviceRoleKey, supabaseUrl } = config;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data, error } = await supabase.auth.signUp({
        email: payload.email,
        password: payload.password,
        options: {
            data: {
                name: payload.name,
                last_name: payload.last_name,
            }
        }
    });
    
    if (error) {
        return {
            ok: false,
            autenticado: false,
            error: {
                code: error.code ?? 'Error desconocido',
                message: error.message
            }
        };
    }

    return normlalizarRespuesta(data);
}