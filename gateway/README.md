# Life OS private Groq gateway (optional, one time)

The direct API connection in Life OS 15.1 uses a browser-bound fetch. If a browser or Groq blocks cross-origin access, a personal Cloudflare Worker provides a separate, authenticated connection. The Worker is not deployed automatically by GitHub Pages. Do not use public CORS proxies.

## Set up
1. Revoke any Groq key that was shared. Visit [Groq API keys](https://console.groq.com/keys), create a new dedicated key, and keep the Groq account on its Free plan. Do not add billing.
2. Sign in at [Cloudflare dashboard](https://dash.cloudflare.com/). Use Workers & Pages, Create application, Create Worker (Hello World) and deploy a Worker named `life-os` on the Workers Free plan.
3. Open the Worker's Edit code screen. Replace all starter code with the contents of [worker.js](https://github.com/Samarth045/life-os/blob/main/gateway/worker.js) (use Raw or Copy raw file). Save and deploy. The worker denies all authenticated requests until both secrets are set.
4. In the Worker's Settings → Variables and Secrets, add two **Secret** entries: `GROQ_API_KEY` (the fresh Groq key) and `LIFE_OS_TOKEN` (a separate random access token of at least 32 URL-safe characters). Save/deploy. Generate a token locally in Windows PowerShell with:
   ```powershell
   $bytes = New-Object byte[] 32
   $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
   $rng.GetBytes($bytes)
   $rng.Dispose()
   [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
   ```
   Keep both secrets private. Never commit them, paste them in chat, or use your Groq key as the access token.
5. Copy the Worker's HTTPS `workers.dev` address (without a path), e.g. https://life-os.example.workers.dev. In [Life OS](https://samarth045.github.io/life-os/), open Assistant → Set up free AI → Private gateway. Enter your own Worker URL and **LIFE_OS_TOKEN**, then Connect & check models. A successful check lists available reasoning, transcription and speech models; send a short nonpersonal question to test actual inference.
6. If needed, open the new app twice or refresh it while online. Do not clear website data; this can erase local records. Independently back up your workspace.

## Security and costs
- The Worker is intended for one person. It enforces the published Life OS origin, exact methods and routes, a high-entropy secret bearer token, approved model IDs and bounded payloads. Only the gateway sends the Groq provider key upstream. CORS alone is not authentication.
- Token rotation: change the Worker secret and reconnect in Life OS. Disable the Worker or revoke the dedicated Groq key if either is exposed.
- This source contains no credentials. Do not enable request-body logging, or log access tokens or personal text. Approved prompts/audio pass through Cloudflare and Groq; offline tracking remains local. Both providers have their own policies.
- Cloudflare and Groq Free plans have limits that may change. No automatic paid upgrades or retries. Model list access does not guarantee inference access. Test voice and chat separately. Cloudflare's free CPU limits may restrict large audio requests; the local voice path remains available.
- The browser session token is not saved to database, backup, browser storage or a URL. Re-enter it after a fresh page session. Browser extensions and same-origin code can inspect a live session, so never share the token.
- Current software is tested with simulated provider responses; a live Worker deployment and Groq credentials are necessary for real end-to-end inference.

Official documentation: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Groq security onboarding](https://console.groq.com/docs/production-readiness/security-onboarding).
