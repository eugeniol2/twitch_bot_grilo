import { randomInt } from 'node:crypto';

const NAIPES = ['♠', '♥', '♦', '♣'];
const VALORES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function novoBaralho() {
  const cartas = [];
  for (const n of NAIPES) for (const v of VALORES) cartas.push({ v, n });
  // Embaralhamento Fisher-Yates com aleatoriedade criptográfica
  for (let i = cartas.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
  }
  return cartas;
}

export function valorMao(mao) {
  let total = 0;
  let ases = 0;
  for (const c of mao) {
    if (c.v === 'A') { total += 11; ases++; }
    else if (['J', 'Q', 'K'].includes(c.v)) total += 10;
    else total += Number(c.v);
  }
  while (total > 21 && ases > 0) { total -= 10; ases--; }
  return total;
}

export const ehBlackjack = (mao) => mao.length === 2 && valorMao(mao) === 21;

export const mostrar = (mao) => mao.map((c) => `${c.v}${c.n}`).join(' ');
