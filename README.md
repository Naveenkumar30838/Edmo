# EDMO 360 Campaign Planner

A MERN app for the marketing team at **Connected University**, a fictional US university. Enter an event, compare channel budgets, review the copy and confirm a simulated launch. The app never buys ads, sends emails or collects student information.

![Online MBA webinar brief](docs/event-brief.png)

## Run locally

Use Node.js 24, npm and a running MongoDB server. From the folder containing this README, run these two commands.

```sh
npm ci
npm run dev
```

Open [the React app](http://127.0.0.1:5186). Vite forwards `/api` requests to Express on port 5000. MongoDB uses `mongodb://127.0.0.1:27017/edmo_planner` by default. No model key is needed.

For a different database, copy `Backend/.env.example` to `Backend/.env` and set `MONGODB_URI`. Use fictional data only. If you change the API port, change the proxy target in `frontend/vite.config.js` too.

## Try it in three minutes

1. Start as **Maya Chen** in Marketing. Generate a plan from the Online MBA example. The forecast is 126 registrations against a goal of 120 on $4,000.
2. Change Google Search to $1,900. Approval is blocked because the plan exceeds its cap. Set it to $1,400 instead. With 119 estimated registrations, adding $8 to Search reaches the goal. Click the suggestion, then approve the plan.
3. Try a 31-character Google headline or “Guaranteed admission”. Save the edit and reload. The draft survives, but approval stays blocked. Regenerate it, review the preview and approve. On the form, try removing the email consent checkbox.
4. After the last approval, open the launch dialog. Cancel once, then confirm. Expand any item in **What went live** to inspect its final copy. Open **Activity log** for the actor, action and timestamp.
5. Open the profile menu and switch to **Alex Reed**, the Admissions advisor. The planner disappears. Opening `/api/campaigns` in the same browser returns HTTP 403. Switch back to resume the original workspace.

**Try chat.** Click **Ask planner** on a new campaign and enter “Plan a webinar for the Online MBA on Jan 14 with $4,000”. Check the proposed fields, then try “Generate channel plan”, “Set LinkedIn to $800”, “Approve plan”, “Set headline to Meet the MBA team” and “Approve this asset”. Each approval and launch requires its own confirmation. The assistant understands a limited set of English commands offline. Unrecognized requests leave the plan unchanged.

## How it works

```text
React screens and chat
        │ Axios requests to /api
        ▼
Express  →  session lookup  →  Marketing access check
        │
        ├─ brief and plan   →  channel recommendations and budget checks
        ├─ asset review     →  copy generator and validation
        └─ launch           →  final approval checks and receipt
        │
        ▼
Mongoose  →  MongoDB (sessions and campaigns)
```

### Where to look

| File | Job |
| --- | --- |
| [frontend/src/App.jsx](frontend/src/App.jsx) | Open the demo account and keep the planner out of the advisor view. |
| [CampaignPlanner.jsx](frontend/src/components/CampaignPlanner.jsx) | Keep the active campaign, move between steps and send changes to Express. |
| [Backend/index.js](Backend/index.js) and [app.js](Backend/app.js) | Connect to MongoDB, start Express and mount routes. |
| [sessionRoutes.js](Backend/Routes/sessionRoutes.js) and [requireMarketing.js](Backend/Middleware/requireMarketing.js) | Look up the account from a server-issued cookie, rotate the session on account changes and enforce roles. |
| [campaignRoutes.js](Backend/Routes/campaignRoutes.js) | Check ownership, edit the plan, approve assets and launch. |
| [shared/plan.js](shared/plan.js) and [shared/checks.js](shared/checks.js) | Calculate estimates and run the same checks on both sides. |
| [generator.js](Backend/services/generator.js) | Generate offline drafts or ask the optional model for structured text. |

### Data model

- A [Session](Backend/Model/Session.js) represents a demo workspace. It holds the current fictional email, a random session token, a browser key and a seven-day expiry. Switching users rotates the token while keeping the workspace ID.
- A [Campaign](Backend/Model/Campaign.js) belongs to one workspace. It contains the brief, selected and unselected channels, assets, activity history, stage, revision and launch receipt. A channel stores its own cost per registration and budget. An asset stores copy, source, generation number and approval state.
- Each activity records the signed-in email, time, action and detail. The change and the log entry are saved in one MongoDB document. A stale revision returns HTTP 409. Mongoose also checks the revision during the write if two requests arrive together.

### What the server checks

1. The account picker offers two demo identities. Only Marketing can read or write campaigns. Express checks the session and workspace before loading a campaign. Changing the role in a request has no effect.
2. A valid plan needs a future event, at least one selected channel, positive whole-dollar allocations for selected channels and a total within the cap. The API keeps its own channel costs and calculates totals from the saved plan.
3. Plan approval creates one ad per selected channel, one shared landing page and one registration form. You can save copy that needs work. Approval requires valid lengths, no detected promises of admission or outcomes, and an explicit email opt-in on the form.
4. A changed brief or plan clears downstream approvals. Editing or regenerating one asset reopens just that asset. A launch must include `confirm: true`. The API rechecks each required asset and locks the campaign after launch.

### Product decisions and research

- [EDMO’s admissions workflow](https://goedmo.com/admissions-agent-workflow-automation/) connects paid acquisition with landing pages and forms. The planner generates one shared destination and registration form so every channel points to the same event and consent wording.
- The five options all use paid budgets so an estimate has the same meaning across channels. Campus events prioritize local Meta reach. Professional programs favor Search and LinkedIn. [LinkedIn’s targeting guide](https://business.linkedin.com/content/dam/lem/business/en/advertise/resources/strategy-guides/linkedin-marketing-solutions-updated-targeting-playbook-2020.pdf#page=5) informed the professional audience rationale. Retargeting excludes completed registrations in its proposed audience.
- [Google’s Search specifications](https://support.google.com/google-ads/answer/17092074) set 30 characters for a headline and 90 for a description. The other limits below are conservative demo choices. The prototype reviews a single headline and description per paid channel.
- Budgets are hard caps. A missed goal is visible and may be accepted because the forecast is uncertain. An affordable suggestion accounts for fractional progress toward the next registration before adding spend.

| Channel | Assumed cost per registration | Headline / description | Example spend | Estimate |
| --- | ---: | ---: | ---: | ---: |
| Google Search | $32 | 30 / 90 | $1,600 | 50 |
| LinkedIn | $50 | 70 / 150 | $1,200 | 24 |
| Meta Ads | $25 | 40 / 125 | $800 | 32 |
| Retargeting | $20 | 30 / 90 | $400 | 20 |
| YouTube | $40 | 40 / 90 | Unselected | — |
| **Selected total** | | | **$4,000** | **126** |

These costs are fictional assumptions. Each channel contributes `floor(budget / cost per registration)`. Summing selected channels ignores overlap and saturation, so this is a planning estimate.

## Text generation

`generateCopy` uses local templates by default. Regenerating alternates between two versions. The optional model implementation accepts an HTTPS chat-completions endpoint. Set `LLM_ENDPOINT`, `LLM_MODEL` and `LLM_API_KEY` in the backend environment to enable it. Only the server reads the key. A timeout, malformed response or invalid copy falls back to templates. The provider has no access to approval or launch actions.

## Tests

Run `npm test` with MongoDB running for 25 API and logic tests. The tests use a new database for each run and remove that test database afterward. They check both happy paths and failures, including role denial, mismatched ownership, simultaneous approvals, invalid copy, missing consent and a server restart.

Run the two Playwright tests with the following commands.

```sh
npm run build
npx playwright install chromium
npm run test:browser
```

The desktop test completes a campaign and verifies the advisor’s HTTP 403 response. The phone test checks the assistant’s confirmations. Playwright uses a separate `edmo_browser_test` database. The [CI workflow](.github/workflows/check.yml) starts MongoDB and runs both suites.

## Production build

Run `npm run build` followed by `npm start`. Express serves the built React client and the API at [127.0.0.1:5000](http://127.0.0.1:5000). For a Node host, set `HOST=0.0.0.0`, provide a hosted `MONGODB_URI` through the host’s environment settings and use its assigned `PORT`. The build command is `npm ci && npm run build`.

## Limitations and next steps

- The public account picker is for trying fictional roles. A university deployment would use staff sign-in, institution membership and separate reviewer permissions.
- Copy checks use English phrases. A reviewer still needs to check context and claims. Add more examples and compare revisions before reapproval.
- Session access expires in seven days. Plan a retention policy for old campaign records and move growing audit histories to a dedicated collection.
- Compare estimates with actual attendance before changing channel costs. The simulated receipt has no connection to real ad accounts.

## AI assistance

I used OpenAI Codex to help turn the assignment into tests, implement the React screens and Express routes, move persistence into MongoDB, check the desktop and phone flows and prepare this README. The optional model provider is independent of that development work.
