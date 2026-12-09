import http from 'node:http';
import { manejarPeticionPreguntas } from './httpHandler.ts';

const PORT = 3001;

const server = http.createServer(async (nodeReq, nodeRes) => {
  const fullUrl = `http://localhost:${PORT}${nodeReq.url || '/'}`;
  const parsedUrl = new URL(fullUrl);

  if (parsedUrl.pathname !== '/api/preguntas') {
    nodeRes.writeHead(404, { 'Content-Type': 'application/json' });
    nodeRes.end(JSON.stringify({ error: 'Ruta no encontrada' }));
    return;
  }

  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(nodeReq.headers)) {
      if (typeof value === 'string') {
        headers.set(key, value);
      }
    }

    const webReq = new Request(fullUrl, {
      method: nodeReq.method,
      headers,
    });

    const webRes = await manejarPeticionPreguntas(webReq);

    nodeRes.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
    nodeRes.end(await webRes.text());
  } catch (error) {
    console.error('Error en devServer:', error);
    nodeRes.writeHead(500, { 'Content-Type': 'application/json' });
    nodeRes.end(JSON.stringify({ error: 'Error interno en servidor local' }));
  }
});

server.listen(PORT, () => {
  console.log(`API local lista en http://localhost:${PORT}/api/preguntas`);
});