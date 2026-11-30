// Servidor local da mesa para o OBS (Fonte de navegador).
// Página: http://localhost:<porta>/   Eventos ao vivo: /eventos (Server-Sent Events)
import http from 'node:http';
import { readFile } from 'node:fs/promises';

const PAGINA = new URL('../overlay/mesa.html', import.meta.url);
const MOEDA = new URL('../overlay/moeda.png', import.meta.url); // imagem da moeda (opcional)
const TEMPO_RESULTADO_MS = 12000; // quanto tempo o resultado fica na tela

// Muda toda vez que o bot liga: a página do OBS compara e se recarrega sozinha
const VERSAO = String(Date.now());

export function iniciarOverlay(porta) {
  const estados = new Map(); // id -> último estado
  const clientes = new Set();
  let roletaAtual = null; // último giro da roleta (pra quem conectar no meio)

  const enviar = (msg) => {
    const linha = `data: ${JSON.stringify(msg)}\n\n`;
    for (const res of clientes) res.write(linha);
  };

  const servidor = http.createServer(async (req, res) => {
    const caminho = new URL(req.url, 'http://localhost').pathname;

    if (caminho === '/eventos') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(`data: ${JSON.stringify({ tipo: 'inicio', versao: VERSAO, estados: [...estados.values()] })}\n\n`);
      if (roletaAtual?.ativo && roletaAtual.parou) res.write(`data: ${JSON.stringify({ tipo: 'roleta', ...roletaAtual })}\n\n`);
      clientes.add(res);
      req.on('close', () => clientes.delete(res));
      return;
    }

    if (caminho === '/' || caminho === '/mesa.html') {
      try {
        const html = await readFile(PAGINA);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end(html);
      } catch {
        res.writeHead(500).end('Erro ao ler overlay/mesa.html');
      }
      return;
    }

    if (caminho === '/moeda.png') {
      try {
        const img = await readFile(MOEDA);
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' });
        res.end(img);
      } catch {
        res.writeHead(404).end();
      }
      return;
    }

    res.writeHead(404).end();
  });

  // Mantém a conexão viva
  setInterval(() => { for (const res of clientes) res.write(': ping\n\n'); }, 25000).unref();

  servidor.on('error', (e) => console.error(`[ERRO overlay] porta ${porta}:`, e.message));
  servidor.listen(porta, '127.0.0.1', () => {
    console.log(`🖥️  Overlay da mesa: http://localhost:${porta}/  (teste: http://localhost:${porta}/?demo=1)`);
  });

  return {
    // 🎡 giro da roleta
    roleta(dados) {
      roletaAtual = dados;
      enviar({ tipo: 'roleta', ...dados });
    },
    atualizar(estado) {
      estados.set(estado.id, estado);
      enviar({ tipo: 'estado', estado });
      if (estado.resultado) {
        setTimeout(() => {
          if (estados.get(estado.id) === estado) {
            estados.delete(estado.id);
            enviar({ tipo: 'remover', id: estado.id });
          }
        }, TEMPO_RESULTADO_MS).unref();
      }
    },
  };
}
