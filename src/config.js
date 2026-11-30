// =====================================================================
//  CONFIGURAÇÕES DO BOT DO 21 — pode editar à vontade.
//  Depois de mudar algo, feche o bot e abra de novo (3-ligar-bot.bat).
// =====================================================================

export default {
  // Nome dos pontos nas mensagens (use o mesmo do "Currency name" do StreamElements)
  nomePontos: "Moedas",

  // Nomes que aparecem na mesa (overlay do OBS) e no chat
  nomeCasa: "Cassino do Grilo",
  nomeMesa: "Mesa do 21",
  // Frase no fim das vitórias. Deixe "" (vazio) pra não ter frase.
  bordao: "",

  // ---------------- 21 ----------------
  apostaMinima: 100,
  apostaMaxima: 5000,
  // Duração máxima de cada jogo (do começo ao fim). Quando acaba, quem não parou fica com o que tem.
  tempoMaximoJogoSeg: 40,
  // Segundos para o desafiado aceitar um duelo
  tempoAceitarSeg: 60,
  // Só um jogo por vez na live. Depois que um jogo termina, a mesa fica fechada por este tempo.
  cooldownMesaSeg: 40,
  // Avisar no chat quando a mesa reabrir
  avisarMesaAberta: true,
  // false = no chat só o início e o resultado do jogo (a mesa na tela mostra o resto)
  // true  = o bot também escreve cada !carta, !parar e "tempo esgotado"
  chatDetalhado21: false,
  // segundos de espera antes de mandar o resultado no chat (a live chega com atraso: evita spoiler)
  atrasoResultadoSeg: 6,
  // só dá pra desafiar quem falou no chat nos últimos X minutos
  minutosAtivoParaDesafio: 10,
  // Pagamento do "21 de cara" (Ás + carta de 10 nas 2 primeiras): 1.5 = recebe 1,5x a aposta de lucro
  pagamentoBlackjack: 1.5,

  // ---------------- 🎡 Roleta (!roleta) ----------------
  // As fatias aparecem na tela do tamanho da chance (as raras são fininhas). A ordem aqui é a ordem na roda.
  // chance = PESO de cada prêmio (a porcentagem real é o peso dividido pela soma; o !regras roleta mostra a real).
  // tipo: "ganha" (valor) · "perde" (valor) · "nada" · "mute" (segundos de timeout no chat)
  // O "mute" só funciona se o bot for o dono do canal ou moderador. Se não for, a pessoa "escapa".
  roleta: {
    custo: 0, // 0 = giro de graça
    cooldownPorPessoaMin: 30, // cada pessoa pode girar a cada X minutos
    giroSeg: 7, // duração da animação
    premios: [
      { emoji: "💰", nome: "+300", chance: 35, tipo: "ganha", valor: 300 },
      { emoji: "🔇", nome: "Mutado 10 min", chance: 10, tipo: "mute", segundos: 600 },
      { emoji: "💨", nome: "Nada", chance: 15, tipo: "nada" },
      { emoji: "💎", nome: "+1.200", chance: 8, tipo: "ganha", valor: 1200 },
      { emoji: "💸", nome: "Perde 500", chance: 17, tipo: "perde", valor: 500 },
      { emoji: "💰", nome: "+600", chance: 15, tipo: "ganha", valor: 600 },
    ],
  },

  // ---------------- Overlay da mesa no OBS ----------------
  // No OBS: Fonte de navegador -> http://localhost:3100/
  overlayPorta: 3100,

  // ---------------- Anúncio quando o bot liga ----------------
  // Deixe "" (vazio) para não anunciar
  anuncioAoLigar: "🃏 A mesa do 21 está aberta! !21 <valor> contra a banca ou !21 @amigo <valor> pra duelar. 🎡 !roleta ┃ 💰 !saldo ┃ 📖 !regras",

  // ---------------- Aviso automático ----------------
  // (só é enviado quando a mesa está livre)
  avisoIntervaloMin: 15,
  // Só manda o aviso se tiver pelo menos esse número de mensagens no chat desde o último (0 = sempre)
  avisoMinMensagens: 3,
  // Os avisos vão alternando
  avisos: [
    "🃏 Tem coragem de encarar a banca? !21 <valor> pra jogar ou !21 @amigo <valor> pra duelar. Como jogar: !regras",
    "🎡 Já girou a roleta hoje? !roleta pode dar pontos... ou te mutar 🔇 Chances: !regras roleta",
  ],
};
