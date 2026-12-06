# The Binders website

`site/` is a static site for binders.io: `index.html`, `privacy.html`, `terms.html`, `licenses.html`, `404.html`,
`hub/`, `landing.css`, `landing.js`, `styles.css`, `main.js`, `assets/`. No build step and no runtime dependencies. Open
`site/index.html` in a browser, or serve it with `python3 -m http.server --directory site`.

## The design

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

## The Hub page

`site/hub/index.html` and `site/hub/hub.css` are the Binders Hub page: light and dark, no script, its own stylesheet. The
colours at the top of `hub.css` are the proposed shared tokens, kept there until a shared stylesheet exists. The pictures
are drawn in HTML and CSS with invented data, and the page says so; replace them when the Hub's screenshots exist.

Every Hub claim on the page has to be true of the Hub's code, so check the code before changing a sentence. The page
doesn't link to a Hub address or give install steps. `scripts/release.sh` keeps its download links current, as it does for
`index.html`.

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

The demo data is dated relative to the moment it is rendered, so the dates and times in the pictures move with it:
rendered at dawn, the messages say 12:36 AM. To render a weekday afternoon, run the Debug build (ad hoc signed, so it
takes an inserted library) under libfaketime (`brew install libfaketime`), for example
`DYLD_INSERT_LIBRARIES=/opt/homebrew/lib/faketime/libfaketime.1.dylib DYLD_FORCE_FLAT_NAMESPACE=1 FAKETIME="@2026-12-04 14:40:00"`
before the commands above. The landing page no
longer carries the old Ask demo; `main.js` still has its code for any page that uses it. Never use the Settings pages from
these runs on the site: they show the path the app is running from on the Mac that rendered them.

The demo content lives in `Binders/App/DemoData.swift`. With `--ask` the run also puts the questions in `DemoData.questions` to the real knowledge pipeline (index, search, local model) and prints the answers and their sources. The answers in the site's Ask section are copied from that output, so re-run it and update `site/main.js` if the demo data changes. `scripts/make-site-shots.py` needs Pillow.

## The Hub tour

`site/assets/hub-tour.mp4` plays on `/hub` with its poster and captions, from the site's own files. It has no sound, like the Mac's tour. Nothing is filmed: `scripts/hub-tour/capture.ts` clicks through a demo hub (`demo/` in binders-server) holding only invented data and takes a picture of each state, refusing any page with something real on it or asking for anything elsewhere. Remotion then moves a camera and a cursor over those pictures.

```
cd scripts/hub-tour && npm install
node capture.ts <binders-server folder>      # build its web/ first; see demo/README.md there
npx remotion render src/index.ts HubTour out/raw.mp4
ffmpeg -i out/raw.mp4 -c copy -an -movflags +faststart ../../site/assets/hub-tour.mp4
npx remotion still src/index.ts HubTour out/poster.png --frame=270
node make-poster.mjs out/poster.png ../../site/assets/hub-tour-poster.webp
node make-captions.mjs ../../site/assets/hub-tour.vtt
```

`shots.json` holds each shot's words and the feature it comes from, so the lines on screen and the captions can't differ. Say only what's on the rebrand note's "Built, safe to say" list. It leaves out self-hosting, the Hub's address and a call to action until those are decided. The framing of the worktree shot keeps the demo agent's "Full access" setting out of view on purpose: it isn't what that line is about.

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
