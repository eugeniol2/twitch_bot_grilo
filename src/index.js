import 'dotenv/config';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { RefreshingAuthProvider } from '@twurple/auth';
import { ChatClient } from '@twurple/chat';

import cfg from './config.js';
import { StreamElements } from './streamelements.js';
import { Mesa21 } from './jogo21.js';
import { iniciarOverlay } from './overlay.js';

// ------------------------------------------------------------ configuração
const env = process.env;
const faltando = ['TWITCH_CLIENT_ID', 'TWITCH_CLIENT_SECRET', 'CANAL', 'BOT_USUARIO', 'SE_ACCOUNT_ID', 'SE_JWT']
  .filter((k) => !env[k]);
if (faltando.length) {
  console.log(`Faltam no .env: ${faltando.join(', ')}`);
  process.exit(1);
}
const CANAL = env.CANAL.toLowerCase();
const BOT = env.BOT_USUARIO.toLowerCase();
// O dono do canal não espera a mesa reabrir
cfg.semEspera = (login) => String(login ?? '').toLowerCase() === CANAL;

if (!existsSync('tokens/bot.json')) {
  console.log('Falta autorizar o bot: abra o 2-autorizar.bat (ou rode  npm run autorizar)');
  process.exit(1);
}

// ---------------------------------------------------------------- token
const auth = new RefreshingAuthProvider({
  clientId: env.TWITCH_CLIENT_ID,
  clientSecret: env.TWITCH_CLIENT_SECRET,
});
auth.onRefresh(async (_userId, token) => {
  await writeFile('tokens/bot.json', JSON.stringify(token, null, 2));
});
await auth.addUserForToken(JSON.parse(await readFile('tokens/bot.json', 'utf8')), ['chat']);

// ------------------------------------------------------------------ peças
const chat = new ChatClient({ authProvider: auth, channels: [CANAL] });
const say = (txt) => chat.say(CANAL, txt).catch((e) => console.error('[ERRO chat]', e));

const banco = new StreamElements(env.SE_ACCOUNT_ID, env.SE_JWT);
const mesa = new Mesa21({ banco, say, cfg, botLogin: BOT });
const overlay = iniciarOverlay(cfg.overlayPorta);
mesa.onEstado = (estado) => overlay.atualizar(estado);

// só dá pra desafiar quem falou no chat nos últimos X minutos
const ultimaMsg = new Map(); // login -> hora da última mensagem
mesa.estaNoChat = (login) =>
  Date.now() - (ultimaMsg.get(String(login).toLowerCase()) ?? 0) <= (cfg.minutosAtivoParaDesafio ?? 10) * 60000;

// -------------------------------------------------------------- comandos
let mensagensDesdeAviso = 0;
let ultimasRegras = 0;

chat.onMessage(async (_canal, login, texto, msg) => {
  if (login === BOT) return;
  mensagensDesdeAviso++;
  ultimaMsg.set(login, Date.now());
  const nome = msg.userInfo.displayName || login;

  if (!texto.startsWith('!')) return;
  // Tira caracteres invisíveis que o Chatterino/7TV/BTTV colam no fim da mensagem
  const limpo = texto.replace(/[͏​-\u200F⁠-⁤﻿⠀]|\u{E0000}/gu, ' ');
  const [cmdBruto, ...args] = limpo.trim().split(/\s+/);
  const cmd = cmdBruto.toLowerCase();

  try {
    switch (cmd) {
      case '!21':
        await mesa.comando21(login, nome, args);
        break;
      // A Twitch bloqueia mensagem igual em menos de 30s: por isso há apelidos pra alternar
      case '!carta':
      case '!c':
      case '!mais':
      case '!pedir':
      case '!hit':
        await mesa.carta(login, nome);
        break;
      case '!parar':
        await mesa.parar(login, nome);
        break;
      case '!aceitar':
        await mesa.aceitar(login, nome);
        break;
      case '!recusar':
        mesa.recusar(login, nome);
        break;
      case '!cancelar':
        mesa.cancelar(login, nome);
        break;
      case '!liberarmesa':
        if (msg.userInfo.isMod || msg.userInfo.isBroadcaster) mesa.liberar(nome);
        break;
      case '!saldo':
      case `!${cfg.nomePontos.toLowerCase()}`:
        say(`💰 @${nome} você tem ${await banco.saldo(login)} ${cfg.nomePontos}.`);
        break;
      case '!regras':
      case '!comandos':
        if (Date.now() - ultimasRegras < 20000 && !cfg.semEspera(login)) break;
        ultimasRegras = Date.now();
        say(
          `🃏 21: chegue mais perto de 21 que a banca sem passar. !21 <valor> joga contra a banca, ` +
          `!21 @amigo <valor> desafia alguém. Durante o jogo: !carta (ou !c / !mais) pede carta, !parar para. ` +
          `Apostas de ${cfg.apostaMinima} a ${cfg.apostaMaxima} ${cfg.nomePontos}. 21 de cara paga ${cfg.pagamentoBlackjack}x.`,
        );
        break;
    }
  } catch (e) {
    console.error(`[ERRO ${cmd}]`, e);
  }
});

// ------------------------------------------------- aviso automático
let indiceAviso = 0;
setInterval(() => {
  if (mensagensDesdeAviso < cfg.avisoMinMensagens || cfg.avisos.length === 0) return;
  if (!mesa.estaLivre()) return; // só chama o pessoal quando dá pra jogar
  say(cfg.avisos[indiceAviso % cfg.avisos.length]);
  indiceAviso++;
  mensagensDesdeAviso = 0;
}, cfg.avisoIntervaloMin * 60 * 1000);

let jaAnunciou = false;
chat.onJoin((_canal, usuario) => {
  if (usuario !== BOT || jaAnunciou) return;
  jaAnunciou = true;
  console.log(`🃏 Bot do 21 ligado no chat de ${CANAL} como ${BOT}!`);
  if (cfg.anuncioAoLigar) setTimeout(() => say(cfg.anuncioAoLigar), 3000);
});
chat.connect();
