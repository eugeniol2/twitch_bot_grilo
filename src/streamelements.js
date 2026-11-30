// Fala com a API do StreamElements: ler, dar e tirar pontos.
const BASE = 'https://api.streamelements.com/kappa/v2';

export class StreamElements {
  constructor(accountId, jwt) {
    this.accountId = accountId;
    this.jwt = jwt;
    // Fila por usuário, para duas operações no mesmo usuário não se atropelarem
    this.filas = new Map();
  }

  async #req(method, path) {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.jwt}`, Accept: 'application/json' },
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const corpo = await res.text().catch(() => '');
      throw new Error(`StreamElements ${method} ${path} -> ${res.status} ${corpo}`);
    }
    return res.json();
  }

  #emFila(usuario, fn) {
    const anterior = this.filas.get(usuario) ?? Promise.resolve();
    const proxima = anterior.catch(() => {}).then(fn);
    this.filas.set(usuario, proxima);
    proxima.finally(() => {
      if (this.filas.get(usuario) === proxima) this.filas.delete(usuario);
    });
    return proxima;
  }

  async saldo(usuario) {
    usuario = usuario.toLowerCase();
    const dados = await this.#req('GET', `/points/${this.accountId}/${encodeURIComponent(usuario)}`);
    return dados?.points ?? 0;
  }

  // Configuração de pontos do canal (quanto se ganha assistindo, bônus...)
  async loyalty() {
    const dados = await this.#req('GET', `/loyalty/${this.accountId}`);
    return dados?.loyalty ?? null;
  }

  // Quem tem mais pontos: [{ username, points }]
  async top(limite = 10) {
    const dados = await this.#req('GET', `/points/${this.accountId}/top?limit=${limite}`);
    return dados?.users ?? [];
  }

  // Ranking de "todos os tempos" do StreamElements (só conta pontos ganhos assistindo): [{ username, points }]
  async alltime(limite = 50) {
    const dados = await this.#req('GET', `/points/${this.accountId}/alltime?limit=${limite}`);
    return dados?.users ?? [];
  }

  // Pontos de "todos os tempos" de uma pessoa
  async alltimeDe(usuario) {
    const dados = await this.#req('GET', `/points/${this.accountId}/${encodeURIComponent(usuario.toLowerCase())}`);
    return dados?.pointsAlltime ?? 0;
  }

  // Soma (ou subtrai, se negativo). Retorna o novo saldo.
  async adicionar(usuario, quantidade) {
    usuario = usuario.toLowerCase();
    return this.#emFila(usuario, async () => {
      const dados = await this.#req(
        'PUT',
        `/points/${this.accountId}/${encodeURIComponent(usuario)}/${Math.trunc(quantidade)}`,
      );
      return dados?.newAmount;
    });
  }

  // GASTO (compra, reparo, pagamento): igual ao cobrar, mas avisa o ranking pra não descontar.
  // Apostas usam cobrar() normal (perder aposta desconta no ranking).
  async gastar(usuario, quantidade) {
    const ok = await this.cobrar(usuario, quantidade);
    if (ok) this.onGasto?.(usuario.toLowerCase(), quantidade);
    return ok;
  }

  // Devolve um gasto (compra que deu errado)
  async devolverGasto(usuario, quantidade) {
    const novo = await this.adicionar(usuario, quantidade);
    this.onGasto?.(usuario.toLowerCase(), -quantidade);
    return novo;
  }

  // Tira pontos só se a pessoa tiver o suficiente. Retorna true/false.
  async cobrar(usuario, quantidade) {
    usuario = usuario.toLowerCase();
    return this.#emFila(usuario, async () => {
      const atual = await this.saldo(usuario);
      if (atual < quantidade) return false;
      await this.#req(
        'PUT',
        `/points/${this.accountId}/${encodeURIComponent(usuario)}/${-Math.trunc(quantidade)}`,
      );
      return true;
    });
  }
}
