import { manejarCerrarSesion } from '../../server/Handlers/authHandler.ts';

export default (req: Request): Promise<Response> => manejarCerrarSesion(req);
