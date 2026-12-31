# AgentMeaning — Semantic Execution Guard

[Studio](https://agentmeaning-studio.pages.dev/) · [Commerce](https://agentmeaning-commerce.pages.dev/) · [Payments](https://agentmeaning-payments.pages.dev/)

A shopping agent sends 150000. A settlement agent expects a decimal amount. Both can read the same JSON, but getting the scale wrong could turn a 1,500 metical order into one a hundred times larger.

AgentMeaning checks the meaning of a value before an agent can act. Its browser library compares contracts, applies an approved conversion and produces an inspectable receipt. A currency conflict blocks the operation. Missing scale also stops it, with a different explanation. Even a compatible request needs human approval before a simulated order or payment can change the page.

Studio, Commerce and Payments each publish an agent network. With the visitor’s consent, Studio can load a partner network in the browser, read its public data through a restricted bridge and verify the result independently of the model’s explanation. Each site offers English and Portuguese. The workbench works without an API key. The hosted AI route uses Cloudflare Workers AI within the available allowance. Visitors may also select a supported provider with their own key. All transactions are fictional.

Our reusable JavaScript SDK includes directional rules, exact decimal conversions and ten synthetic benchmark cases. In our local benchmark, a simple shape check accepted four unsafe examples. The guard stopped all four and converted the six valid examples correctly. These results describe the included cases only.

The intended users are developers connecting shopping assistants to checkout services that represent money differently. In Studio, select Run without AI and approve each partner separately. Review the proposed amount in Payments. Back in Studio, select Run ten checks to reproduce the comparison in your browser. The baseline checks the shape of the input only. The sample does not estimate performance on other integrations.
