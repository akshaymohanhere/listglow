# ListGlow

Amazon listing audit and organic growth tool for US, UK and Canada sellers. Paste an ASIN to get a health score, keyword opportunities, competitor gaps, an optimized listing draft with a before/after preview, an image audit with A/B testing rounds, rank tracking and a 30-day plan.

## Status

This is a front-end demo in a single file (`index.html`):

- Every ASIN shows the same sample product.
- Accounts and plans are stored only in the visitor's browser.
- No payments are taken and nothing is published to Amazon.

## Run it

Open `index.html` in a browser. No build step.

## Publish with GitHub Pages

Settings → Pages → Source: "Deploy from a branch" → Branch `main`, folder `/ (root)` → Save. The site appears at `https://<username>.github.io/<repo>/` after a minute or two.

## To make it a real product

| Piece | Service |
|---|---|
| Accounts and database | Backend server (e.g. Node or Python) with Postgres or SQLite |
| Product data and images | Amazon Selling Partner API (Catalog Items) |
| Search volumes and ranks | DataForSEO Amazon Labs (paid) |
| Payments | Stripe Checkout |
| Main image A/B tests | Amazon Manage Your Experiments (Brand Registry) |

Keep all API keys in server environment variables, never in the browser.

Not affiliated with or endorsed by Amazon.
