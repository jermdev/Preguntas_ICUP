import { manejarPeticionPreguntas } from '../../server/Handlers/httpHandler.ts';

export default (req: Request): Promise<Response> => manejarPeticionPreguntas(req);
