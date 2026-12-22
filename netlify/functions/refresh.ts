import { manejarRefrescarSesion } from '../../server/Handlers/authHandler.ts';

export default (req: Request): Promise<Response> => manejarRefrescarSesion(req);
