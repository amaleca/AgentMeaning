# AgentMeaning — Semantic Execution Guard for the Open Agentic Web

[Studio](https://agentmeaning-studio.pages.dev/) · [Commerce](https://agentmeaning-commerce.pages.dev/) · [Payments](https://agentmeaning-payments.pages.dev/)

Can two agents agree on a number but disagree on its meaning? Open Studio, select **Metical quote** and inspect how a minor-unit integer becomes 1500.00 MZN. Switch to **Currency conflict** or **Unknown scale**. Inspect the decision, download the receipt and try the same cases at the two partner sites. Everything is synthetic. The deterministic path works without a key.

[Maintenance guide](docs/MAINTENANCE.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](SECURITY.md)

The public demo uses Cloudflare Workers AI. Download the complete licensed source archive from the Studio Developer Docs section. The archive excludes credentials, raw traces, deployment state and unrelated files. Open Studio, choose **Run with AI** or enter **Consult both networks** in Live agents. Approve Commerce and Payments independently. Review the two receipts and compare the model trace with the deterministic decision. No actual money is transferred.

## Run from this directory

Use Node 22+, npm and Google Chrome 120+ for the tests. Serve the sites over HTTP on loopback, never file URLs.

    npm ci --ignore-scripts
    npm run build
    npm run dev

- [Studio](http://127.0.0.1:8393/) hosts the workbench and coordinator.
- [Commerce](http://127.0.0.1:8394/) quotes a Field kit and simulates an order.
- [Payments](http://127.0.0.1:8395/) publishes the settlement contract and simulates a payment.

In another terminal in the same directory run the following commands.

    npm test
    npm run browser
    npm run check

The build generates the three canonical data-only HOCON inputs under apps from build.mjs and runs the official builder and its --check for each. Change network definitions in build.mjs before regenerating. The shared site shell loads site-specific config from dist. Use exactly 127.0.0.1, as localhost is a different origin. If partner reads fail, check all three processes, origin settings, static file bytes, HTTP status and frame permissions. Rebuild together and refresh all tabs. An old session may cache a partner.

## Live AI

For an optional provider override, open Live agents. Use the API key field and Start session. Use a low-limit key approved for the intended provider. In advanced settings choose the matching model and router. The public build uses a same-origin Workers AI endpoint. The optional static build uses Otari with BYOK. Loopback builds use Qwen2.5-1.5B on port 18492 by default. Use the local button for its temporary credential. For hosted keys explicitly select the correct hosted router and model before entering the key. For OpenRouter enter https://openrouter.ai/api/v1 and a supported tool-calling model. Use manual key entry. The standard panel also contains provider links and profile controls. Persistent profiles and automatic connection flows are outside this demo. Reload to clear. Provider terms and fees apply.

Ask “Compare the selected synthetic contracts.” Then click each public read button and review the exact destination and task. The verification read can succeed independently of the model response. Compare the two receipts in Network trace. In a partner tab, try the write button and decline before testing approval. Each confirmed operation increments a counter only in that page.

Optional live test on macOS with a local llama.cpp b6000 build and the exact Qwen weights verified by tests/live.py, Python 3 and port 18492 free:

    python3 tests/live.py /path/to/llama-server /path/to/model.gguf

This creates a temporary authenticated local endpoint and closes it after the test. No key in .env. With a separately managed compatible local server use http://127.0.0.1:18492/v1 on loopback only. Enable --jinja for tools. No hosted provider was charged or verified.

## Integrate the SDK

Copy packages/semantic-guard as browser ESM. No LLM or runtime dependency.

```js
import {executeGuarded, verifyReceipt} from './packages/semantic-guard/index.js'
import {fixtures} from './packages/contracts/index.js'
const read = () => fixtures({commerce:'https://shop.example', payments:'https://pay.example'})['Metical quote']
const ledger = new Map()
const receipt = await executeGuarded(read,
  p => confirm(JSON.stringify(p)),
  p => {
    ledger.set(p.requestId, p.normalized)
    return {confirmed: ledger.has(p.requestId), requestId:p.requestId}
  })
console.log(receipt.status, await verifyReceipt(receipt))
```

See [API and architecture](docs/ARCHITECTURE.md), [security](SECURITY.md), [evidence](docs/CHALLENGE_COMPLIANCE.md) and [release guide](docs/DEVPOST.md). Before production, enforce policy and idempotency again on a trusted server.

Use the header language selector to switch between English and Portuguese (Mozambique). Only the language preference persists per origin. Technical JSON, model output and some upstream runtime messages keep their original language.

## Submission build

After reserving the three final HTTPS origins, export STUDIO_ORIGIN, COMMERCE_ORIGIN and PAYMENTS_ORIGIN in the same shell. Run npm run release on Node 22 with zip and unzip installed. It creates release/agentmeaning-{studio,commerce,payments}.zip separately from the local dist tree. Use a clean working copy. Deploy only the respective site contents to each origin root. Keep _headers, .well-known and bridge files intact. Run npm run check:public after deployment. It reads release/origins.json and writes docs/public-* using the official checker without --local-site. It can exercise the demo. Inspect its results, then verify the default model, user-selected model and partner flow manually. No public release is implied by packaging.

Use npm run screenshots with the local server running to regenerate the three English captures. See submission/ for the Devpost materials.

## Local AI button

On the development Mac run npm run dev and npm run local-ai in separate terminals. Open http://127.0.0.1:8393/#assistant and choose Test local AI · Qwen. Starting a provider creates a new chat. This option is only available at the three exact development origins. Run node tests/local-ai.js to verify all three with real requests. Stop the model with Ctrl+C before using tests/live.py, which needs the same port.

Requires Python 3.11+, llama.cpp b6000 and Qwen2.5-0.5B-Instruct Q4_K_M, both external to the archive. The launcher defaults to the temporary files on this Mac. If removed, supply paths with npm run local-ai -- /path/to/llama-server /path/to/model.gguf. The model digest must match local-ai.py. Port 18492 provides the local model and 18493 supplies a temporary in-memory credential to the three allowed browser origins. Use on a trusted single-user machine only. Origin checks do not authenticate other native processes on the machine. Never expose or tunnel these ports. Restarting rotates the key. No hosted account or contest credits are involved.

## Test the conversation

Choose Português, start local AI, then send “Quais sao os agente que podem me ajudar aqui?”, “150000 MZN”, “escala 2” and “Sim, consulte as duas redes.” Approve each named network only if intended. Open Execução e evidências to inspect the actual calls and latest calculation. Try “98765 MZN”, then “escala 0”. The demonstration catalog retains its own quote. Start a new chat to clear context.

With the three pages and Qwen running, npm run conversation exercises the bilingual read flows, a declined contact and a live two-network conversation. These synthetic tests use only loopback. The local launcher accepts the previously verified 0.5B model or the official Qwen2.5-1.5B-Instruct Q5_K_M file named qwen15.gguf beside model.gguf. Pass explicit binary and model paths for a different directory. Use Python 3.11+ and llama.cpp b6000. Model files are external and may need restoring if macOS cleans its temporary directory. No model weights or keys are included in the ZIP.

## Guided demonstration

Open [Studio](http://127.0.0.1:8393/#journey). Choose the keyless route for real website reads without inference, or start the local provider with npm run local-ai and choose Qwen. Approve Commerce and Payments separately. Inspect the evidence and export the report. Review the matching proposal on Payments before confirming a synthetic simulation. The developer section includes four local runtime rejection tests. Run npm run test:journey for the Chrome test with real local inference. See the [MVP verification matrix](docs/CHALLENGE_COMPLIANCE.md#mvp-profile-03--verification-matrix-31-december-2026).

Run node tests/default.js with all three sites and the 1.5B local model running to exercise declared defaults without overrides. npm run build validates HOCON against the generated network and manifest, including browser action bindings. npm test includes six profile checks.

From [Studio benchmark](http://127.0.0.1:8393/#impact), run ten checks and expand the decisions to compare basic JSON shape validation with semantic validation. The benchmark runs independently of chat and leaves the workbench and simulation counters unchanged.
