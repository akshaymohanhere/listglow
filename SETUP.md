# Use real Amazon products in ListGlow

There are two ways. The first is free.

## Free: ListGlow Clipper

A one-tap bookmark that reads the Amazon page you're looking at and sends the details to ListGlow. There are no accounts, keys or costs, and no server fetches Amazon. Everything runs in your own browser tab.

**Updated December 2026:** the Clipper now also reads reviews, the Buy Box seller and number of sellers, and can check search ranks. If you saved it before, drag it to your bookmarks again (or copy the code again on a phone) to replace the old one.

### Install (one time)
- **Computer:** open ListGlow → **Setup** and drag the **ListGlow Clipper** button to your bookmarks bar.
- **Phone:**
  1. In ListGlow → **Setup**, tap **Copy the Clipper code**.
  2. Bookmark any page, then edit that bookmark: name it `ListGlow` and paste the code as its address.
  3. On Amazon, in your browser and not the Amazon app, type `ListGlow` in the address bar and tap the bookmark (Chrome), or open Bookmarks and tap it (Safari).

### Use it
1. **Quickest:** paste the product's Amazon link into **Add product** and tap **Get product details**. Share links from the Amazon app (a.co, amzn.to) work too. ListGlow reads the page through free public page readers (allorigins, Jina Reader, codetabs) and adds the product. Amazon sometimes blocks these readers; then ListGlow shows **Open on Amazon** so you can use the Clipper instead. A read from the link gets the reviews shown on the product page only; the Clipper reads more.
2. **Clipper:** on the product page, tap the Clipper. ListGlow opens with the real title, bullets, images, price, rating, reviews, details, variations, A+ status, videos, Buy Box seller, number of sellers and "bought in past month". It also reads the reviews on the page plus two pages of critical and one page of positive reviews (you need to be signed in to Amazon for those) and shows them in **Review Insights**.
   Each time you clip the same product again, ListGlow compares it with the last time and shows what changed on **Overview** and in the change log on **Organic Rank Tracker**: title, price, images, Buy Box seller, number of sellers, rating and Best Sellers Rank.
3. Search your main keyword on Amazon and tap the Clipper on the results page. ListGlow adds the top 5 organic competitors and your organic position.
4. On a competitor's product page, tap the Clipper and choose **Add as a competitor**.
5. **Rank checks:** in **Organic Rank Tracker**, pick up to 6 keywords and tap **Check ranks on Amazon**. Amazon opens in a new tab; tap the Clipper there. It searches each keyword (pages 1 and 2) and records the product's organic and sponsored position. Each check adds a point to the history.
6. **More reviews:** open the product's reviews page on Amazon and tap the Clipper there to add more reviews to Review Insights.

### Free version limits
- No search volumes. Keywords are phrases from your listing and competitors' titles, and volume shows as —.
- Ranks only go as deep as pages 1 and 2, and only when you run a check. There are no automatic alerts while you're away.
- The Clipper opens a few extra Amazon pages (review pages, keyword searches) in the background. Keep checks to a handful at a time: Amazon may show a captcha, and its Conditions of Use don't allow automated data gathering.
- Amazon changes its page layout from time to time. If something stops coming through, send a screenshot and the Clipper can be updated.
- Short links (amzn.to, a.co) can't be read. Open them and copy the full amazon.com address.

## Paid (optional): automatic data with DataForSEO

This fetches product data straight from an ASIN, with real search volumes and ranks, for about 2 cents per analysis. Set it up only if you want that.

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
3. Go to **Add product**, paste a real product link and tap **Get product details**.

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
