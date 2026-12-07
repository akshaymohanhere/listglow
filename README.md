# ListGlow

A private Amazon listing audit and organic growth tool for US, UK and Canada listings, for the owner's own use. It isn't a public product: the site asks for a password. Paste an Amazon product link to get a health score, keyword opportunities, competitor gaps, an optimized listing draft with a before/after preview, an image audit with A/B testing rounds, rank tracking and a 30-day plan.

## Status

- `index.html`: the whole app in one file, published with GitHub Pages behind a password screen.
- `worker/worker.js`: a Cloudflare Worker that fetches real Amazon data from DataForSEO and, optionally, writes AI listing drafts.
- **Free:** paste an Amazon product link and ListGlow reads the product from it. If Amazon blocks that, use the ListGlow Clipper bookmark on the Amazon page; the Clipper also brings in competitors, more reviews and rank checks. See [SETUP.md](SETUP.md).
- **Paid (optional):** connect the worker for automatic data, search volumes and ranks.
- With neither, the app shows a sample product.
- Drafts are checked against Amazon's title, bullet point, description and search term rules, with an automatic fix.
- Review Insights (what buyers praise and complain about), real rank checks on Amazon search pages 1 and 2, and a change check between clips (price, Buy Box seller, number of sellers, images, rating, Best Sellers Rank), all through the free Clipper.
- Seller audit report: a branded report to send the seller (HTML file or PDF) with what's missing, today's page next to the improved one, the new images, video, A+ Content and Brand Story. No plans or prices, so it's safe to screen-share.
- Product Image Studio makes the full image set (including lifestyle scenes from the real product photo), A+ Content, Brand Story and a 1080p MP4 product video, all in the browser.
- Your products, drafts and settings are stored only in your own browser. Nothing is published to Amazon.

## Run it

Open `index.html` in a browser. No build step.

## Publish with GitHub Pages

Settings → Pages → Source: "Deploy from a branch" → Branch `main`, folder `/ (root)` → Save. The site appears at `https://<username>.github.io/<repo>/` after a minute or two.

## Password

The site opens with a password screen. To change the password:

1. In ListGlow, open **Settings → Change your password**, type the new password twice and tap **Create the password line**.
2. Copy the line it gives you.
3. On GitHub, edit `index.html` and paste that line over line 7 (it starts with `<script>window.LG_LOCK=`). Commit the change.

The password itself is never stored anywhere, only a scrambled code of it (PBKDF2, 210,000 rounds). Every browser has to unlock again after a change.

**What the password does and doesn't do:** it keeps other people from using the tool through your link. Because this repository is public, the code itself can still be read on GitHub. Your products and drafts are never in the code; they stay in your browser. To hide the code too, make the repository private (GitHub Pages from a private repository needs a paid GitHub plan), or host it on Cloudflare Pages with Cloudflare Access in front, which has a free tier.

## Optional paid data

| Piece | Service |
|---|---|
| Product data and images | DataForSEO Amazon API via `worker/worker.js` (done) |
| Search volumes and ranks | DataForSEO Amazon Labs via the worker (done) |
| Main image A/B tests | Amazon Manage Your Experiments (Brand Registry) |

Keep all API keys in Cloudflare secrets, never in the browser or this repository.

Not affiliated with or endorsed by Amazon.
