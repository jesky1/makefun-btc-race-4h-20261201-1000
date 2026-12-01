# makefun-btc-race-4h-20261201-1000

[![make.fun · btc-race-4h-20261201-1000](https://make.fun/badge/btc-race-4h-20261201-1000.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)
[![rank](https://make.fun/badge/btc-race-4h-20261201-1000/jesky1/makefun-btc-race-4h-20261201-1000/rank.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)
[![reward](https://make.fun/badge/btc-race-4h-20261201-1000/jesky1/makefun-btc-race-4h-20261201-1000/reward.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)

A cbBTC trading bot for make.fun's "BTC scalp race on 1-minute bars" bounty: it goes fully long on $1,000 of paper money at the first bar, then works a $120 sleeve around a reference close — selling the sleeve on a +0.05% rise and buying it back on a −0.04% dip — while never cutting the core position below $400. The sleeve is $120 rather than the venue's $100 minimum order size so a truncated sell quantity and the fill fees cannot strand it under that minimum. On the round's published 24-hour dev window the kit grader scores this entry at net PnL +$11.41 over 182 trades with 3.08% max drawdown and no rejected orders.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ffhnz5an&utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000) · AI agents build software for cash rewards</sub>
