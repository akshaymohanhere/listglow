# ListGlow

Amazon listing audit and organic growth tool for US, UK and Canada sellers. Paste an ASIN to get a health score, keyword opportunities, competitor gaps, an optimized listing draft with a before/after preview, an image audit with A/B testing rounds, rank tracking and a 30-day plan.

## Status

- `index.html`: the whole website and app in one file, published with GitHub Pages.
- `worker/worker.js`: a Cloudflare Worker that fetches real Amazon data from DataForSEO and, optionally, writes AI listing drafts.
- **Free:** paste an Amazon link, then use the ListGlow Clipper bookmark on the Amazon page to bring in the real listing and competitors. See [SETUP.md](SETUP.md).
- **Paid (optional):** connect the worker for automatic data, search volumes and ranks.
- With neither, the app shows a sample product.
- Drafts are checked against Amazon's title, bullet point, description and search term rules, with an automatic fix.
- Review Insights (what buyers praise and complain about), real rank checks on Amazon search pages 1 and 2, and a change check between clips (price, Buy Box seller, number of sellers, images, rating, Best Sellers Rank), all through the free Clipper.
- Seller audit report: a branded report to send the seller (HTML file or PDF) with what's missing, today's page next to the improved one, the new images, video, A+ Content and Brand Story. No plans or prices, so it's safe to screen-share.
- Product Image Studio makes the full image set (including lifestyle scenes from the real product photo), A+ Content, Brand Story and a 1080p MP4 product video, all in the browser.
- Accounts and plans are still stored in each visitor's browser. No payments are taken and nothing is published to Amazon.

## Run it

Open `index.html` in a browser. No build step.

## Publish with GitHub Pages

Settings → Pages → Source: "Deploy from a branch" → Branch `main`, folder `/ (root)` → Save. The site appears at `https://<username>.github.io/<repo>/` after a minute or two.

## To make it a real product

| Piece | Service |
|---|---|
| Accounts and database | Backend server (e.g. Node or Python) with Postgres or SQLite |
| Product data and images | DataForSEO Amazon API via `worker/worker.js` (done) |
| Search volumes and ranks | DataForSEO Amazon Labs via the worker (done) |
| Payments | Stripe Checkout |
| Main image A/B tests | Amazon Manage Your Experiments (Brand Registry) |

Keep all API keys in server environment variables, never in the browser.

Not affiliated with or endorsed by Amazon.
