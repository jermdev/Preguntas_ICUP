import { manejarRegistro } from '../../server/Handlers/authHandler.ts';

export default (req: Request): Promise<Response> => manejarRegistro(req);
