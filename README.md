# twitch_bot_grilo — Bot do 21

Bot de 21 (blackjack) para o chat da Twitch. As apostas usam os pontos do **StreamElements**, e a mesa aparece no OBS.

## Como instalar (só uma vez)

1. **Baixe o bot:** nesta página, botão verde **Code → Download ZIP**. Extraia a pasta onde quiser (ex.: Área de Trabalho).
2. **Crie o app na Twitch:** entre em https://dev.twitch.tv/console/apps → **Register Your Application**.
   - Nome: qualquer um
   - OAuth Redirect URLs: `http://localhost:3000`
   - Categoria: Chat Bot
   - Depois de criar, clique em **Manage**, copie o **Client ID** e gere um **Client Secret** (guarde os dois).
3. **Pegue os dados do StreamElements:** no painel do StreamElements, clique na sua foto → **Account** → **Show secrets**. Copie o **Account ID** e o **JWT Token**.
4. Dois cliques em **`1-instalar.bat`**. Se pedir, instale o Node.js (versão LTS) e abra de novo.
   Ele abre o arquivo `.env` no Bloco de Notas: preencha com os dados acima, salve e feche.
5. Dois cliques em **`2-autorizar.bat`**. O navegador abre: entre na conta que vai falar no chat e clique em **Autorizar**.

> ⚠️ Nunca mostre o arquivo `.env` na live nem mande pra ninguém: ele tem as senhas do bot.

## Toda live

- Dois cliques em **`3-ligar-bot.bat`**. Deixe a janela aberta; fechar a janela desliga o bot.

## Mesa no OBS (só uma vez)

**Fontes → + → Navegador**
- URL: `http://localhost:3100/`
- Largura `1920`, altura `1080`

Pra ver como fica sem ninguém jogando: abra `http://localhost:3100/?demo=1` no navegador (com o bot ligado).

## Comandos do chat

| Comando | O que faz |
|---|---|
| `!21 <valor>` | joga contra a banca |
| `!21 @amigo <valor>` | desafia alguém do chat |
| `!aceitar` / `!recusar` | responde um desafio |
| `!cancelar` | desiste do desafio que você fez |
| `!carta` (ou `!c`, `!mais`) | pede mais uma carta |
| `!parar` | para com o que tem |
| `!saldo` | mostra seus pontos |
| `!regras` | explica o jogo no chat |
| `!liberarmesa` | (mods) reabre a mesa na hora |

## Mudar nomes, apostas e tempos

Abra `src/config.js` no Bloco de Notas. Dá pra mudar o nome dos pontos, o nome da mesa, as apostas mínima e máxima, os tempos e as mensagens automáticas. Depois de salvar, feche o bot e ligue de novo.
