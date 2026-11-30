import { novoBaralho, valorMao, ehBlackjack, mostrar } from './baralho.js';

// Gerencia as partidas de 21: contra a banca e duelos entre pessoas do chat.
export class Mesa21 {
  constructor({ banco, say, cfg, botLogin }) {
    this.banco = banco;
    this.say = say;
    this.cfg = cfg;
    this.botLogin = botLogin.toLowerCase();
    this.jogos = new Map(); // login -> partida em andamento
    this.desafios = new Map(); // login do desafiado -> desafio pendente
    this.ocupados = new Set(); // logins no meio de uma operação (evita comando duplo)
    this.onEstado = null; // chamado a cada mudança, para o overlay do OBS
    // Chefão (definidos no index.js):
    this.onBancaGanhou = null; // (loginPerdedor, valor) => comissão paga ao Chefão (número)
    this.ehChefao = null; // (login) => true se é o Chefão agora
    this.onResultado = null; // (login, lucroOuPrejuizo) ao fim de cada jogo
    this.seq = 0;
    this.livreEm = 0; // timestamp em que a mesa reabre
    this.timerReabrir = null;
  }

  // Uma mesa só: retorna true se dá pra começar um jogo agora; senão avisa o motivo.
  #mesaLivre(nome, login) {
    const jogo = this.jogos.values().next().value;
    if (jogo) {
      const quem = jogo.tipo === 'banca'
        ? jogo.jogador.nome
        : jogo.jogadores.map((j) => j.nome).join(' e ');
      this.say(`@${nome} a mesa está ocupada (${quem} jogando). Espere acabar!`);
      return false;
    }
    if (this.desafios.size || this.ocupados.size) {
      this.say(`@${nome} tem um jogo começando na mesa. Espere acabar!`);
      return false;
    }
    const falta = this.cfg.semEspera?.(login) ? 0 : this.livreEm - Date.now();
    if (falta > 0) {
      const total = Math.ceil(falta / 1000);
      const m = Math.floor(total / 60);
      const s = String(total % 60).padStart(2, '0');
      this.say(`@${nome} a mesa está fechada pra limpeza 🧹 Reabre em ${m}:${s}.`);
      return false;
    }
    return true;
  }

  #iniciarCooldown() {
    const ms = (this.cfg.cooldownMesaSeg ?? 0) * 1000;
    this.livreEm = Date.now() + ms;
    clearTimeout(this.timerReabrir);
    if (ms > 0 && this.cfg.avisarMesaAberta) {
      this.timerReabrir = setTimeout(() => {
        this.say(`🎩 A ${this.cfg.nomeMesa} está aberta de novo! !21 <valor> contra a banca ou !21 @amigo <valor> pra duelar.`);
      }, ms);
    }
  }

  // Sem jogo, sem desafio pendente e fora do intervalo
  estaLivre() {
    return this.jogos.size === 0 && this.desafios.size === 0 && this.ocupados.size === 0
      && Date.now() >= this.livreEm;
  }

  // Comando de mod: reabre a mesa na hora
  liberar(nome) {
    this.livreEm = 0;
    clearTimeout(this.timerReabrir);
    this.say(`🎩 ${nome} reabriu a mesa! !21 <valor> pra jogar.`);
  }

  // Manda o estado da partida para o overlay. resultado = { tipo: 'vitoria'|'derrota'|'empate', texto }
  #emitir(jogo, resultado = null) {
    if (!this.onEstado) return;
    const oculta = jogo.tipo === 'banca' && !jogo.revelada;
    const lista = jogo.tipo === 'banca' ? [jogo.jogador] : jogo.jogadores;
    const estado = {
      id: jogo.id,
      tipo: jogo.tipo,
      pote: jogo.tipo === 'banca' ? jogo.aposta : jogo.aposta * 2,
      nomePontos: this.p,
      titulo: this.cfg.nomeCasa,
      subtitulo: this.cfg.nomeMesa,
      tempoJogada: this.cfg.tempoMaximoJogoSeg * 1000,
      banca: jogo.tipo === 'banca'
        ? {
            cartas: oculta ? [jogo.banca[0], null] : jogo.banca,
            valor: oculta ? valorMao([jogo.banca[0]]) : valorMao(jogo.banca),
          }
        : null,
      jogadores: lista.map((j) => ({
        nome: j.nome,
        cartas: j.mao,
        valor: valorMao(j.mao),
        parado: !!j.parado,
        prazo: j.parado || resultado ? null : j.prazo ?? null,
      })),
      resultado,
    };
    try { this.onEstado(estado); } catch (e) { console.error('[ERRO overlay]', e); }
  }

  get p() { return this.cfg.nomePontos; }

  // Frase de efeito no fim das vitórias (config.js > bordao). Vazio = sem frase.
  #bordao() { return this.cfg.bordao ? ` ${this.cfg.bordao}` : ''; }

  #ocupado(login) {
    return this.jogos.has(login) || this.ocupados.has(login);
  }

  #lerValor(txt) {
    const v = Number(txt);
    if (!Number.isInteger(v)) return null;
    return v;
  }

  // Resultado de uma pessoa num jogo (lucro positivo, prejuízo negativo) — usado no ranking
  #resultado(login, delta) {
    try { this.onResultado?.(login, delta); } catch (e) { console.error('[ERRO resultado]', e); }
  }

  // A banca ganhou: parte vai pro Chefão (se ele estiver presente). Retorna o texto pra juntar na mensagem.
  #comissao(loginPerdedor, valor) {
    let c = 0;
    try { c = this.onBancaGanhou?.(loginPerdedor, valor) ?? 0; } catch (e) { console.error('[ERRO comissão]', e); }
    return c > 0 ? ` (👑 ${c} foram pro Chefão)` : '';
  }

  // Mensagens lance a lance (carta, parou, tempo esgotado): só saem com chatDetalhado21 ligado,
  // porque a mesa na tela já mostra tudo isso.
  #detalhe(msg) {
    if (this.cfg.chatDetalhado21) this.say(msg);
  }

  // Resultado no chat com atraso: a live chega pro espectador alguns segundos depois,
  // então o chat esperava o resultado aparecer na tela pra não dar spoiler.
  #resultadoChat(msg) {
    setTimeout(() => this.say(msg), (this.cfg.atrasoResultadoSeg ?? 6) * 1000);
  }

  #valorValido(v, nome) {
    const { apostaMinima: min, apostaMaxima: max } = this.cfg;
    if (v === null || v < min || v > max) {
      this.say(`@${nome} a aposta tem que ser entre ${min} e ${max} ${this.p}. Ex.: !21 100`);
      return false;
    }
    return true;
  }

  async #pagar(login, nome, valor) {
    if (valor <= 0) return;
    try {
      await this.banco.adicionar(login, valor);
    } catch (e) {
      console.error('[ERRO pagamento]', login, valor, e);
      this.say(`⚠️ Não consegui pagar ${valor} ${this.p} pra @${nome}. Um mod precisa dar na mão (!addpoints ${login} ${valor}).`);
    }
  }

  // ------------------------------------------------------------------ !21
  async comando21(login, nome, args) {
    if (args.length === 0) {
      this.say(`@${nome} use !21 <valor> pra jogar contra a banca ou !21 @amigo <valor> pra duelar.`);
      return;
    }
    if (args.length >= 2) {
      const alvo = args[0].replace(/^@/, '').toLowerCase();
      const valor = this.#lerValor(args[1]);
      if (alvo === this.botLogin) return this.#iniciarBanca(login, nome, valor);
      return this.#desafiar(login, nome, alvo, args[0].replace(/^@/, ''), valor);
    }
    return this.#iniciarBanca(login, nome, this.#lerValor(args[0]));
  }

  // ---------------------------------------------------------- contra a banca
  async #iniciarBanca(login, nome, valor) {
    if (this.#ocupado(login)) {
      this.say(`@${nome} você já está numa partida. Use !carta ou !parar.`);
      return;
    }
    if (!this.#valorValido(valor, nome)) return;
    if (!this.#mesaLivre(nome, login)) return;

    this.ocupados.add(login);
    try {
      let ok;
      try {
        ok = await this.banco.cobrar(login, valor);
      } catch (e) {
        console.error('[ERRO cobrança]', e);
        this.say(`@${nome} a banca está com problemas agora, tente de novo daqui a pouco.`);
        return;
      }
      if (!ok) {
        this.say(`@${nome} você não tem ${valor} ${this.p}. Veja seu saldo com !saldo.`);
        return;
      }

      const baralho = novoBaralho();
      const jogo = {
        id: ++this.seq,
        tipo: 'banca',
        aposta: valor,
        baralho,
        jogador: { login, nome, mao: [baralho.pop(), baralho.pop()] },
        banca: [baralho.pop(), baralho.pop()],
        timer: null,
      };
      this.jogos.set(login, jogo);

      const { jogador, banca } = jogo;
      if (ehBlackjack(jogador.mao)) {
        jogo.revelada = true;
        if (ehBlackjack(banca)) {
          this.#encerrar(jogo);
          this.#emitir(jogo, { tipo: 'empate', texto: '21 dos dois lados! Aposta devolvida' });
          await this.#pagar(login, nome, valor);
          this.#resultadoChat(`🃏 @${nome} ${mostrar(jogador.mao)} = 21! Mas a banca também: ${mostrar(banca)}. Empate, aposta devolvida.`);
        } else {
          const premio = valor + Math.floor(valor * this.cfg.pagamentoBlackjack);
          this.#encerrar(jogo);
          this.#emitir(jogo, { tipo: 'vitoria', texto: `21 DE CARA! ${nome} levou ${premio}` });
          await this.#pagar(login, nome, premio);
          this.#resultado(login, premio - valor);
          this.#resultadoChat(`🎩 21 DE CARA! @${nome} ${mostrar(jogador.mao)}. Banca tinha ${mostrar(banca)}. Levou ${premio} ${this.p}!${this.#bordao()}`);
        }
        return;
      }

      this.#detalhe(
        `🃏 @${nome} apostou ${valor} ${this.p}. Suas cartas: ${mostrar(jogador.mao)} (${valorMao(jogador.mao)}). ` +
        `Banca mostra: ${mostrar([banca[0]])} 🂠. Digite !carta ou !parar`,
      );
      this.#relogio(jogo, login);
      this.#emitir(jogo);
    } finally {
      this.ocupados.delete(login);
    }
  }

  async #finalizarBanca(jogo) {
    const { jogador, banca, baralho, aposta } = jogo;
    this.#encerrar(jogo);
    jogador.parado = true;
    jogo.revelada = true;
    while (valorMao(banca) < 17) banca.push(baralho.pop());

    const vj = valorMao(jogador.mao);
    const vb = valorMao(banca);
    const inicio = `@${jogador.nome} (${vj}) vs Banca ${mostrar(banca)} (${vb})`;

    if (vb > 21 || vj > vb) {
      this.#emitir(jogo, { tipo: 'vitoria', texto: `${vb > 21 ? 'A banca estourou! ' : ''}${jogador.nome} levou ${aposta * 2}` });
      await this.#pagar(jogador.login, jogador.nome, aposta * 2);
      this.#resultado(jogador.login, aposta);
      this.#resultadoChat(`🎉 ${inicio}${vb > 21 ? ' ESTOUROU' : ''}. @${jogador.nome} ganhou ${aposta * 2} ${this.p}!`);
    } else if (vj === vb) {
      this.#emitir(jogo, { tipo: 'empate', texto: 'Empate, aposta devolvida' });
      await this.#pagar(jogador.login, jogador.nome, aposta);
      this.#resultadoChat(`🤝 ${inicio}. Empate, aposta devolvida.`);
    } else {
      this.#emitir(jogo, { tipo: 'derrota', texto: `A banca ficou com ${aposta}` });
      this.#resultadoChat(`🪒 ${inicio}. A banca ficou com seus ${aposta} ${this.p}.${this.#comissao(jogador.login, aposta)}`);
      this.#resultado(jogador.login, -aposta);
    }
  }

  // ----------------------------------------------------------------- duelos
  async #desafiar(login, nome, alvo, alvoNome, valor) {
    if (alvo === login) {
      this.say(`@${nome} você não pode duelar consigo mesmo. 😅`);
      return;
    }
    if (this.estaNoChat && !this.estaNoChat(alvo)) {
      this.say(`@${nome} ${alvoNome} não está no chat agora. Só dá pra desafiar quem falou no chat nos últimos minutos.`);
      return;
    }
    if (this.#ocupado(login)) {
      this.say(`@${nome} você já está numa partida.`);
      return;
    }
    if (this.#ocupado(alvo)) {
      this.say(`@${nome} ${alvoNome} já está numa partida.`);
      return;
    }
    if (this.desafios.has(alvo)) {
      this.say(`@${nome} ${alvoNome} já tem um desafio pendente.`);
      return;
    }
    for (const d of this.desafios.values()) {
      if (d.de === login) {
        this.say(`@${nome} você já tem um desafio pendente. Use !cancelar pra desistir dele.`);
        return;
      }
    }
    if (!this.#valorValido(valor, nome)) return;
    if (!this.#mesaLivre(nome, login)) return;

    let saldo;
    try {
      saldo = await this.banco.saldo(login);
    } catch (e) {
      console.error('[ERRO saldo]', e);
      this.say(`@${nome} a banca está com problemas agora, tente de novo daqui a pouco.`);
      return;
    }
    if (saldo < valor) {
      this.say(`@${nome} você não tem ${valor} ${this.p}. Veja seu saldo com !saldo.`);
      return;
    }

    const desafio = { de: login, deNome: nome, alvo, alvoNome, valor };
    desafio.timer = setTimeout(() => {
      if (this.desafios.get(alvo) === desafio) {
        this.desafios.delete(alvo);
        this.say(`⌛ ${alvoNome} não respondeu o desafio de @${nome}. Duelo cancelado.`);
      }
    }, this.cfg.tempoAceitarSeg * 1000);
    this.desafios.set(alvo, desafio);

    this.say(
      `⚔️ @${alvoNome}, ${nome} te desafiou no 21 valendo ${valor} ${this.p}! ` +
      `Quem ganhar leva ${valor * 2}. Digite !aceitar ou !recusar (${this.cfg.tempoAceitarSeg}s)`,
    );
  }

  async aceitar(login, nome) {
    const d = this.desafios.get(login);
    if (!d) {
      this.say(`@${nome} você não tem nenhum desafio pendente.`);
      return;
    }
    this.desafios.delete(login);
    clearTimeout(d.timer);

    if (this.#ocupado(d.de) || this.#ocupado(login)) {
      this.say(`@${nome} alguém do duelo já está em outra partida. Duelo cancelado.`);
      return;
    }

    this.ocupados.add(d.de);
    this.ocupados.add(login);
    try {
      let ok1, ok2;
      try {
        ok1 = await this.banco.cobrar(d.de, d.valor);
        if (!ok1) {
          this.say(`@${nome} ${d.deNome} não tem mais ${d.valor} ${this.p}. Duelo cancelado.`);
          return;
        }
        ok2 = await this.banco.cobrar(login, d.valor);
      } catch (e) {
        console.error('[ERRO cobrança duelo]', e);
        if (ok1) await this.#pagar(d.de, d.deNome, d.valor);
        this.say(`A banca está com problemas agora, duelo cancelado.`);
        return;
      }
      if (!ok2) {
        await this.#pagar(d.de, d.deNome, d.valor);
        this.say(`@${nome} você não tem ${d.valor} ${this.p}. Duelo cancelado.`);
        return;
      }

      const baralho = novoBaralho();
      const jogadores = [
        { login: d.de, nome: d.deNome, mao: [baralho.pop(), baralho.pop()], parado: false },
        { login, nome, mao: [baralho.pop(), baralho.pop()], parado: false },
      ];
      const jogo = { id: ++this.seq, tipo: 'duelo', aposta: d.valor, baralho, jogadores, timer: null };
      for (const j of jogadores) {
        this.jogos.set(j.login, jogo);
        if (ehBlackjack(j.mao)) j.parado = true;
      }

      const desc = jogadores
        .map((j) => `${j.nome}: ${mostrar(j.mao)} (${valorMao(j.mao)})${j.parado ? ' 21!' : ''}`)
        .join(' | ');
      this.#detalhe(`⚔️ DUELO valendo ${d.valor * 2} ${this.p}! ${desc}. Cada um joga com !carta ou !parar`);

      if (jogadores.every((j) => j.parado)) return this.#finalizarDuelo(jogo);
      for (const j of jogadores) if (!j.parado) this.#relogio(jogo, j.login);
      this.#emitir(jogo);
    } finally {
      this.ocupados.delete(d.de);
      this.ocupados.delete(login);
    }
  }

  recusar(login, nome) {
    const d = this.desafios.get(login);
    if (!d) return;
    this.desafios.delete(login);
    clearTimeout(d.timer);
    this.say(`🏳️ ${nome} recusou o duelo de @${d.deNome}.`);
  }

  cancelar(login, nome) {
    for (const [alvo, d] of this.desafios) {
      if (d.de === login) {
        this.desafios.delete(alvo);
        clearTimeout(d.timer);
        this.say(`@${nome} cancelou o desafio contra ${d.alvoNome}.`);
        return;
      }
    }
  }

  async #finalizarDuelo(jogo) {
    this.#encerrar(jogo);
    const [a, b] = jogo.jogadores;
    const va = valorMao(a.mao);
    const vb = valorMao(b.mao);
    const pa = va > 21 ? -1 : va;
    const pb = vb > 21 ? -1 : vb;
    const placar = `${a.nome} ${mostrar(a.mao)} (${va}) vs ${b.nome} ${mostrar(b.mao)} (${vb})`;

    if (pa === pb) {
      this.#emitir(jogo, { tipo: 'empate', texto: 'Empate, cada um recebe sua aposta' });
      await this.#pagar(a.login, a.nome, jogo.aposta);
      await this.#pagar(b.login, b.nome, jogo.aposta);
      this.#resultadoChat(`🤝 ${placar}. Empate, cada um recebe sua aposta de volta.`);
      return;
    }
    const vencedor = pa > pb ? a : b;
    const perdedor = vencedor === a ? b : a;
    // Recompensa pela cabeça: quem derrota o Chefão num duelo ganha um bônus pago pela casa
    let bonus = 0;
    try {
      if (this.ehChefao?.(perdedor.login)) bonus = Math.floor(jogo.aposta * 2 * (this.cfg.chefao?.recompensaCabeca ?? 0));
    } catch (e) { console.error('[ERRO recompensa]', e); }
    const premio = jogo.aposta * 2 + bonus;
    this.#emitir(jogo, { tipo: 'vitoria', texto: bonus ? `${vencedor.nome} derrubou o Chefão! +${premio}` : `${vencedor.nome} levou ${premio}` });
    await this.#pagar(vencedor.login, vencedor.nome, premio);
    this.#resultado(vencedor.login, premio - jogo.aposta);
    this.#resultado(perdedor.login, -jogo.aposta);
    if (bonus) {
      this.#resultadoChat(`🎯 ${placar}. @${vencedor.nome} DERRUBOU O CHEFÃO e levou ${jogo.aposta * 2} + ${bonus} de recompensa pela cabeça!${this.#bordao()}`);
    } else {
      this.#resultadoChat(`🏆 ${placar}. @${vencedor.nome} levou ${jogo.aposta * 2} ${this.p}!${this.#bordao()}`);
    }
  }

  // ------------------------------------------------------- !carta / !parar
  async carta(login, nome) {
    const jogo = this.jogos.get(login);
    if (!jogo) return;
    const eu = jogo.tipo === 'banca' ? jogo.jogador : jogo.jogadores.find((j) => j.login === login);
    if (eu.parado) return;

    eu.mao.push(jogo.baralho.pop());
    const v = valorMao(eu.mao);

    if (v > 21) {
      eu.parado = true;
      if (jogo.tipo === 'banca') {
        this.#encerrar(jogo);
        jogo.revelada = true;
        this.#emitir(jogo, { tipo: 'derrota', texto: `Estourou! A banca ficou com ${jogo.aposta}` });
        this.#resultadoChat(`💥 @${nome} ${mostrar(eu.mao)} (${v}) ESTOUROU! A banca ficou com seus ${jogo.aposta} ${this.p}.${this.#comissao(login, jogo.aposta)}`);
        this.#resultado(login, -jogo.aposta);
        return;
      }
      this.#detalhe(`💥 @${nome} ${mostrar(eu.mao)} (${v}) ESTOUROU!`);
      this.#emitir(jogo);
      return this.#checarDuelo(jogo, login);
    }
    if (v === 21) {
      this.#detalhe(`🔥 @${nome} ${mostrar(eu.mao)} = 21!`);
      return this.parar(login, nome, true);
    }
    this.#detalhe(`🃏 @${nome} ${mostrar(eu.mao)} (${v}). !carta ou !parar?`);
    this.#relogio(jogo, login);
    this.#emitir(jogo);
  }

  async parar(login, nome, silencioso = false) {
    const jogo = this.jogos.get(login);
    if (!jogo) return;
    if (jogo.tipo === 'banca') return this.#finalizarBanca(jogo);

    const eu = jogo.jogadores.find((j) => j.login === login);
    if (eu.parado) return;
    eu.parado = true;
    const outro = jogo.jogadores.find((j) => j.login !== login);
    if (!silencioso && !outro.parado) {
      this.#detalhe(`✋ @${nome} parou com ${valorMao(eu.mao)}. Esperando ${outro.nome}...`);
    }
    if (!outro.parado) this.#emitir(jogo);
    return this.#checarDuelo(jogo, login);
  }

  #checarDuelo(jogo) {
    if (jogo.jogadores.every((j) => j.parado)) return this.#finalizarDuelo(jogo);
  }

  // -------------------------------------------------------------- utilitários
  // Relógio do jogo inteiro: começa na primeira jogada e não recomeça.
  #relogio(jogo, login) {
    const quem = jogo.tipo === 'banca' ? jogo.jogador : jogo.jogadores.find((j) => j.login === login);
    if (!jogo.prazo) {
      const ms = this.cfg.tempoMaximoJogoSeg * 1000;
      jogo.prazo = Date.now() + ms;
      jogo.timer = setTimeout(() => this.#tempoEsgotado(jogo).catch((e) => console.error(e)), ms);
    }
    quem.prazo = jogo.prazo;
  }

  async #tempoEsgotado(jogo) {
    if (jogo.encerrado) return;
    if (jogo.tipo === 'banca') {
      this.#detalhe(`⌛ Tempo esgotado! @${jogo.jogador.nome} fica com ${valorMao(jogo.jogador.mao)}.`);
      return this.#finalizarBanca(jogo);
    }
    const faltando = jogo.jogadores.filter((j) => !j.parado);
    for (const j of faltando) j.parado = true;
    this.#detalhe(`⌛ Tempo esgotado! ${faltando.map((j) => `${j.nome} fica com ${valorMao(j.mao)}`).join(', ')}.`);
    return this.#finalizarDuelo(jogo);
  }

  #encerrar(jogo) {
    if (!jogo.encerrado) {
      jogo.encerrado = true;
      this.#iniciarCooldown();
    }
    clearTimeout(jogo.timer);
    if (jogo.tipo === 'banca') {
      this.jogos.delete(jogo.jogador.login);
    } else {
      for (const j of jogo.jogadores) {
        if (this.jogos.get(j.login) === jogo) this.jogos.delete(j.login);
      }
    }
  }
}
