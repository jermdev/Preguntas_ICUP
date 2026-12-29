import http from 'node:http';
import {
  manejarCerrarSesion,
  manejarPeticionLogin,
  manejarRefrescarSesion,
  manejarRegistro,
} from './Handlers/authHandler.ts';
import { manejarActualizarPerfil, manejarObtenerPerfil } from './Handlers/profileHandler.ts';
import {
  manejarCrearPregunta,
  manejarListarMisPreguntas,
  manejarListarPreguntas,
} from './Handlers/questionsHandler.ts';
import {
  manejarActualizarRespuesta,
  manejarCrearRespuesta,
  manejarEliminarRespuesta,
  manejarListarRespuestas,
} from './Handlers/answersHandler.ts';
import { manejarListarCategorias, manejarListarFrecuencias } from './Handlers/catalogsHandler.ts';
import {
  manejarCambiarRolUsuario,
  manejarCrearInvitacion,
  manejarInvitarStaff,
  manejarListarInvitaciones,
  manejarRevocarInvitacion,
} from './Handlers/adminHandler.ts';
import { ValidacionPeticion } from './Handlers/helpers.ts';
import { MENSAJES_ERROR_USUARIO } from '../shared/mensajesError.ts';

const PORT = 3001;

type RouteHandler = (req: Request) => Promise<Response>;
type ParamRouteHandler = (req: Request, param: string) => Promise<Response>;

const routes: Record<string, RouteHandler> = {
  'POST /api/login': manejarPeticionLogin,
  'POST /api/register': manejarRegistro,
  'POST /api/refresh': manejarRefrescarSesion,
  'POST /api/logout': manejarCerrarSesion,
  'GET /api/profile': manejarObtenerPerfil,
  'PATCH /api/profile': manejarActualizarPerfil,
  'GET /api/questions': manejarListarPreguntas,
  'GET /api/questions/mine': manejarListarMisPreguntas,
  'POST /api/questions': manejarCrearPregunta,
  'GET /api/categories': manejarListarCategorias,
  'GET /api/frequencies': manejarListarFrecuencias,
  'POST /api/admin/staff': manejarInvitarStaff,
  'GET /api/admin/invitations': manejarListarInvitaciones,
  'POST /api/admin/invitations': manejarCrearInvitacion,
};

interface ParamRoute {
  method: string;
  pattern: RegExp;
  handler: ParamRouteHandler;
}

const paramRoutes: readonly ParamRoute[] = [
  {
    method: 'GET',
    pattern: /^\/api\/questions\/([^/]+)\/answers$/,
    handler: manejarListarRespuestas,
  },
  {
    method: 'POST',
    pattern: /^\/api\/questions\/([^/]+)\/answers$/,
    handler: manejarCrearRespuesta,
  },
  {
    method: 'PATCH',
    pattern: /^\/api\/answers\/([^/]+)$/,
    handler: manejarActualizarRespuesta,
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/answers\/([^/]+)$/,
    handler: manejarEliminarRespuesta,
  },
  {
    method: 'PUT',
    pattern: /^\/api\/users\/([^/]+)\/role$/,
    handler: manejarCambiarRolUsuario,
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/invitations\/([^/]+)$/,
    handler: manejarRevocarInvitacion,
  },
];

function resolveHandler(method: string, pathname: string): RouteHandler | null {
  const routeKey = `${method} ${pathname}`;
  if (Object.hasOwn(routes, routeKey)) {
    return routes[routeKey];
  }

  for (const route of paramRoutes) {
    if (route.method !== method) {
      continue;
    }
    const match = route.pattern.exec(pathname);
    if (match) {
      const param = decodeURIComponent(match[1]);
      return (req: Request) => route.handler(req, param);
    }
  }

  return null;
}

const server = http.createServer(async (nodeReq, nodeRes) => {
  try {
    const method = nodeReq.method || 'GET';
    const fullUrl = `http://localhost:${PORT}${nodeReq.url || '/'}`;
    const parsedUrl = new URL(fullUrl);

    const headers = new Headers();
    for (const [key, value] of Object.entries(nodeReq.headers)) {
      if (typeof value === 'string') {
        headers.set(key, value);
      } else if (Array.isArray(value)) {
        for (const v of value) {
          headers.append(key, v);
        }
      }
    }
    // En desarrollo la IP se toma del socket para que el cliente no pueda falsearla.
    headers.delete('x-nf-client-connection-ip');
    headers.delete('cf-connecting-ip');
    headers.delete('x-real-ip');
    headers.set('x-forwarded-for', nodeReq.socket.remoteAddress || 'desconocida');

    let body: Uint8Array | undefined;
    if (method !== 'GET' && method !== 'HEAD') {
      const chunks: Buffer[] = [];
      for await (const chunk of nodeReq) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      if (chunks.length > 0) {
        body = new Uint8Array(Buffer.concat(chunks));
      }
    }

    const webReq = new Request(fullUrl, {
      method,
      headers,
      body,
    });

    let webRes: Response;

    if (method === 'OPTIONS') {
      const { headers: corsHeaders } = ValidacionPeticion(webReq);
      webRes = new Response(null, { status: 204, headers: corsHeaders });
    } else {
      const handler = resolveHandler(method, parsedUrl.pathname);
      if (!handler) {
        nodeRes.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        nodeRes.end(
          JSON.stringify({
            error: {
              code: 'NOT_FOUND',
              message: 'No encontramos el recurso solicitado. Recarga la página e intenta nuevamente.',
            },
          }),
        );
        return;
      }

      console.log(`Petición recibida: ${webReq.method} ${webReq.url}`);
      webRes = await handler(webReq);
    }

    for (const [key, value] of webRes.headers.entries()) {
      const lowerKey = key.toLowerCase();
      if (lowerKey === 'set-cookie' || lowerKey === 'content-length' || lowerKey === 'content-encoding') {
        continue;
      }
      nodeRes.setHeader(key, value);
    }

    const setCookies = webRes.headers.getSetCookie();
    if (setCookies.length > 0) {
      nodeRes.setHeader('Set-Cookie', setCookies);
    }

    nodeRes.writeHead(webRes.status);

    if (webRes.status === 204 || webRes.status === 304 || method === 'HEAD') {
      nodeRes.end();
    } else {
      const bodyBuffer = Buffer.from(await webRes.arrayBuffer());
      nodeRes.end(bodyBuffer);
    }
  } catch (error) {
    console.error('Error en devServer:', error);
    if (!nodeRes.headersSent) {
      nodeRes.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      nodeRes.end(
        JSON.stringify({
          error: { code: 'INTERNAL_ERROR', message: MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION },
        }),
      );
    } else {
      nodeRes.end();
    }
  }
});

server.listen(PORT, () => {
  console.log(`API local lista en http://localhost:${PORT}`);
  for (const route of Object.keys(routes)) {
    console.log(`  ${route}`);
  }
  console.log('  GET /api/questions/:id/answers');
  console.log('  POST /api/questions/:id/answers');
  console.log('  PATCH /api/answers/:id');
  console.log('  DELETE /api/answers/:id');
  console.log('  PUT /api/users/:id/role');
  console.log('  DELETE /api/admin/invitations/:id');
});