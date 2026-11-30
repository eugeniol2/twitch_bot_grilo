# 🃏 Bot do 21 para a Twitch

Bot de 21 (blackjack) e 🎡 roleta para o chat da Twitch. As apostas usam os pontos do **StreamElements**, e a mesa aparece no OBS.

Siga os passos na ordem. A instalação é feita **uma vez só** e leva uns 15 minutos.

---

## ✅ Antes de começar

Deixe aberto e logado no navegador:
- a **Twitch**, na conta do seu canal
- o **StreamElements**, com o sistema de pontos (**Loyalty**) ativado

---

## 1. Baixar o bot

1. Nesta página, clique no botão verde **Code** → **Download ZIP**.
2. Clique com o botão direito no arquivo baixado → **Extrair tudo** → escolha a **Área de Trabalho**.
3. Daqui pra frente, use sempre a **pasta extraída**. Não abra nada de dentro do ZIP.

---

## 2. Criar o app na Twitch

1. Abra https://dev.twitch.tv/console/apps e clique em **Register Your Application**.
2. Preencha:
   - **Name:** qualquer nome que ninguém tenha usado, ex.: `bot21-seunome`
   - **OAuth Redirect URLs:** `http://localhost:3000`
   - **Category:** Chat Bot
   - **Client Type:** Confidential
3. Clique em **Create** e depois em **Manage**.
4. Copie o **Client ID**. Clique em **New Secret** e copie o **Client Secret**.
   Cole os dois num Bloco de Notas por enquanto: você vai precisar deles no passo 4.

---

## 3. Pegar os dados do StreamElements

1. Abra https://streamelements.com/dashboard.
2. Clique na sua foto (canto superior direito) → **Account**.
3. Clique em **Show secrets** e copie o **Account ID** e o **JWT Token**. Cole no mesmo Bloco de Notas.

---

## 4. Instalar

1. Na pasta do bot, dê dois cliques em **`1-instalar.bat`**.
   - Se aparecer **"O Windows protegeu o computador"**, clique em **Mais informações** → **Executar assim mesmo**.
   - Se você não tiver o **Node.js**, o site dele vai abrir. Baixe a versão **LTS**, instale clicando em "Avançar" em tudo, e depois **abra o `1-instalar.bat` de novo**.
2. O Bloco de Notas vai abrir o arquivo **`.env`**. Preencha assim, sem espaços em volta do `=`:
   ```
   TWITCH_CLIENT_ID=o client id
   TWITCH_CLIENT_SECRET=o client secret
   CANAL=nomedoseucanal
   BOT_USUARIO=nomedoseucanal
   SE_ACCOUNT_ID=o account id
   SE_JWT=o jwt token
   ```
   - Escreva `CANAL` e `BOT_USUARIO` em **minúsculas** e sem `@`.
   - Se o bot vai falar no chat com a conta do seu próprio canal, os dois ficam iguais. Se você tiver uma conta separada só para o bot, coloque essa conta em `BOT_USUARIO` e **dê moderador pra ela** (digite `/mod nomedobot` no seu chat). Sem isso, o prêmio 🔇 "Mutado" da roleta não funciona.
3. Salve (**Ctrl+S**) e feche o Bloco de Notas.

> ⚠️ **Nunca mostre o arquivo `.env` na live nem mande pra ninguém.** Ele tem as senhas do bot e dá acesso aos pontos do seu canal.

---

## 5. Autorizar o bot na Twitch

1. Dê dois cliques em **`2-autorizar.bat`**. O navegador vai abrir.
2. Confira se está logado na conta do `BOT_USUARIO` e clique em **Autorizar**.
3. Quando aparecer **"Pronto! Pode fechar esta aba"**, feche a aba e a janela preta.

Depois disso, pode apagar o Bloco de Notas com as chaves.

---

## 6. Ligar e testar

1. Dê dois cliques em **`3-ligar-bot.bat`**. Deve aparecer:
   `🃏 Bot do 21 ligado no chat de ...`
2. No chat do seu canal, teste:
   - `!saldo` → o bot responde com os seus pontos
   - `!21 100` → começa uma partida (precisa ter pelo menos 100 pontos no StreamElements)
   - `!roleta` → a roda gira na tela do OBS

---

## 7. Colocar a mesa no OBS

1. No OBS: **Fontes** → **+** → **Navegador**.
2. **URL:** `http://localhost:3100/`
3. **Largura:** `1920` · **Altura:** `1080`

Pra ver como a mesa fica sem ninguém jogando, abra `http://localhost:3100/?demo=1` no navegador, com o bot ligado.

---

## 🎥 Toda live

Dê dois cliques em **`3-ligar-bot.bat`** e deixe a janela aberta. **Fechar a janela desliga o bot.**

---

## 💬 Comandos do chat

| Comando | O que faz |
|---|---|
| `!21 <valor>` | joga contra a banca |
| `!21 @amigo <valor>` | desafia alguém do chat |
| `!aceitar` / `!recusar` | responde um desafio |
| `!cancelar` | desiste do desafio que você fez |
| `!carta` (ou `!c`, `!mais`) | pede mais uma carta |
| `!parar` | para com o que tem |
| `!roleta` (ou `!girar`) | gira a roleta: pode ganhar pontos, perder pontos, nada ou ser mutado |
| `!saldo` | mostra seus pontos |
| `!regras` | explica o 21 no chat |
| `!regras roleta` | mostra os prêmios e as chances da roleta |
| `!liberarmesa` | (mods) reabre a mesa na hora |

---

## ⚙️ Mudar nomes, apostas e tempos

Abra **`src/config.js`** com o Bloco de Notas (botão direito → **Abrir com** → **Bloco de Notas**). Dá pra mudar:
- o nome dos pontos (use o mesmo nome que está no StreamElements)
- o nome da casa e da mesa que aparecem no OBS
- as apostas mínima e máxima, os tempos e as mensagens automáticas
- os prêmios da roleta, as chances, o custo do giro e quanto tempo cada pessoa espera pra girar de novo

Mude só o que está **entre aspas** ou os **números**. Depois de salvar, feche o bot e ligue de novo.

---

## 🔄 Atualizar o bot

1. Baixe o ZIP novo (passo 1) e extraia.
2. Copie da pasta antiga para a nova: o arquivo **`.env`** e a pasta **`tokens`**. Se você mudou o `src/config.js`, copie ele também.
3. Dê dois cliques no **`1-instalar.bat`** da pasta nova e depois use ela normalmente.

---

## 🆘 Deu problema?

| O que aparece | O que fazer |
|---|---|
| `Faltam no .env: ...` | Abra o `.env` e preencha o que está faltando (passo 4) |
| `Falta autorizar o bot` | Rode o `2-autorizar.bat` (passo 5) |
| O bot liga mas não responde no chat | Confira se `CANAL` e `BOT_USUARIO` estão certos e em minúsculas |
| `a banca está com problemas agora` | Confira o `SE_ACCOUNT_ID` e o `SE_JWT`. O JWT muda se você clicar em "regenerar" no StreamElements |
| A mesa não aparece no OBS | O bot precisa estar ligado. Clique com o botão direito na fonte → **Atualizar** |
| Roleta: "escapou (o bot não tem permissão pra mutar)" | Se o bot é uma conta separada, dê moderador pra ela (`/mod nomedobot`). Depois rode o `2-autorizar.bat` de novo |

Se não resolver, tire um print da janela preta e mande pra quem te passou o bot.
