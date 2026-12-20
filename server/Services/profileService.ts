import { FastForward } from 'lucide-react';
import type { SupabaseServerConfig } from '../types.ts'
import { createClient } from '@supabase/supabase-js';
import { asCleanString } from './helpers.ts'

interface ProfileRespons {
    userProfile? : {
        ok: boolean; 
        user_id: number;
        name: string;
        last_names: string;
        email: string;
        role_name: 'consultant' | 'mentor' | 'admin';
        family_group_id?: number | null;
        family_group_name?: string | null;
    }
    errorProfile?: ErrorProfile;
}

interface ErrorProfile {
    ok: boolean;
    details: string;
    message: string;
}

function normalizarRespuestaProfile(data: any): ProfileRespons {
    if (!data || typeof data !== 'object') {
        return {
            errorProfile: {
                ok: false,
                details: "No se obtuvo un objeto",
                message: "La data proveniente es nula o no es un objeto, capteruado en 'nomalizarRespuestaProfile'.",
            }
        };
    }

    const {user_id, name, last_names, email, role_name, family_group_id, family_group_name} = data;

    return {
        userProfile: {
            ok: true,
            name: asCleanString(name),
            user_id,
            last_names: asCleanString(last_names),
            email: asCleanString(email),
            role_name,
            family_group_id,    
            family_group_name : asCleanString(family_group_name)
        }
    }

}

export function createUserClient(
    config: SupabaseServerConfig,
    accessToken: string
) 
{
    return createClient(config.serviceRoleKey, config.supabaseUrl, {
        global: {headers: {Authorization: `Bearer ${accessToken}`}},
        auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}
    });
}

export async function getMyProfile(
    config: SupabaseServerConfig,
    accessToken: string
): Promise<ProfileRespons> {

    try {
        const supabase = createUserClient( config, accessToken);

        const {data, error} = await supabase.rpc('get_my_profile');


        if (error ) {
            return {
                errorProfile: {
                    ok: false,
                    details: error.details,
                    message: error.message
                }
            }
        }

        return normalizarRespuestaProfile(data);

    } catch (error) {
        console.error(error);
        return {
            errorProfile: {
                ok: false,
                details: "Error interno del servidor",
                message: "Se presento un error interno en getMyProfile"
            }
        }
    }
    


}