import { loginUsuario, type patloadLogin } from '../Services/authService.ts';
import { ValidacionPeticion } from './helpers.ts';



const supabaseUrl = process.env.API_BASE_URL?.trim() ?? '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';

function esPayloadUser(data: unknown): data is patloadLogin {
  return (
    typeof data === 'object' &&
    data !== null && 
    'email' in data &&
    'password' in data &&
    typeof (data as any).email === 'string' &&
    typeof (data as any).password === 'string'
  );

}

export async function manejarPeticionLogin(req: Request): Promise<Response> {
  const { esValida, headers } = ValidacionPeticion(req);
  
  if (!esValida) {
    return Promise.resolve(
      new Response(JSON.stringify({ error: 'Origen no autorizado' }), {
        status: 403,
        headers,
      }),
    );
  }

  if (req.method !== 'POST') {
    headers.set('Allow', 'POST, OPTIONS');
    return Promise.resolve(
      new Response(JSON.stringify({ error: 'Método no permitido' }), {
        status: 405,
        headers,
      }),
    );
  }

  try {
    const bodyPromise = req.json();
    const data = await bodyPromise;

    const { email, password } = esPayloadUser(data) ? data : { email: null, password: null };

    if (!email || !password) {
      return new Response(JSON.stringify({ error: 'Faltan campos requeridos' }), {
        status: 400,
        headers,
      });
    }

    const repuesta = await loginUsuario(
      { supabaseUrl, serviceRoleKey },
      { email, password },
    );

    return new Response(JSON.stringify(repuesta), {
      status: repuesta.ok ? 200 : 401,
      headers,
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Error interno al procesar la solicitud', message: error instanceof Error ? error.message : undefined }),
      {
        status: 500,
        headers,
      },
    );
  }

}

/*
export async function manejarPeticionRegistro(req: Request): Promise<Response> {
    
}*/