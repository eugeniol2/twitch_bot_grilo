// 🎡 Roleta — !roleta
// A roda gira na tela e cai num prêmio (ou castigo), sorteado pelas chances do config.js.
// Prêmios: ganha pontos, perde pontos, nada ou mutado (timeout no chat).
// Um giro por vez; cada pessoa espera um tempo entre giros.
// No chat só sai o resultado (depois da animação + atraso da live, sem spoiler).
import { randomInt } from 'node:crypto';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export class Roleta {
  constructor({ banco, say, cfg }) {
    this.banco = banco;
    this.say = say;
    this.cfg = cfg;
    this.c = cfg.roleta;
    this.girando = false;
    this.ultimoGiro = new Map(); // login -> hora
    this.ultimoAviso = 0;
    this.onEstado = null; // tela
    this.mutar = async () => ({ ok: false }); // (login, segundos) => { ok, erro }
  }

  get p() { return this.cfg.nomePontos; }
  #fmt(n) { return Math.round(n).toLocaleString('pt-BR'); }

  #sortear() {
    const lista = this.c.premios;
    const total = lista.reduce((s, x) => s + x.chance, 0);
    let r = (randomInt(1_000_000) / 1_000_000) * total;
    for (let i = 0; i < lista.length; i++) { r -= lista[i].chance; if (r < 0) return i; }
    return lista.length - 1;
  }

  #avisar(texto) {
    if (Date.now() - this.ultimoAviso < 10000) return; // não vira spam
    this.ultimoAviso = Date.now();
    this.say(texto);
  }

  // Texto das regras com as chances reais (usado no !regras roleta)
  regras() {
    const r = this.c;
    const soma = r.premios.reduce((s, x) => s + x.chance, 0);
    const lista = r.premios.slice().sort((a, b) => b.chance - a.chance)
      .map((x) => `${x.emoji} ${x.nome} ${(Math.round((x.chance / soma) * 1000) / 10).toLocaleString('pt-BR')}%`).join(' · ');
    return `🎡 ROLETA: !roleta ${r.custo > 0 ? `custa ${r.custo} ${this.p}` : 'é de graça'} ` +
      `(1 giro a cada ${r.cooldownPorPessoaMin} min por pessoa). Chances: ${lista}.`;
  }

  async girar(login, nome) {
    if (this.girando) { this.#avisar(`🎡 @${nome} a roleta já está girando, espere parar!`); return; }
    const falta = this.cfg.semEspera?.(login) ? 0 : (this.ultimoGiro.get(login) ?? 0) + this.c.cooldownPorPessoaMin * 60000 - Date.now();
    if (falta > 0) {
      const min = Math.ceil(falta / 60000);
      this.#avisar(`🎡 @${nome} você já girou. Tente de novo em ${min} min.`);
      return;
    }
    this.girando = true;
    try {
      // custo 0 = giro de graça (não cobra nada)
      if (this.c.custo > 0) {
        let ok = false;
        try { ok = await this.banco.cobrar(login, this.c.custo); } catch (e) { console.error('[ERRO roleta]', e); }
        if (!ok) { this.#avisar(`🎡 @${nome} girar a roleta custa ${this.#fmt(this.c.custo)} ${this.p}. Veja seu saldo com !saldo.`); return; }
      }
      this.ultimoGiro.set(login, Date.now());

      const i = this.#sortear();
      const premio = this.c.premios[i];
      const giro = {
        ativo: true, nome, resultado: i, inicio: Date.now(), duracao: this.c.giroSeg * 1000,
        fatias: this.c.premios.map((x) => ({ emoji: x.emoji, nome: x.nome, chance: x.chance })),
      };
      this.#emitir(giro);
      await espera(giro.duracao + 300);

      const texto = await this.#aplicar(login, nome, premio);
      this.#emitir({ ...giro, parou: true, texto: texto.tela });
      setTimeout(() => this.say(texto.chat), (this.cfg.atrasoResultadoSeg ?? 6) * 1000);
      setTimeout(() => { if (!this.girando) this.#emitir({ ativo: false }); }, 9000);
    } finally {
      this.girando = false;
    }
  }

  #emitir(e) {
    try { this.onEstado?.(e); } catch (err) { console.error('[ERRO overlay roleta]', err); }
  }

  async #aplicar(login, nome, premio) {
    switch (premio.tipo) {
      case 'mute': {
        const seg = premio.segundos ?? 600;
        const r = await this.mutar(login, seg).catch(() => ({ ok: false }));
        if (!r.ok) return { tela: `🔇 Mutado... mas escapou!`, chat: `🎡 @${nome} tirou 🔇 MUTADO, mas escapou (${r.erro ?? 'não deu pra mutar'}). Sorte grande! 🍀` };
        return { tela: `🔇 ${nome} foi MUTADO por ${Math.round(seg / 60)} min!`, chat: `🎡 @${nome} girou a roleta e tirou 🔇 MUTADO por ${Math.round(seg / 60)} minutos! Até mais 👋` };
      }
      case 'perde': {
        let saldo = 0;
        try { saldo = await this.banco.saldo(login); } catch {}
        const v = Math.min(premio.valor, Math.max(0, saldo));
        if (v > 0) {
          try { await this.banco.cobrar(login, v); } catch (e) { console.error('[ERRO roleta]', e); }
        }
        return { tela: `💸 ${nome} perdeu ${this.#fmt(v)}!`, chat: `🎡 @${nome} girou a roleta e tirou 💸 PERDEU ${this.#fmt(v)} ${this.p}! A casa agradece 🎩` };
      }
      case 'ganha': {
        try {
          await this.banco.adicionar(login, premio.valor);
        } catch (e) {
          console.error('[ERRO roleta pagamento]', e);
          this.say(`⚠️ Não consegui pagar @${nome}. Um mod precisa dar na mão (!addpoints ${login} ${premio.valor}).`);
        }
        return { tela: `${premio.emoji} ${nome} ganhou +${this.#fmt(premio.valor)}!`, chat: `🎡 @${nome} girou a roleta e GANHOU ${premio.emoji} +${this.#fmt(premio.valor)} ${this.p}!` };
      }
      default:
        return { tela: `💨 Nada... passou raspando!`, chat: `🎡 @${nome} girou a roleta e... 💨 nada. Passou raspando!` };
    }
  }
}
