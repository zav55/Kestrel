# Kestrel

A demo market-charting platform: live charts, screeners, trade ideas, alerts and a security center. It is a static site with no build step and no dependencies. Everything (charts, sparklines, heatmaps) is drawn in code on `<canvas>`, so there are no image files.

> All market data is simulated. Prices come from a seeded random walk and tick once a second. Sign-in is a front-end demo: any valid email and a password of 8+ characters works.

## Pages

| Page | What it shows |
| --- | --- |
| `index.html` | Landing page: live hero chart, a scroll-driven session replay, tools rail, markets, security, plans, symbol search |
| `chart.html` | Full charting workspace: 6 chart types, 1m to 1W, SMA/EMA/Bollinger/VWAP, RSI/MACD/Stochastic, drawing tools, watchlist, alerts, paper trading |
| `markets.html` | Index cards, sortable screener, heatmap, gainers and losers |
| `ideas.html` | Trade-idea feed with mini charts; publish an idea when signed in |
| `pricing.html` | Basic / Pro / Premium, monthly or yearly, comparison table, FAQ |
| `security.html` | Two-factor setup with real TOTP codes, password change, recovery codes, sessions, activity |
| `signin.html` / `signup.html` | Sign-in with a 2FA step and lockout; sign-up with password rules |

## Run locally

```bash
python3 -m http.server 4600
```

Then open http://localhost:4600.

## Deploy

Vercel serves it as-is: no framework, no build command, output directory is the repo root. `vercel.json` turns on clean URLs (`/chart` instead of `/chart.html`).

## Structure

```
assets/
  css/site.css       design tokens and shared components
  css/auth.css       sign-in / sign-up layout
  js/data.js         simulated market data and live tick feed
  js/chart.js        canvas chart engine (candles, indicators, drawings, pan/zoom)
  js/heatmap.js      squarified treemap heatmap
  js/site.js         shared header, ticker tape, footer, symbol search, toasts
  js/totp.js         RFC 6238 TOTP via Web Crypto
  js/authshow.js     live chart panel on the auth pages
  scrollcraft.js/css scroll-driven animation engine (MIT, see SCROLLCRAFT-LICENSE.txt)
```

## Credits

Scroll animation engine: [scroll-craft](https://github.com/nateherkai/scroll-craft) by Nate Herk, MIT license.
