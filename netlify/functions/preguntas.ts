import { manejarPeticionPreguntas } from '../../server/httpHandler.ts';

export default (req: Request): Promise<Response> => manejarPeticionPreguntas(req);
