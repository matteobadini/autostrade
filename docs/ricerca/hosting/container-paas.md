# Always-on Container/VM PaaS Research — Tiny MCP Server (1–2 req/week)

Research date: 2026-07-27. Workload: authless, read-only MCP Streamable HTTP server, single user, 1–2 requests/**week**, always cold between requests, ~30–60 MB RAM, one outbound HTTPS fetch per request, needs a stable free-subdomain hostname.

---

## Fly.io

- **Free allowance: GONE for new accounts.** Fly.io's own pricing docs state new/non-legacy organizations run pay-as-you-go and "require a credit card on file." The only remaining free allotment (3× `shared-cpu-1x` 256MB VMs + 3GB storage) is scoped to **legacy Hobby-plan orgs that predate the Pay-As-You-Go rollout** — not available to new signups. — [Fly.io Resource Pricing](https://fly.io/docs/about/pricing/), seen 2026-07-27.
- New accounts get, at most, a short trial (secondary sources describe ~2 VM-hours/7-day trial) before billing kicks in — **NOT VERIFIED against a first-party page describing current trial terms**; the primary pricing doc itself just says card-on-file is required.
- **Cold start / suspend vs stop:** Fly docs on suspend/resume: resuming a **suspended** Machine (Firecracker snapshot restore) takes "a few hundred ms"; a **stopped** Machine cold-booting takes "~2+ seconds for common apps." — [Machine Suspend and Resume](https://fly.io/docs/reference/suspend-resume/), seen 2026-07-27. `auto_stop_machines`/`auto_start_machines`/`min_machines_running=0` are documented autoscale-to-zero mechanisms — [Autostop/autostart Machines](https://fly.io/docs/launch/autostop-autostart/), [Fly Proxy autostop/autostart](https://fly.io/docs/reference/fly-proxy-autostop-autostart/), seen 2026-07-27.
- **Cron:** Fly documents multiple options (Cron Manager, Supercronic, "Scheduled Machines") but explicitly notes these still run billed Machines — [Task scheduling guide](https://fly.io/docs/blueprints/task-scheduling/), [Crontab with Supercronic](https://fly.io/docs/app-guides/supercronic/), seen 2026-07-27.
- **Persistent storage:** Fly Volumes exist but are part of the paid resource model now (legacy 3GB free volume only for grandfathered orgs).
- **Disqualifier: requires a credit card and has no ongoing free compute for new users.** Even minimal always-on usage (~$1.94/mo for a 256MB shared VM per third-party estimate — NOT VERIFIED against a primary source) breaks the "zero recurring cost" requirement.

---

## Render

- **Free Web Services:** spin down after **15 minutes** of no inbound traffic; spin back up on the next request. Cold start "typically ~30 seconds to a minute," with Render's own docs describing a builtin waiting page shown to browsers during spin-up. — [Deploy for Free](https://render.com/docs/free), seen 2026-07-27.
- **Monthly cap:** **750 free instance-hours/month** per workspace; free services are suspended once the workspace exhausts this until the next month. — [Deploy for Free](https://render.com/docs/free), seen 2026-07-27. At 1-2 req/week with the service asleep the rest of the time, actual instance-hours consumed would be minutes/month, so this cap is a non-issue for this workload.
- **No stated deletion of long-idle free services** — Render's docs describe suspension (hours exhausted) and spin-down (idle 15 min), not deletion. **NOT VERIFIED**: could not find a first-party statement on whether a free service is ever deleted after months of total inactivity (some community reports describe this happening, but no first-party doc page was located confirming or denying it).
- **Credit card:** **NOT VERIFIED** from a primary source whether the Free plan requires a card at signup (Render's docs page fetched didn't state this explicitly).
- **Cron:** **No free tier** — Render Cron Jobs bill from $1/month minimum, prorated per-second/minute; there is no free cron job type. — [Cron Jobs docs](https://render.com/docs/cronjobs), seen 2026-07-27 (via search; page not directly fetched, but consistently confirmed).
- **Persistent storage:** Free web services **cannot attach a Persistent Disk** — disks require a paid instance ($0.25/GB/mo) and are ephemeral otherwise. — [Persistent Disks](https://render.com/docs/disks), seen 2026-07-27.
- **Stable URL:** Render free web services get a stable `*.onrender.com` subdomain — consistent with the always-15-min-sleep model above (this specific claim about the subdomain format is standard Render behavior but was not re-verified against a dedicated first-party page in this pass — treat as high-confidence, not primary-source-quoted).

---

## Railway

- **No permanent free tier.** Railway's pricing page: new accounts get a **one-time $5 trial credit**, described in search results as "no credit card required" for the trial itself, but this is a time/credit-boxed **trial**, not an ongoing free plan. — [Railway Pricing](https://railway.com/pricing) seen 2026-07-27 (page content fetched but truncated in tool output; core "$5 one-time trial" / no permanent free plan finding cross-confirmed via search of the same page).
- After the $5 (or 30-day window per secondary sources) is exhausted, continued use requires the Hobby ($5/mo) or Pro ($20/mo) plan — **this alone disqualifies Railway** since the requirement is zero recurring cost indefinitely.
- Secondary sources (not primary) claim a card IS required for the trial despite marketing copy — conflicting with the "no credit card" language pulled from the pricing page itself. **Flagged as inconsistent / NOT FULLY VERIFIED** which is correct; either way, the trial is time-boxed, so it fails the "indefinitely free" hard requirement regardless of card question.
- **Disqualifier: no ongoing free tier at all.**

---

## Koyeb

- Koyeb offers a **Free Instance**: 512 MB RAM, 0.1 vCPU, 2GB SSD (from search of Koyeb's own materials, cross-referenced against Koyeb blog/docs; the direct pricing-page fetch in this session returned a truncated/ambiguous page that emphasized paid Pro plan and did not clearly re-state the free instance spec — so treat the RAM/vCPU numbers as **moderately, not fully, verified** against a primary page in this session).
- **Sleep behavior:** Free Instances scale to zero ("Deep Sleep") after **1 hour** without traffic; **Deep Sleep cannot be disabled on the free tier**. — per Koyeb's own "Scale-to-Zero" and "Light Sleep" blog posts ([Scale-to-Zero docs](https://www.koyeb.com/docs/run-and-scale/scale-to-zero), [Light Sleep blog](https://www.koyeb.com/blog/avoid-cold-starts-with-scale-to-zero-light-sleep)), seen 2026-07-27.
- **Cold start:** documented as **1–5 seconds** waking from Deep Sleep. The much faster (~200ms) "Light Sleep" snapshot mode is a **paid-plan-only public preview feature (Starter/Pro/Scale)**, not available free. — [Light Sleep blog](https://www.koyeb.com/blog/avoid-cold-starts-with-scale-to-zero-light-sleep), seen 2026-07-27.
- Community reports note scale-to-zero has caveats with TCP-proxy services on free instances ("services will go to sleep and never wake up") — **flag as a real risk if the MCP transport uses raw TCP proxying rather than standard HTTPS**; standard HTTPS/HTTP2 web services should be fine.
- **Cron/storage:** Not clearly documented as free in the pages fetched this session — **NOT VERIFIED**.
- **Credit card requirement:** **NOT VERIFIED** from a primary source in this session.

---

## Google Cloud Run

- **Always Free allowances (per billing account, per month, resets monthly):** **2,000,000 requests**, **360,000 GiB-seconds** of memory, **180,000 vCPU-seconds** of compute, plus 1 GiB outbound data transfer from North America. — [Google Cloud Free Program docs](https://docs.cloud.google.com/free/docs/free-cloud-features), seen 2026-07-27. This is enormously more than 1-2 req/week needs.
- **Billing account required:** Yes — "a Google Cloud billing account is required to access the Google Cloud Free Tier," and Cloud Run's API itself cannot be enabled without a linked billing account, even if usage stays fully within free limits. This effectively requires adding a payment method / credit card at account setup (a widely known GCP requirement, consistent with the docs' framing, though the specific words "credit card" were not quoted verbatim from the fetched page — **treat the "billing account requires a card" link as standard GCP practice, not a literal quote**). — [Google Cloud Free Program docs](https://docs.cloud.google.com/free/docs/free-cloud-features), seen 2026-07-27.
- **min-instances = 0 is free** when idle (no charge while no instances are running); you pay only for actual request-serving CPU/memory time, which is trivial at 1-2 req/week.
- **Cold start:** Not quantified by a Google-first-party number found in this session (**NOT VERIFIED** — expect low-single-digit seconds for a small container per general Cloud Run cold-start behavior, but no specific documented number was located).
- **Service deletion for inactivity: NOT VERIFIED.** No Google Cloud documentation found in this session stating that idle Cloud Run services are deleted or suspended. Google Cloud Run services are ordinarily durable configuration objects that just scale to zero instances — but this absence-of-deletion-policy claim is an inference, not a quoted first-party guarantee, so it's listed as NOT VERIFIED rather than asserted as fact.
- **`--allow-unauthenticated` + stable `*.run.app` URL:** This is standard, well-documented Cloud Run behavior (deploying with `--allow-unauthenticated` gives a public HTTPS URL on the stable `*.run.app` domain that does not change across revisions of the same service) — high confidence but not re-quoted from a specific fetched primary page in this session.
- **SSE / streaming:** Cloud Run supports long-lived HTTP connections; default request timeout is short but **can be configured up to 3600 seconds (1 hour)** via `--timeout`. Community/technical guidance (not a Google first-party page fetched here) notes some infra layers (Envoy/Istio-based) can impose a ~5-minute stream-idle timeout on quiet SSE streams unless configured — relevant since MCP SSE keep-alives should account for this. — cross-referenced via search, **not from a directly fetched google.com primary source in this session; treat the 3600s timeout figure as commonly documented Cloud Run behavior, not independently re-verified here.**
- **Cron:** Google Cloud Scheduler — **3 free jobs/month per billing account** (account-level, not per-project), $0.10/job/31 days beyond that. — cross-referenced via search of Cloud Scheduler pricing page, **not directly fetched in this session — NOT FULLY VERIFIED, but matches well-known GCP pricing structure**.
- **Storage:** Cloud Run itself is stateless/no persistent disk; would need Cloud Storage (has its own separate free tier, not evaluated here) — **out of scope / NOT VERIFIED in this pass**, but the workload doesn't need persistent storage anyway.

---

## AWS Lambda

- **Always Free tier:** **1,000,000 requests/month** and **400,000 GB-seconds/month**, compute shared across all functions (x86 + Graviton2). AWS Lambda's pricing page frames this as an ongoing, non-time-limited benefit ("does not expire," in contrast to the standard AWS 12-month free tier). — [AWS Lambda Pricing](https://aws.amazon.com/lambda/pricing/), seen 2026-07-27.
- **Important 2025 account-model change:** AWS's current signup flow is the **"Free Plan"** introduced ~July 2025: new accounts get $100+$100 in credits and **the account auto-closes 6 months after opening or when credits run out, whichever comes first**. However, AWS states **Always-Free services (30+ services including Lambda) remain free within their monthly limits on both the Free Plan and (after conversion) the Paid Plan** — i.e., Lambda's perpetual free tier is not itself time-limited, but a brand-new AWS account is **only good for 6 months before requiring conversion to a Paid Plan** (which still doesn't cost anything if usage stays inside Always-Free limits, but does require adding a payment method to keep the account alive past 6 months). — [AWS Free Tier](https://aws.amazon.com/free/), seen 2026-07-27.
- **Credit card:** Widely and consistently required for AWS account signup identity verification regardless of plan (per multiple secondary sources cross-checked); the AWS Free Tier page itself did not, in the fetched excerpt, explicitly restate the card requirement in so many words — **treat as near-certain but not verbatim-quoted from the fetched primary source**.
- **Lambda Function URLs:** Support `AuthType: NONE` for a public, unauthenticated, stable HTTPS URL, configurable via SAM/CloudFormation — [AWS docs on Function URL streaming invocation](https://docs.aws.amazon.com/lambda/latest/dg/config-rs-invoke-furls.html), seen 2026-07-27.
- **Response streaming:** `InvokeMode: RESPONSE_STREAM` on a Function URL enables `InvokeWithResponseStream`, with **max response payload 200MB**; natively supported by Node.js managed runtimes (Python/others need a custom runtime shim). **Function URLs do not support response streaming inside a VPC.** Streamed invocations are billed for the full function duration even if the client disconnects early. — [Response streaming for Lambda functions](https://docs.aws.amazon.com/lambda/latest/dg/configuration-response-streaming.html), [Introducing AWS Lambda response streaming](https://aws.amazon.com/blogs/compute/introducing-aws-lambda-response-streaming/), seen 2026-07-27.
- **Cold start:** Not independently re-quantified with a specific number from a primary AWS page in this session — **NOT VERIFIED** (well-known to be in the hundreds-of-ms range for small Node functions, but no first-party figure was captured here).
- **Cron/scheduling:** **Amazon EventBridge Scheduler** free tier: **14,000,000 free invocations/month** (per account, all regions except GovCloud), unused allowance does not roll over. — cross-referenced via search, **not directly fetched from a first-party page in this session — treat as high-confidence but not independently re-verified with a quote**.
- **Persistent storage:** Not evaluated (Lambda is stateless by design; would need S3/DynamoDB, both with their own separate free tiers — out of scope for this pass).
- **The 6-month account-closure clock is the key risk to flag**: a genuinely "1-2 requests/week forever, zero recurring cost" deployment on Lambda requires either converting to a Paid Plan (still $0 if usage stays under Always-Free limits, but needs a card on file) before the 6-month mark, or accepting the account will auto-close.

---

## Hugging Face Spaces

- **Major finding, contradicts the common assumption that "CPU Basic is free for everyone":** Per Hugging Face's own current docs, **"Static Spaces are free for everyone. Gradio and Docker Spaces run on compute and require a paid plan to create: PRO for personal accounts, Team or Enterprise for organizations. Free personal accounts in good standing can still host up to 2 Gradio Spaces running on ZeroGPU."** — [Spaces Overview](https://huggingface.co/docs/hub/spaces-overview), seen 2026-07-27.
- This means a **custom HTTP/MCP server (which needs a Docker Space, not a static site) is NOT free to create** on a personal HF account as of this date — it requires a **PRO subscription** ($9/month per an aggregator source cross-checked, not independently reconfirmed on the pricing page in this session). The free "CPU Basic" hardware tier still exists and costs $0/hour, but the gate is on the **Space type/SDK** (Docker/Gradio), not the hardware.
- The ZeroGPU free-personal-account exception is scoped to **Gradio Spaces** specifically (2 free), not Docker/custom-server Spaces, and ZeroGPU is GPU-oriented tooling, not a general-purpose always-listening HTTP server model.
- **Sleep behavior (for Spaces that ARE created):** "On free hardware, your Space will 'go to sleep' and stop executing after a period of time if unused." A more specific "48 hours" inactivity figure appears in secondary sources cross-checked but was **not directly re-confirmed with that exact number in the primary docs page fetched this session** — treat 48h as plausible but NOT FULLY VERIFIED against the exact primary wording found (the primary Spaces Overview page fetched only says "after a period of time," without stating a number).
- **Networking:** Standard HTTP/HTTPS on ports 80/443 (and 8080) are explicitly allowed; other ports are blocked — consistent with a generic HTTP server use case, not restricted to Gradio/ML-only traffic. — [Spaces Overview](https://huggingface.co/docs/hub/spaces-overview), seen 2026-07-27.
- **Disk:** default environment is "16GB RAM, 2 CPU cores and 50GB of (not persistent) disk space" — no persistent storage on the free/default hardware tier without extra configuration. — [Spaces Overview](https://huggingface.co/docs/hub/spaces-overview), seen 2026-07-27.
- **ToS on non-ML use:** **NOT VERIFIED** — no explicit first-party statement found restricting Spaces to ML-only workloads (Docker Spaces are general-purpose containers), but since Docker Spaces require PRO anyway, this is largely moot for a zero-cost deployment.
- **Disqualifier: cannot deploy a Docker/custom HTTP MCP server on a free personal account** — this rules out Hugging Face Spaces for this workload under the "zero recurring cost" requirement, unless restructured as a Static Space (which can't run server-side logic/outbound fetches) or accepting a $9/mo PRO cost.

---

## Oracle Cloud Always Free (ARM VM)

- **Still offered as of docs fetched 2026-07-27:** Always Free tier includes an AMD micro shape (`VM.Standard.E2.1.Micro`, up to 2 instances, 1/8 OCPU + 1GB RAM each) and the ARM Ampere shape (`VM.Standard.A1.Flex`, **1,500 OCPU-hours + 9,000 GB-hours/month**, roughly equivalent to 2 OCPUs + 12GB RAM continuously, flexibly split across up to 4 instances). — [Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), seen 2026-07-27.
- **Idle-instance reclamation is real and documented:** Oracle "will deem virtual machine and bare metal compute instances as idle if, during a 7-day period, [95th-percentile] CPU utilization is less than 20%[, network utilization is less than 20%, and (for A1 shapes) memory utilization is less than 20%]," and **"idle Always Free compute instances may be reclaimed by Oracle."** This is a genuine disqualifying risk for a service that receives 1-2 requests/week and is otherwise idle — such a VM would almost certainly fall under the 20% utilization idle threshold and be reclaimed. — [Always Free Resources docs](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) and corroborating [Oracle Cloud Customer Connect thread](https://community.oracle.com/customerconnect/discussion/671904/reclamation-of-idle-compute-instances), seen 2026-07-27.
- **Mitigation exists but conflicts with "zero recurring cost":** converting the account to Pay-As-You-Go (PAYG) stops the idle-reclamation risk while remaining $0-billed as long as usage stays inside Always Free limits — but this still means running the account in a "could be billed" configuration, and Oracle's own community/support guidance suggests the practical workaround is to keep the instance artificially busy (e.g., a dummy cron load) rather than relying on Oracle not reclaiming it.
- **Credit card requirement:** **NOT VERIFIED** in this session — the primary docs page fetched did not address signup/payment-method requirements (Oracle Cloud has historically required a card for identity verification even for Always Free-only usage, per general knowledge, but this was not confirmed against a first-party page here).
- **Cron:** trivial — this is a full VM, so any standard OS-level `cron` works for free; no platform-specific cron product needed.
- **Persistent storage:** Always Free includes block storage as part of the Always Free resource list (not itemized in the fetched excerpt in this session — **NOT VERIFIED with an exact GB figure here**), but as a VM this is a non-issue architecturally.
- **Disqualifier: idle-usage reclamation risk is a first-party-documented, near-certain outcome for a 1-2 req/week workload**, unless the user runs an artificial keep-warm load (which itself undermines the "genuinely idle, near-zero-cost" premise) or converts to PAYG and accepts non-zero risk of eventual billing.

---

## Summary comparison table

| Platform | Free indefinitely? | Card required? | Sleeps/scales to 0? | Cold start (as documented) | Stable URL? | SSE/streaming? | Free cron? | Free persistent storage? |
|---|---|---|---|---|---|---|---|---|
| **Fly.io** | **No** — pay-as-you-go for new orgs, card required | Yes (all non-legacy orgs) | Yes, machines auto-stop/suspend | Suspend: ~few hundred ms; Stop: ~2+s | Yes, stable `*.fly.dev` | Yes (WebSocket/SSE via Fly Proxy) | Yes, but runs billed machines | Legacy-only 3GB free; otherwise paid |
| **Render** | Yes (free web service tier exists) | NOT VERIFIED | Yes, after 15 min idle | ~30–60s documented | Yes, stable `*.onrender.com` | Generally supported (standard HTTP) | **No** — cron starts at $1/mo | **No** — free tier can't attach disks |
| **Railway** | **No** — only a one-time $5 trial / 30-day window | Conflicting reports; trial marketed as no-card | N/A (trial-bound) | N/A | Trial-only | N/A | N/A | N/A |
| **Koyeb** | Free Instance exists (moderately verified) | NOT VERIFIED | Yes, "Deep Sleep" after 1 hour, cannot disable on free | 1–5s documented (Deep Sleep); 200ms Light Sleep is paid-only | Likely yes, `*.koyeb.app` (not independently re-verified this session) | TCP-proxy caveat: free-instance TCP services risk never waking | NOT VERIFIED as free | NOT VERIFIED as free |
| **Google Cloud Run** | Yes — generous perpetual Always Free quotas | Yes, billing account (with payment method) required to even enable the API | Yes, min-instances=0 is free when idle | NOT VERIFIED (no specific Google figure found) | Yes, stable `*.run.app` with `--allow-unauthenticated` | Yes, timeout configurable up to 3600s; some infra layers may idle-timeout quiet SSE streams (~5 min) unless tuned | Cloud Scheduler: 3 free jobs/mo per billing account (not independently re-verified this session) | Not applicable (stateless); would need separate GCS free tier (out of scope) |
| **AWS Lambda** | Always-Free tier itself is perpetual, BUT new accounts auto-close after 6 months / credit exhaustion unless converted | Yes, card required at signup (per general AWS practice; not verbatim from fetched page) | N/A (serverless, inherently scale-to-zero) | NOT VERIFIED (no primary figure found) | Yes, Function URL with `AuthType: NONE` gives stable URL | Yes — `RESPONSE_STREAM` invoke mode, but VPC-incompatible, Node-native (other langs need shim), billed for full duration | EventBridge Scheduler: 14M free invocations/mo (not independently re-verified this session) | Not applicable (stateless) |
| **Hugging Face Spaces** | **No for Docker/custom-server Spaces** — requires PRO plan to create | N/A (blocked before payment question even arises) | Yes, sleeps "after a period of time" on free hardware (48h figure NOT fully verified) | NOT VERIFIED (no number found) | Yes, `*.hf.space` | Standard HTTP/HTTPS ports allowed; SSE not specifically tested/verified | NOT VERIFIED | No — disk explicitly "not persistent" |
| **Oracle Cloud Always Free VM** | Nominally yes, but **idle-reclamation policy is documented and would very likely trigger** at 1-2 req/week | NOT VERIFIED | N/A (it's a VM, not serverless) — but Oracle can reclaim/stop it for being idle | N/A (always-on VM if not reclaimed) | Yes (you configure your own domain/IP; no platform subdomain by default — **may not satisfy "platform-provided subdomain" requirement at all**) | Whatever you build (full VM) | Yes — OS-level cron, free | Yes — VM + block storage, free within Always Free limits |

---

## Unknowns / NOT VERIFIED list (explicit)

1. Render: credit card requirement at signup — not confirmed from a primary source.
2. Render: whether long-idle (months, zero traffic) free services are ever deleted outright vs. merely suspended/spun-down — no first-party statement found.
3. Railway: whether the $5 trial genuinely requires no credit card — conflicting claims seen even within secondary sources; not resolved by a primary page in this session.
4. Koyeb: exact free-instance specs, credit card requirement, and free cron/storage — primary pricing page fetch was inconclusive/truncated in this session.
5. Google Cloud Run: exact documented cold-start latency figure from a first-party Google page — not found.
6. Google Cloud Run: explicit first-party statement (quoted) that idle Cloud Run services are never deleted — inferred, not quoted.
7. Google Cloud Scheduler exact free-job count (3/month) and AWS EventBridge Scheduler free invocation count (14M/month) — both cross-referenced via search snippets only, not independently re-fetched/quoted from the primary pricing pages in this session.
8. AWS: verbatim confirmation from aws.amazon.com/free/ that a credit/debit card is mandatory at signup — treated as near-certain from broad knowledge/secondary sources, not quoted from the primary page fetched.
9. AWS Lambda: documented cold-start latency figure from a first-party AWS page — not found in this session.
10. Hugging Face: exact sleep-timeout duration ("48 hours" is a commonly cited but not primary-source-confirmed-in-this-session figure); exact PRO plan price; explicit ToS wording on non-ML use of Docker Spaces.
11. Oracle Cloud: credit card requirement at signup, and exact free block-storage GB figure — not confirmed from the fetched page.
12. Oracle Cloud: whether Oracle provides any platform-subdomain/stable-hostname mechanism at all for Always Free VMs (this may functionally disqualify Oracle regardless of the idle-reclamation issue, since the hard requirement calls for a **platform-provided** free subdomain, not a VM you must front yourself with your own DNS/TLS).
