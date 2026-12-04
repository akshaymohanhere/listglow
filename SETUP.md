# Connect ListGlow to real Amazon data

ListGlow's website (GitHub Pages) can't call Amazon data services directly, because that would expose your paid API login to every visitor. A small free server, a Cloudflare Worker, sits in between and keeps your login secret.

```
ListGlow site (GitHub Pages)  →  your Cloudflare Worker  →  DataForSEO  →  Amazon data
```

It takes about 15 minutes. A laptop is easier than a phone for steps 2–3.

## 1. DataForSEO account

1. Sign up at https://dataforseo.com and verify your email.
2. Add funds. It's pay as you go, with no subscription.
3. Open https://app.dataforseo.com/api-access and note your **API login** and **API password**. The API password is not your account password.

Rough cost per ASIN analysis (prices from DataForSEO's pricing pages; check them for changes):

| Call | What it gets | Approx. cost |
|---|---|---|
| Amazon ASIN (live) | Title, bullets, images, price, rating, reviews, details | $0.005 |
| Amazon Products (live) | Top search results, which become competitors | $0.0033 |
| Labs Ranked Keywords (US) or Bulk Search Volume (UK/CA) | Keywords, search volume, your rank | about $0.01 |

That's about 2 cents per analysis. Results are cached for 12 hours, so opening the same ASIN again is free.

## 2. Cloudflare Worker

1. Sign up free at https://dash.cloudflare.com.
2. Go to **Workers & Pages → Create → Create Worker**. Name it `listglow-api` and tap **Deploy**.
3. Tap **Edit code**. Delete everything, then paste the whole of `worker/worker.js` from this repository. The raw file is at https://raw.githubusercontent.com/akshaymohanhere/listglow/main/worker/worker.js. Tap **Deploy**.
4. Go to the worker's **Settings → Variables and Secrets** and add:

| Name | Type | Value |
|---|---|---|
| `DFS_LOGIN` | Secret | Your DataForSEO API login |
| `DFS_PASSWORD` | Secret | Your DataForSEO API password |
| `ACCESS_KEY` | Secret | Any long random text you make up, like `lg-7f3k2-q9x81-m4p0z` |
| `ALLOWED_ORIGINS` | Text | `https://akshaymohanhere.github.io` |
| `ANTHROPIC_API_KEY` | Secret | Optional, from https://console.anthropic.com. Turns on "Rewrite with AI". |

Save and deploy.

5. Copy the worker's address, which looks like `https://listglow-api.<your-subdomain>.workers.dev`.
6. Open `<that address>/health` in your browser. You should see `"dataforseo":true`.

## 3. Connect the site

1. Open https://akshaymohanhere.github.io/listglow/ and go to **Setup**.
2. Paste the worker address and your `ACCESS_KEY`, then tap **Save and test**. The badge should say **Connected**.
3. Go to **ASIN Analyzer**, enter a real ASIN, pick the marketplace and tap **Analyze listing**.

The address and key are saved in that browser only. Do this once on each device.

## What's live and what's estimated

- **From Amazon via DataForSEO:** title, brand, bullets, images, price, rating, review count, category, details, competitors from search results, search volumes, and your current rank per keyword (US only).
- **Calculated by ListGlow:** health score, relevance, competition level, opportunity score, keyword types and placements, and the issue list.
- **Not available from this source:** backend search terms, monthly sales, conversion rate and A+ Content.
- **Optimized listing:** a keyword-based template by default. With `ANTHROPIC_API_KEY` set, "Rewrite with AI" writes a full draft from the real product data. Always check every claim before publishing on Amazon.

## Keeping costs safe

- Keep `ACCESS_KEY` set. Without it, anyone who finds your worker address could spend your DataForSEO balance.
- `ALLOWED_ORIGINS` blocks other websites from using your worker.
- The worker allows about 30 analyses per hour per visitor and caches each result for 12 hours.
- Set a low balance in DataForSEO and top up as needed.

## Note on the claude.ai preview

The preview of ListGlow inside claude.ai can't make outside requests, so live data only works on the GitHub Pages site.
