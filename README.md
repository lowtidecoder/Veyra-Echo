<div align="center">

<img src="docs/veyra-echo.png" alt="Veyra Echo logo" width="104">

# Veyra Echo

**A Discord assistant for one server, with replies only the requester can see.**

[Website](https://veyra-ai-studio.github.io/Veyra-Echo/) · [Join Echo Discord](https://discord.gg/bttVsumf8E) · [Deploy to Render](https://render.com/deploy?repo=https://github.com/Veyra-AI-Studio/Veyra-Echo) · [License](LICENSE)

</div>

## Try Echo

| In Discord | What happens |
| --- | --- |
| `/echo prompt:Explain recursion code:True` | Get a coding-focused explanation. Prompts can be up to 1,500 characters. |
| `/summarize text:Meeting notes…` | Extract up to five key points. |
| `/rewrite text:Please review this draft` | Improve clarity while keeping the original meaning. |
| `/translate text:See you tomorrow language:Spanish` | Translate your text into the language you specify. |
| `/help` | See the command list without an AI request. |
| `/privacy` | Read the operator’s policy links without making an AI request. |

> **Who sees your prompt?** Echo sends your prompt to Groq and reads no channel history. Keep sensitive information out of prompts. Anyone with command access can use your quota, so restrict access in Discord’s server integration settings and monitor usage.

## Setup

1. Create a dedicated application in the [Discord Developer Portal](https://discord.com/developers/applications). Name it Veyra Echo. Upload the [avatar](docs/veyra-echo.png) or the PNG from the static website ZIP. Under Bot, generate a token and keep it private.
2. Install the application to your server using Guild Install with bot and applications.commands scopes. Grant View Channels and Send Messages where needed. Leave the Interactions Endpoint URL empty for gateway delivery. Enable Developer Mode in Discord Advanced settings and right-click your server to copy the server ID.
3. Create a [Groq key](https://console.groq.com/keys). [Deploy to Render](https://render.com/deploy?repo=https://github.com/Veyra-AI-Studio/Veyra-Echo) and enter DISCORD_TOKEN, DISCORD_GUILD_ID (server ID) and GROQ_API_KEY in the private environment fields. Review the worker price and Groq usage costs before confirming. Never commit credentials or put them in the static site.
4. Wait for “Veyra Echo ready” in worker logs, then try /echo. Updates require a manual redeploy. Optional GROQ_MODEL overrides the default llama-3.3-70b-versatile.

## Run locally

Install **Node.js 24** and set `DISCORD_TOKEN`, `DISCORD_GUILD_ID` and `GROQ_API_KEY` in your private environment. Run one worker per token. Stop any hosted worker before starting the same bot locally.

```bash
git clone https://github.com/Veyra-AI-Studio/Veyra-Echo.git
cd Veyra-Echo
npm ci
npm test
npm start
```

## Website and policies

[Echo website](https://veyra-ai-studio.github.io/Veyra-Echo/) · [Terms](https://veyra-ai-studio.github.io/Veyra-Echo/echo-terms.html) · [Privacy](https://veyra-ai-studio.github.io/Veyra-Echo/echo-privacy.html)

Use /privacy for private links without an AI request. Before a public launch set your own operator-specific PRIVACY_URL and TERMS_URL environment variables and enter the same URLs in the Discord Developer Portal. Update the linked policies when you change providers, logging or retention. Veyra’s defaults describe the original installation.

To publish the static site from this repository use GitHub Settings → Pages → Deploy from a branch → main → /docs. Its canonical URLs point to the Veyra domain. Independent operators should replace these URLs, branding and contact information with their own.

Maintained by LowTideCoder · New York, USA · lowtidecoder@proton.me

## Updates

Set `UPDATE_OWNER_ID` to your Discord user ID on the worker. Allow direct messages from the bot. Echo checks for stable GitHub releases at startup and hourly, then sends the owner one notification per new commit per worker session. Run `/update` in the configured server to review the release, then choose **Deploy** or **Later**. The owner check applies to the command and the buttons. Release checks are cached for ten minutes.

For one-click deployment, link this repository to its own Render service and set **Auto-Deploy** to **Off**. Copy that service's [deploy hook](https://render.com/docs/deploy-hooks) into its private environment as `RENDER_DEPLOY_HOOK_URL`. Keep the URL secret and use a different hook for each service. Deploy this version manually once.

Without the hook, updates are advisory. Approval rechecks the latest stable tag and commit before asking Render to deploy that exact SHA. Check Render logs for completion. Back up persistent data before upgrading. Release checks send version lookup requests to GitHub without chat content.

## Website-only hosting

Run `node web.mjs` to serve the interactive examples and deployment guide without Discord credentials. This process never starts a Discord client.

To run your own bot, follow [Setup](#setup) and use `npm start` on Node.js 24 or deploy the separate Render worker. Render workers require billing information. Review hosting and Groq costs before confirming.

## Optional public FAQ lookup

Set `VEYRA_SUPPORT_ORIGIN` to the verified HTTPS origin of a deployed Veyra Public Support API (the origin only, with no path). Restart Echo after setting it. Do not set an origin that isn't deployed. No additional token is needed. The `/support topic:` command offers fixed public topics. It sends only the selected preset topic through `@lowtidecoder/veyra-support` to look up a published answer, and replies privately in Discord. Existing Groq commands are unchanged. Echo does not send member or server IDs, private messages, transcripts, or free-text questions to the support API. If the API is not configured, cannot answer, or fails, the command links to the public docs instead. Echo maps the two legacy Cerberus Tickets FAQ URLs to their exact GitHub documentation links and also accepts those canonical URLs. For the API's updated knowledge to supply canonical URLs directly, release and pin an updated Support SDK that recognizes them before rolling out the updated API knowledge; the existing SDK recognizes the legacy URLs only.

## Optional private README checks

Set `VEYRA_AI_ORIGIN` to the verified HTTPS origin of the Veyra API, `VEYRA_ECHO_SECRET` to its bearer secret, and `VEYRA_ECHO_SENDERS` to a comma-separated allowlist of Discord user IDs. Restart Echo after changing these values. `/checks` is available only to the configured guild and allowlisted users, replies ephemerally, and sends no Discord prompt or message content.

The checks branch CI runs tests only. A previously published beta tag is never changed or recreated by branch validation; a new release requires an explicit, separately reviewed release operation.
