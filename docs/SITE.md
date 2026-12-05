# The Binders website

`site/` is a static site for binders.io: `index.html` (Binders Hub, the front page), `mac.html` (Binders for Mac), `privacy.html`, `terms.html`, `licenses.html`, `404.html`,
`landing.css`, `landing.js`, `styles.css`, `main.js`, `assets/`. No build step and no runtime dependencies. Open
`site/index.html` in a browser, or serve it with `python3 -m http.server --directory site`.

## The design

The front page (`index.html`, `hub.css`) is Binders Hub's, in the Hub web app's own look since its Dec 2026 redesign: white on black, one indigo accent (`--accent`), colour otherwise only for state, and the platform's own type (SF Pro on a Mac, Segoe UI Variable on Windows, Inter where it's installed), so the page downloads no fonts. Its film (`assets/hub-film.mp4`, footage of the demo hub recorded frame by frame on a virtual clock, with captions over it) and its screenshots (`assets/hub-*`) are of binders-server's demo hub, never a real one. An inline script sends the Mac page's old anchors (`/#download` and the rest) to `mac.html`. The download link, version and checksum are on `mac.html`, which `scripts/release.sh` updates and `scripts/deploy-site.sh` checks.

The front page moves (`hub.js`), and nothing depends on it: with no script, or with reduced motion, the page shows its finished state and the screenshots. The hero's three cards act out a question answered, a finding fixed and a change set merged, on a loop; the lifecycle rail fills step by step; each step's state pill moves through its `data-states`; sections rise in as they come into view. The hero and five steps play clips of the demo hub at work (`assets/hub-clip-*.mp4`, 1600×1000, 30 fps, 6 to 11 s, each fading into its own first frame so the loop has no jump, with that first frame as `hub-clip-*.webp`). A clip is fetched when it comes near, plays only while a third of it is on screen, and keeps the step's screenshot as its poster until it loads, so a reader with reduced motion never downloads one. Clips and the film come from the same frame-by-frame recorder; a static server used to preview them must answer byte ranges (S3 and CloudFront do, `python3 -m http.server` doesn't, and Chrome then sometimes never starts a clip).

The front page's sections, in order: the hero (Home with the live agent network, with a card asking a question, a Challenge finding and a change set floating over it) and the seven-step lifecycle rail; the film (`#film`); the flow, one step per row with its screen (spec, agents, briefs, the Network, change sets merged together, Challenge, Delivery and the Timeline); the Brain (`#brain`); "Machines and models" (`#run`: adding a machine in one line, cloud runs, models through the hub); "What sets it apart", six cards in a 3×2 grid (change sets, Challenge, repo briefs, test plans, the Network, Jira); "Work that runs on its own", six cards (agents handing work on, shared trees, scheduled jobs, folder rules, listeners, channels); trust and control; self-host, with the other ways to run it (Helm, ECS, systemd, GHCR) and adding a machine on Mac, Linux or Windows; and the Mac teaser. The copy follows the hub's README and docs/DESIGN.md in binders-server: every claim maps to built code, and when a feature lands there, check whether the flow, the card grids or the trust list should say so. Cloud runs name only the backends run against live accounts (Azure and a Linux host of your own).

The Mac page:

The landing page is a dark, Mac-native editorial surface: an ivory-and-lavender palette, a CSS-built Mac app composition in
the hero, a live spec-to-swarm workflow, a bento of the product's core surfaces, an interface showcase with the app's current
light screenshots, a privacy ledger, and a closing download. It is deliberately not a generic SaaS template: the type pairs
SF Pro with a New York italic, the app window carries traffic lights and a board/card conversation, and the app's binder
colours are small accents.

The workflow section is a replayable demo of Speak → Note → Distill → Understand → Assign → Wake: a dictated product idea
becomes a Markdown spec, the spec becomes cards, dependencies and agents attach, and the approval ships a product. Its
six-step rail can be clicked to inspect any state, the replay button restarts it, and reduced motion shows the finished
state instead of auto-playing.

- Tokens are at the top of `landing.css`. The landing is dark by design; `styles.css` keeps the older light/dark treatment
  for help, privacy, terms, licenses and 404.
- `landing.js` handles the nav surface, reveals, interface tabs, mobile menu, the workflow's steps and approval, and the tour
  dialog. Without JavaScript the content and the details menu still work, and a note under the workflow explains that its
  demo needs scripting; reduced motion removes the app preview's float, the waveforms, the workflow transitions and the
  reveal transitions.
- The interface showcase uses the light product pictures. The dark set remains in `assets/` for other surfaces.
- The hero app preview is drawn in HTML and CSS, not a screenshot, so it stays crisp and can change with the product.
- The page uses system fonts and makes no third-party requests.

## Screenshots never contain real data

The product pictures are rendered by the app itself from fictional people and projects in a throwaway folder. The seeder
refuses to run unless `BINDERS_DATA_DIR` is set, so it cannot write to the real store. Render a light and a dark set, each
into a fresh folder; the dark images get a `-dark` suffix.

```
BIN=build-dev/Build/Products/Debug/Binders.app/Contents/MacOS/Binders
BINDERS_DATA_DIR=/tmp/binders-demo BINDERS_DEMO_NAME=Maya "$BIN" --selftest-demo-shots /tmp/binders-shots --appearance light --ask
BINDERS_DATA_DIR=/tmp/binders-demo-dark BINDERS_DEMO_NAME=Maya "$BIN" --selftest-demo-shots /tmp/binders-shots-dark --appearance dark
python3 scripts/make-site-shots.py /tmp/binders-shots site/assets
python3 scripts/make-site-shots.py /tmp/binders-shots-dark site/assets
```

The demo data is dated relative to the day it is rendered, so the dates in the pictures move with it. The landing page no
longer carries the old Ask demo; `main.js` still has its code for any page that uses it. Never use the Settings pages from
these runs on the site: they show the path the app is running from on the Mac that rendered them.

The demo content lives in `Binders/App/DemoData.swift`. With `--ask` the run also puts the questions in `DemoData.questions` to the real knowledge pipeline (index, search, local model) and prints the answers and their sources. The answers in the site's Ask section are copied from that output, so re-run it and update `site/main.js` if the demo data changes. `scripts/make-site-shots.py` needs Pillow.

## Publishing

`scripts/deploy-site.sh` syncs `site/` to the S3 bucket behind CloudFront, publishes the update feed, and refreshes the CDN.
It checks that the page links to the current version's GitHub release asset and that the checksum on the page matches the
disk image. Bucket and distribution are named in `site/.deploy.env` (not committed).

The app itself is not on the site: the download button links to the DMG on the GitHub release, where every download is
counted, and the update feed points the updater at the zip there. The site serves only pages, images and the feed.

For a new release: `scripts/release.sh` (which updates the page), the GitHub release, then `scripts/deploy-site.sh`. See
docs/RELEASE.md.

## Hosting

Live at https://binders.io and https://www.binders.io.

- A private, encrypted S3 bucket, readable only by a CloudFront distribution through an origin access control. Requests straight
  to the bucket are refused.
- CloudFront: HTTPS only (HTTP redirects), HTTP/2 and 3, Brotli, the managed security headers policy (HSTS, nosniff, frame
  options, referrer policy), 403 and 404 mapped to `/404.html`, a free ACM certificate for both names.
- Route 53: alias A and AAAA records for the apex and `www`.
- The bucket and the distribution are named in `site/.deploy.env`, which is not committed. `scripts/deploy-site.sh` uploads
  pages with a 5-minute cache, assets with a week, downloads as immutable, the update archive before the feed, then invalidates
  the pages.

## Contact addresses

`hello@binders.io` and `security@binders.io` are forwarded to the publisher's inbox by Amazon SES: a receive rule stores each
message and a small Lambda re-sends it, with the original sender in Reply-To. DNS for it (MX, SPF, DMARC, DKIM) is in the
binders.io zone.
