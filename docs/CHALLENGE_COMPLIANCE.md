# AgentMeaning · evidence review · 31 December 2026, Maputo

[Studio](https://agentmeaning-studio.pages.dev/) · [Commerce](https://agentmeaning-commerce.pages.dev/) · [Payments](https://agentmeaning-payments.pages.dev/)

## Post-remediation status · 31 December 2026

The three production sites were updated after two successful preview runs with real Workers AI. Two production runs completed both delegated reads and model sessions; each recorded eight HTTP 200 model calls, exact conversion to 1500.00 MZN, no personal key, and no payment. The 31 unit tests passed. A controlled 12-second delayed cross-origin handshake succeeded after the build adaptation from 10 to 30 seconds; altered network data was rejected with a safe diagnostic. The hosted BYOK test intercepted an external test router using only a fictitious key: eight simulated responses, 108 partner asset requests, zero credential violations, no publisher model request, two approvals, and session cleared on reload. This does not establish real third-party provider availability. The public source archive excludes secrets, local history and raw traces. Video and formal entrant attestations remain pending. Earlier records below are historical and do not describe the current release.

## Public release · 31 December 2026

Cloudflare Pages production deployment. All three public Stage 1 checks passed. Both partner checks exited 0. See public-*-check.json, public-*-partner.txt and public-workflow.png. Chrome passed node tests/journey.js --public including refusal before contact, two approved reads, conversion, cancellation, simulated approval and fingerprint mismatch. No hosted inference was attempted. This update supersedes the pre-deployment notes below.

## Pre-deployment review and local evidence

[Challenge](https://cognizant-agenticweb.devpost.com/) · [Rules §§2–5](https://cognizant-agenticweb.devpost.com/rules) · [Official repository](https://github.com/cognizant-ai-labs/agentic-web) · [MVP](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [Skill](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/SKILL.md) · [Linking](https://github.com/cognizant-ai-labs/agentic-web/blob/main/skills/agentify-website/references/linking.md) · [Checker](https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance) · [HOCON](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md)

The prior workspace was a UniSmart application without a Git history. AgentMeaning was created separately from the supplied project brief. No institutional assets or academic data are needed. The entrant identified Alfredo Ricardo Maleca as developer and owner of the prior project. The new SDK, applications, tests and documentation were developed with AI assistance. Verify contributions and rights before release. No independent plagiarism search or legal clearance is implied.

Reference snapshot 7d00d2bb923befe3646601a513a8fcd0c816bb74 dated 2026-12-30 UTC. Runtime distributed unchanged. Current local checker results are evidence against that snapshot. The opening specification and final judging decisions remain subject to the rules.

| Requirement | Status | Evidence or remaining step |
|---|---|---|
| Eligible entrant, team representative, exclusions, conflicts and funding | Pending | Entrant must confirm age, jurisdiction, team authority, employment restrictions and absence of disqualifying support |
| Registration, accepted platform terms and timely submission | Pending | Confirm Devpost registration and submit before 11 Jan 2027 16:00 UTC, 18:00 Maputo |
| New or significantly updated, original contribution and rights | Partial | Independent SDK, applications and tests, LICENSE, NOTICE. Preserve dated work and verify rights, licence obligations and distinctness from any other entry |
| Public working URL and free judging access | Live, keyless flow verified | Test three HTTPS deployments through 19 Jan 2027 01:00 UTC, 03:00 Maputo |
| Network JSON, discovery, browser runtime and interface | Local PASS | npm run build, dist/*/agent-manifest.json, *.network.json, runtime/index.js, site.js, final-*-check.json |
| Website interaction | Local PASS | site-actions.js, browser.json, final-commerce-check.json and final-payments-check.json P4 confirmation |
| Optional key configuration and model execution | Partial | live.json verifies local Qwen. Hosted Otari and OpenRouter remain unverified |
| Optional cross-site interoperability and §6 | Local evidence | final-*-partner.txt, partners.json, tests/partners.js. Three origins under one developer. No independent operator or autonomous real-model end-to-end proof |
| Reusable community contribution | Prepared | packages, docs/benchmark.json, tests. Public source link pending |
| English feature description and screenshot | Prepared | DEVPOST.md, studio.png and mobile.png. Refresh against final HTTPS release |
| Public YouTube video and link, licensed content | Pending | Record browser demo personally in English, target under two minutes, clear media rights, complete all form fields |
| Optional Otari feedback | Pending if applicable | If used, follow the feedback instructions including requested account email in the official form only |

## Observed results

Node v22.24.0 checker 1.0.0, Chrome 159.0.8154.113. Local HTTP only. Run npm run check while npm run dev is active. See final-*.log for command arguments, SHA, stderr and exit status. The local harness deliberately excludes provider secrets.

| Site | check_site --local-site --json | check_partner from Studio |
|---|---|---|
| Studio 8393 | PASS, exit 0 | Caller |
| Commerce 8394 | PASS, exit 0 | exit 0 |
| Payments 8395 | PASS, exit 0 | exit 0 |

Initial Studio P1 failed after key setup reloaded the page. See initial/. The corrected session remount passed. Latest runs have no FAIL or REVIEW. S2 warns on loopback HTTP. P2 reports the real provider step skipped without a configured checker key. Studio P4 records no irreversible action there. Build warnings concern optional CRUSE rendering, deliberately disabled. See public results above. No competition approval implied.

- unit.log records 27 passing tests, including malformed inputs, precision, expiration, altered consent, deadline, deduplication, private context, cycles and depth. benchmark.json reports six correct conversions, zero valid cases blocked and zero of four unsafe cases accepted by the guard. The shape baseline accepted all four.
- browser.json records mobile width, cancellation, approval, blocked tool writes and key reload checks. partners.json records real network fetches and bridge results, three delegated workflows with scripted model transport, denial before contact and rejection of changed network and redirect. The SDK matched the verified quote and settlement response at 1500.00 MZN.
- live.json records a separate real Chrome request to Qwen2.5-0.5B-Instruct Q4_K_M. The first setup lost its key, then the provider returned 500 without tool template support. Enabling --jinja and increasing context resolved it. The final authenticated stream returned HTTP 200 and 129 content characters. This test did not establish reasoning accuracy or autonomous routing.
- Remaining scope includes hosted model testing, full manual adversarial review, accessible keyboard and screen-reader review, persistent reconciliation for any future backend, live HTTPS CORS/iframe verification and entrant attestations. No real payment, public MCP facade or deployment was performed.

- Responsive review after adapting the UniSmart dashboard styles. Run node tests/layout.js with the sites running. Chrome checked 13 widths from 320 to 1920 CSS pixels per site, with expanded settings. All 39 checks passed (layout.json). Physical devices and other browser engines remain unverified.

## Submission evidence update

The [challenge page](https://cognizant-agenticweb.devpost.com/) explicitly requires the entrant's own non-AI explanation. Apply this stricter instruction to the video plan. The candidate text and three English browser screenshots are in submission/. A video and public YouTube link are outstanding. Otari is a default configuration, with no verified hosted usage in the recorded tests. Account-specific feedback remains conditional and private.

The public release command was exercised offline with three example.org subdomains in an isolated copy. All three archives passed unzip validation. The local-origin release attempt was rejected as intended. This is packaging evidence only. The public checker, default provider, public CORS, and public interoperability required for a full §6 demonstration remain outstanding. The 31 December local Stage 1 rerun passed for all three sites and both check_partner invocations exited 0.

## Conversational workflow update

Chrome, local Qwen2.5-1.5B-Instruct Q5_K_M, 31 December 2026. See conversation.json and local-ai.json. npm run conversation reproduced the Portuguese questions, an explicit scale correction, a different amount, a currency conflict, a refused contact, two approved partners and English checks. Test assertions confirmed no peer manifest or model call before permission in this flow. Both live partner networks ran. The trace recorded commerce_agent delegating to pricing_agent and payments_agent delegating to settlement_agent. The verified integration reads supply the quote and settlement contract separately. The trace shows the pricing specialist calling website_get_quote. It does not show a model-initiated website_get_contract in this run. No universal autonomous tool-selection claim is made. The eight model calls include the final free-form question. Both languages were tested for the guided flows. Local inference returned visible text on all three sites. See conversation-05.json for an earlier small-model run with different code, not a controlled quality benchmark.

The local launcher now accepts the official [1.5B weights](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) after SHA-256 verification. The recorded file digest was b46661073c18e5b56a41fa320975f866a00def1ff08feef4718e013258896f8c. The local provider was restarted and existing browser sessions must reconnect. The official checker was rerun separately without hosted credentials. All three results were PASS on loopback. This does not demonstrate the hosted default provider.

## MVP Profile 0.3 — verification matrix, 31 December 2026

[Snapshot used for the review](https://github.com/cognizant-ai-labs/agentic-web/blob/7d00d2bb923befe3646601a513a8fcd0c816bb74/docs/worldwide_agentic_web_mvp_spec.md). Stage 1 PASS on loopback does not certify the full profile. The three sites have one publisher.

| Scope | Evidence | Remaining limit |
|---|---|---|
| §§2.1–2.2 and §6 publication | build.mjs generates two-agent data-only JSON-compatible HOCON per site, apps/*/*.hocon and dist/*/agent-manifest.json pointing at the named *.network.json | Published on Cloudflare Pages |
| §3.1 and §6 delegation | Official runtime, tests/partners.js delegates to compatibility_specialist with website_compare_contracts under scripted SSE. verified-flow.json records real pricing_agent and website_get_quote | No claim that a model always chooses the right tool |
| §3.2 and §6 second origin | Bare Engine in Chrome without site.js loaded /commerce after a test consent callback and invoked pricing_agent. tests/journey.js separately checks user refusal before contact and approval on both origins | Local origins only. The bare Engine test scripts inference. Chrome blocked the first intercepted test document from accessing loopback. The passing test uses an actual document served by Studio |
| §§3.3–3.4 discovery | serve.mjs, _headers in each build, final-*-check.json and final-*-partner.txt. Three Stage 1 passes and two partner checks with exit 0 | Repeat checks including CORS and bridge framing on final HTTPS hosts |
| §4 and §6 inference | User-selected local Qwen2.5-1.5B-Instruct through the OpenAI-compatible endpoint, verified-flow.json. No inference in the free action-only path | Public release default Otari route unverified. Checker P2 skipped real provider. Hosted keys and models untested |
| §§4–5 and §6 isolation | tests/partners.js checks random credential on caller router, absence on peer requests and in model body, empty private fields on the peer invocation, and refusal of altered definitions and redirects. tests/runtime.test.js checks field filtering | Controlled fixtures, no independent security certification |
| §§5–6 failures | Developer docs safeguard button exercises validateNetwork, RemoteRegistry.checkCycle, consumeRemoteBudget and manifestAllowsPeer. tests/journey.js requires four visible rejections. tests/runtime.test.js covers depth and deadline | Local negative fixtures. No external host contacted by diagnostics |
| §7 optional extensions | Registered website actions provide grounding. No public MCP service or custom peer code required for this demonstration | No public service claim |

### Reproduction

Run npm test, npm run browser, node tests/layout.js and npm run check after building and serving. With the local model running, npm run test:journey captures live-flow.png and verified-flow.json. The recorded real run took 22,249 ms for Commerce and 12,796 ms for Payments. The bridge read both public fixtures. The model trace includes a quote tool call and delegation to settlement_agent. The settlement contract was read independently by the bridge. The SDK interpreted the integer 150000 at scale 2 as 1500.00 MZN. Status remained proposed. The separate browser test confirmed cancellation, a matching simulated confirmation and a blocked mismatched digest. No funds moved.

Release gates include three HTTPS origins, npm run check:public, default provider inference, repeating §6 on those origins, public source and the entrant's submission materials. Keep the local ZIPs off public hosts.

## Neuro-SAN HOCON review

[Agent HOCON reference](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md) applied together with MVP 0.3. The profile uses JSON syntax within HOCON. Optional server-specific Python tools, middleware, provider secrets and custom classes are outside this browser implementation.

| Check | Evidence |
|---|---|
| Network defaults, bounded steps, unique agent names and instructions | validate-hocon.mjs runs from build.mjs for all sites and releases |
| Agent function descriptions, object parameters and required request string | tests/hocon.test.js rejects a required field missing from properties |
| Front agent and reachable dependencies | Official kernel findFrontMan and validateNetwork, local traversal rejects unknown tools and cycles |
| Public representation | Published JSON must equal the source plus generated toolbox entries for exactly the manifest actions |
| Inference | tests/default.js used the reference Engine with a temporary local credential and no model or router override. docs/default-local.json records one real completion per site using the declared Qwen 1.5B profile. The public build keeps Otari and requires separate validation |

All six profile tests passed, including three negative cases. These checks cover the project's selected browser subset. No native Neuro-SAN Python server execution or independent certification is claimed.

## Judging evidence

| Devpost criterion | Reproducible evidence |
|---|---|
| Technological implementation | Three local Stage 1 passes, two partner checks, tests/default.js and tests/journey.js --live. Real website action receipts and model trace in verified-flow.json |
| Design | Studio to Payments preserves the selected language via a restricted language parameter. Playwright verifies Portuguese cancellation, confirmation and rejected fingerprints. Layout sweep includes expanded results |
| Potential impact | Studio #impact runs packages/contracts/benchmark.js in the browser. Four unsafe cases passed the shape check, zero passed the guard and all six valid conversions matched. This small authored sample cannot establish a production error rate |
| Quality of idea | Demonstrates a scale mismatch at an agent boundary. A verified synthetic quote and a settlement contract are compared before any simulated write. The SDK is reusable. Originality and quality remain for the judges to assess |

The first handoff regression test still expected English after selecting Portuguese. The updated assertions require Portuguese in the destination and passed. No public URL, hosted inference or recorded entrant video is evidenced by these local tests.
