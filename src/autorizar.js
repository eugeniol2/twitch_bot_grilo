// Gera o token de acesso da Twitch para a conta que vai falar no chat.
// Uso: npm run autorizar   (ou dois cliques em 2-autorizar.bat)
import 'dotenv/config';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { exec } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { exchangeCode } from '@twurple/auth';

const { TWITCH_CLIENT_ID: clientId, TWITCH_CLIENT_SECRET: clientSecret } = process.env;
if (!clientId || !clientSecret) {
  console.log('Preencha TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET no arquivo .env primeiro.');
  process.exit(1);
}

const PORTA = 3000;
const redirectUri = `http://localhost:${PORTA}`;
// moderator:manage:banned_users = dar timeout (prêmio 🔇 da roleta)
const escopos = ['chat:read', 'chat:edit', 'moderator:manage:banned_users'];
const state = randomBytes(16).toString('hex');

const url =
  'https://id.twitch.tv/oauth2/authorize?' +
  new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: escopos.join(' '),
    state,
    force_verify: 'true',
  });

const servidor = http.createServer(async (req, res) => {
  const params = new URL(req.url, redirectUri).searchParams;
  const code = params.get('code');
  if (!code) { res.end(); return; }
  if (params.get('state') !== state) {
    res.end('State inválido, tente de novo.');
    return;
  }
  try {
    const token = await exchangeCode(clientId, clientSecret, code, redirectUri);
    await mkdir('tokens', { recursive: true });
    await writeFile('tokens/bot.json', JSON.stringify(token, null, 2));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h1>Pronto! Pode fechar esta aba e abrir o 3-ligar-bot.bat</h1>');
    console.log('\n✅ Token salvo em tokens/bot.json. Pode fechar esta janela.');
  } catch (e) {
    res.end('Erro ao trocar o código. Veja o terminal.');
    console.error(e);
  } finally {
    servidor.close();
  }
});

servidor.listen(PORTA, () => {
  console.log(`\nAbra este link logado na conta que vai falar no chat e clique em "Autorizar":\n\n${url}\n`);
  // no Windows já abre o navegador sozinho
  if (process.platform === 'win32') exec(`start "" "${url}"`);
});
