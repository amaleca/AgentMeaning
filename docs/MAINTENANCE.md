# Maintaining AgentMeaning

## Source ownership

| Change | Edit | Verify |
|---|---|---|
| Navigation, styles and translated labels | web/index.html, web/style.css, web/language.js | tests/language.js and tests/layout.js |
| Consent, runtime boot and session policy | web/site.js | tests/partners.js |
| Conversation routing, live flow and local actions | web/chat.js, web/journey.js, web/site-actions.js | tests/journey.js and tests/online.js |
| Semantic types and numerical conversions | packages/semantic-guard and packages/contracts | npm test |
| Published network, policy and asset list | build.mjs and validate-hocon.mjs | npm run build and npm test |
| Cloud inference and fixed model selection | cloudflare/worker.mjs and cloudflare/model.mjs | tests/worker.test.js and npm run test:online |
| Pages deployment | scripts/release.sh and scripts/pages.mjs | npm run check:public |

The build copies web files to the root of each site and adds the config, runtime and packages there. Run the built pages with npm run dev. Do not edit dist, release or generated apps/*.hocon files directly. Keep upstream vendor code and licence notices intact. Review upstream changes separately before replacing the reference snapshot.

## Development

Use Node 22+, npm, Google Chrome and a POSIX shell. Install with npm ci --ignore-scripts. Start npm run dev in a separate terminal, then npm run verify. The offline tests use synthetic data and a scripted response transport. The hosted tests below make real model requests.

## Release sequence

Only maintainers with Pages access should run the following. Install Wrangler 4 and log in with the approved account. The existing projects use main as their production branch. scripts/release.sh and scripts/pages.mjs restrict targets to the AgentMeaning projects. Forks need their own allowed origins and project names. Publishing the worker requires a Cloudflare Workers AI binding.

    sh scripts/release.sh --preview --workers-ai
    node scripts/pages.mjs preview commerce payments studio
    npm run test:online
    npm run release:ai
    node scripts/pages.mjs main commerce payments studio
    npm run test:online
    npm run test:public
    npm run check:public

The tests use release/origins.json from the last build. Wait for each Pages alias to serve the current build before trusting the results. The Studio pins both partner definitions. Roll back the three Pages deployments together if versions differ. For BYOK-only deployment omit --workers-ai and publish the static folders with the original Pages configuration. Never upload the working tree or source archives as site assets.

## Demonstration

Use a clean browser and synthetic data. Select Run with AI and allow each partner independently. The no-AI path remains usable when the model quota runs out. To capture the browser, run npm run record with FFmpeg on PATH or supply its executable path in FFMPEG. This records a silent MP4. The entrant must add a personal explanation and review the video before publishing.

## Bridge reliability adaptation

The build copies the upstream runtime unchanged except for a checked, local output adaptation of the iframe readiness timeout from 10 to 30 seconds. The upstream source is preserved. The popup timeout, write execution policy and origin checks are unchanged. Reads report a fixed failure stage and code (never raw provider errors); no automatic write retry is introduced. Review the adaptation on upstream runtime upgrades.
