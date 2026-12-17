// Published results: Section 4.1. Everything else here is computed on invented inputs.

/** Every ranked pair, with the earlier item as the human winner. */
export function pairs<T>(rank: readonly T[]): [T, T][] {
  return rank.flatMap((winner, i) => rank.slice(i + 1).map((loser): [T, T] => [winner, loser]));
}

export function comparison(winner: number, loser: number) {
  const gap = winner - loser;
  const odds = Math.exp(gap);
  const total = odds + 1;
  const chance = odds / total;
  const log = Math.log(chance);
  return { gap, odds, total, chance, log, loss: -log };
}

export function promptLoss(scores: readonly number[]) {
  const losses = pairs(scores).map(([winner, loser]) => comparison(winner, loser).loss);
  const sum = losses.reduce((a, b) => a + b, 0);
  return { losses, sum, average: sum / losses.length };
}

export function objective(share: number, beta: number, mix: boolean) {
  const chances = [share, 1 - share];
  const ratios = chances.map((p) => p / 0.5);
  const logs = ratios.map(Math.log);
  const weightedLogs = logs.map((log, i) => log * chances[i]);
  const weightedRewards = chances.map((p, i) => p * (i === 0 ? 2 : 0));
  const drift = weightedLogs[0] + weightedLogs[1];
  const reward = weightedRewards[0] + weightedRewards[1];
  const deduction = beta * drift;
  const subtotal = reward - deduction;
  const pretrainLog = Math.log(0.5);
  const gamma = mix ? 0.1 : 0;
  const pretrain = gamma * pretrainLog;
  return {
    chances,
    ratios,
    logs,
    weightedLogs,
    weightedRewards,
    drift,
    reward,
    deduction,
    subtotal,
    pretrainLog,
    gamma,
    pretrain,
    total: subtotal + pretrain,
  };
}

export const results = [
  { against: 'Against plain GPT-3', score: 85, error: 3 },
  { against: 'Against GPT-3 shown a few examples first', score: 71, error: 4 },
] as const;
