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

export type RouteHandler = (req: Request) => Promise<Response>;
export type ParamRouteHandler = (req: Request, param: string) => Promise<Response>;

export interface ParamRoute {
  method: string;
  pattern: RegExp;
  label: string;
  handler: ParamRouteHandler;
}

export const routes: Record<string, RouteHandler> = {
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

export const paramRoutes: readonly ParamRoute[] = [
  {
    method: 'GET',
    pattern: /^\/api\/questions\/([^/]+)\/answers$/,
    label: 'GET /api/questions/:id/answers',
    handler: manejarListarRespuestas,
  },
  {
    method: 'POST',
    pattern: /^\/api\/questions\/([^/]+)\/answers$/,
    label: 'POST /api/questions/:id/answers',
    handler: manejarCrearRespuesta,
  },
  {
    method: 'PATCH',
    pattern: /^\/api\/answers\/([^/]+)$/,
    label: 'PATCH /api/answers/:id',
    handler: manejarActualizarRespuesta,
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/answers\/([^/]+)$/,
    label: 'DELETE /api/answers/:id',
    handler: manejarEliminarRespuesta,
  },
  {
    method: 'PUT',
    pattern: /^\/api\/users\/([^/]+)\/role$/,
    label: 'PUT /api/users/:id/role',
    handler: manejarCambiarRolUsuario,
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/invitations\/([^/]+)$/,
    label: 'DELETE /api/admin/invitations/:id',
    handler: manejarRevocarInvitacion,
  },
];

export function resolveHandler(method: string, pathname: string): RouteHandler | null {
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
