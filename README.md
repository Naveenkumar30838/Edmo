# EDMO 360 Campaign Planner

Connected University’s marketing team can turn an event brief into a paid campaign, review the ads and approve a simulated launch. The university and costs are fictional. No money changes hands and no messages go out.

## Run locally

Start MongoDB on its default port. With Node.js 24 and npm installed, run these two commands from the project root.

```sh
npm ci
npm run dev
```

Open [the planner](http://127.0.0.1:5186). Vite forwards `/api` to Express on port 5000. The default database is `mongodb://127.0.0.1:27017/edmo_planner`. To change it, set `MONGODB_URI` in `Backend/.env` and restart the server. No model key is required.

## Try the example

1. As Maya Chen in Marketing, click **Generate channel plan**. The four selected channels forecast 126 registrations against a goal of 120.
2. Set Google Search to $1,900. That takes the plan over budget and blocks approval. Set it to $1,400, try the suggested adjustment and approve the plan.
3. Change the Google headline to “Guaranteed admission”. Save the edit and reload. The draft is still there and approval is blocked. Regenerate it and approve the new copy. On the registration form, try removing the email checkbox.
4. Approve every asset and confirm the simulated launch. Expand a channel under **What went live** to see its audience, estimate, final copy and reviewer. **Activity log** shows who changed what and when.
5. Switch to Alex Reed, the Admissions advisor. The planner disappears and `GET /api/campaigns` returns HTTP 403. Switch back to resume the same workspace.

For chat, start a new campaign and open **Ask planner**. Try “Plan a webinar for the Online MBA on Jan 14 with $4,000”. Check the suggested fields, then use the quick commands. Chat understands a small set of English commands offline. Each approval and launch needs a separate confirmation.

## How it works

```text
React + Vite (planner and chat)
  | Axios requests to /api
  v
Node.js + Express
  | Session, Marketing role and workspace checks
  | Recommendations, draft generation and approval checks
  v
Mongoose -> MongoDB
```

A [session](Backend/Model/Session.js) holds a demo email, browser key, token and seven-day expiry. Switching accounts rotates the token. A [campaign](Backend/Model/Campaign.js) belongs to that workspace and stores the brief, channels, drafts, approvals, revision, activity log and launch receipt.

[Express](Backend/Routes/campaignRoutes.js) saves each change and its log entry together. A stale edit returns HTTP 409. Changing the plan clears the drafts. Editing a single asset only resets its approval. Launch rechecks every required asset and locks the campaign.

[generateCopy](Backend/services/generator.js) uses local templates. Setting `LLM_ENDPOINT`, `LLM_MODEL` and `LLM_API_KEY` on the server enables an optional chat completions provider. If it times out or returns invalid copy, the app falls back to templates.

## Why the forecast changes

The example starts with $4,000 for an Online MBA webinar, but lowering Google Search to $1,400 drops the estimate to 119 registrations, one short of the goal. Just $8 more closes the gap. Search costs $32 per registration, and that first $1,400 covers 43 registrations with $24 left over.

| Channel | Assumed cost per registration | Starting budget | Estimate |
| --- | ---: | ---: | ---: |
| Google Search | $32 | $1,600 | 50 |
| LinkedIn | $50 | $1,200 | 24 |
| Meta Ads | $25 | $800 | 32 |
| Retargeting | $20 | $400 | 20 |
| YouTube | $40 | Unselected | 0 |

I round down each channel’s estimate before adding them up. Audiences can overlap, so the forecast can be wrong. The budget is a hard limit. Marketing can approve a shortfall.

## Product decisions

- [EDMO’s admissions workflow](https://goedmo.com/admissions-agent-workflow-automation/) connects ads to landing pages and forms. I used one shared page and form so everyone sees the same event details and consent wording.
- For a campus visit, I put local reach first. For an MBA, [LinkedIn’s education and job filters](https://business.linkedin.com/content/dam/lem/business/en/advertise/resources/strategy-guides/linkedin-marketing-solutions-updated-targeting-playbook-2020.pdf#page=5) help reach working professionals.
- [Google Search](https://support.google.com/google-ads/answer/17092074) allows 30 characters per headline and 90 per description. I chose the other [limits](shared/checks.js) for this demo. English phrase checks can miss context, so a person still reviews every asset.

## Tests and deployment

Run `npm test` with MongoDB running locally. The API tests create a temporary database and remove it after the run. For the desktop and phone flows, run `npx playwright install chromium` once, then `npm run test:browser`. Playwright builds the frontend and starts it on a separate origin from Express.

### Hosting the app

Use the repository root for both services. Each uses code from `shared/`. Leave `FRONTEND_URL` and `VITE_BASE_URL` unset for local development.

- **Backend**. Run `npm ci` to install and `npm start` to serve the API. Set `MONGODB_URI` and `FRONTEND_URL` to your hosted database URI and the exact HTTPS address of your frontend. On [Render](https://render.com/docs/web-services#port-binding), set `HOST=0.0.0.0` and use the port the service supplies.
- **Frontend**. Set `VITE_BASE_URL` to the HTTPS address of the API, without `/api`. Run `npm run build` and publish `frontend/dist` on Netlify or Vercel. [Vite](https://vite.dev/guide/env-and-mode) includes this value in the build, so keep database credentials and model keys on the backend.

Use both addresses without a trailing slash. If you change hosts, update the URLs, restart the API and rebuild the frontend.

## What I would build next

I’d replace the demo account picker with staff sign-in, show the changes between draft versions and compare forecasts with actual registrations before adjusting channel costs.

## AI assistance

I used OpenAI Codex to help write the React screens, Express routes, MongoDB models, tests and README, and to check both browser flows. HumanTone helped edit the forecast example. I used Humanize AI Text: Unicode to check this README for invisible characters.
