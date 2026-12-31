# AgentMeaning — Same number, different meaning

A shopping agent quotes 150000. A payment agent expects a decimal amount. Both can parse JSON, yet a missing scale could change the price by a factor of one hundred. AgentMeaning checks the source and destination contracts before a simulated action runs. Its reusable JavaScript guard converts exact values under an approved rule, blocks conflicts and asks for missing information. A separate human decision authorizes each simulated change.

Three browser networks demonstrate the idea. Studio can load public Commerce and Payments capabilities after consent. Two read-only bridges supply evidence that the SDK checks independently of the model's explanation. Visitors can compare structural checks, test synthetic cases and export receipts without spending money.

## Entrant narration and screen plan · 110 seconds

- 0–15 s. Introduce yourself on camera. “What does 150000 mean when two agents speak different units?”
- 15–35 s. Show the source contract, scale and 1500.00 MZN. Explain why checking JSON shape misses the difference.
- 35–55 s. Switch to USD, then remove scale. Show the blocked action, unchanged counter and two distinct reasons.
- 55–85 s. Use a configured live provider off camera. Approve the two reads, show the verified action IDs and compare the model's response with the SDK verdict. Only describe observed calls.
- 85–100 s. Open Payments. Decline once, then approve one synthetic operation. Inspect the receipt.
- 100–110 s. Show the SDK example and benchmark. Explain how another website can reuse it. Keep keys, unrelated brands and private information out of the recording.

## Static deployment checklist

1. Reserve three separate HTTPS root origins on a host supporting static custom headers, for example Cloudflare Pages. Confirm the current plan and limits. These sites need no running MacBook. The local Qwen test server is not part of hosting.
2. Export STUDIO_ORIGIN, COMMERCE_ORIGIN and PAYMENTS_ORIGIN with those exact origins, no paths or trailing slashes. The build reads the shell environment directly. Run npm run release once for all three.
3. Upload each generated release site subdirectory separately, including _headers and .well-known. Never upload the repository root. Keep cross-origin framing available for the two bridge pages. Avoid redirects, HTML fallback, JSON rewriting and caching old manifests. Publish the partners before Studio. Local ZIP files contain loopback addresses and require a rebuild before hosting.
4. In a fresh browser test consent, both reads, a denied write, mobile and model settings. From vendor with the exported variables run the following.

```sh
for origin in "$STUDIO_ORIGIN" "$COMMERCE_ORIGIN" "$PAYMENTS_ORIGIN"; do
  node conformance/check_site.mjs "$origin/" --json
done
node skills/agentify-website/scripts/check_partner.mjs "$COMMERCE_ORIGIN/commerce" --origin "$STUDIO_ORIGIN"
node skills/agentify-website/scripts/check_partner.mjs "$PAYMENTS_ORIGIN/payments" --origin "$STUDIO_ORIGIN"
```

5. Record the final HTTPS evidence and resolve any findings before sharing the source, screenshots, public YouTube link and Devpost entry. Confirm deadlines and current rules again.
