# EDMO 360 Campaign Planner

Connected University has $4,000 to promote an Online MBA webinar. Can the marketing team get 120 registrations without going over budget?

The planner compares five paid channels, drafts the ads, landing page and registration form, and records who approved each asset. Connected University and the costs are fictional. Launch is a simulation. It spends no money and sends no messages.

## Run locally

Start MongoDB on port 27017. With Node.js 24 and npm installed, run these commands from the project root.

```sh
npm ci
npm run dev
```

Open [the planner](http://127.0.0.1:5186). Vite forwards `/api` to Express on port 5000. The API uses `edmo_planner` locally. Set `MONGODB_URI` in `Backend/.env` to change databases.

## Try the example

1. As Maya Chen in Marketing, click **Generate channel plan**. The four selected channels forecast 126 registrations against a goal of 120.
2. Set Google Search to $1,900. That takes the plan over budget and blocks approval. Set it to $1,400, try the suggested adjustment and approve the plan.
3. Change the Google headline to “Guaranteed admission”. Save the edit and reload. The draft is still there and approval is blocked. Regenerate it and approve the new copy. On the registration form, try removing the email checkbox.
4. Approve every asset and confirm the simulated launch. Expand a channel under **What went live** to see its audience, estimate, final copy and reviewer. **Activity log** shows who changed what and when.
5. Switch to Alex Reed, the Admissions advisor. The planner disappears and `GET /api/campaigns` returns HTTP 403. Switch back to resume the same workspace.

For chat, start a new campaign, open **Ask planner** and enter “Plan a webinar for the Online MBA on Jan 14 with $4,000”. Review the suggested fields, then try “Generate channel plan”, “Set LinkedIn to $800” and “Approve plan”. During review, try “Set description to Meet the MBA team on Jan 14.” These commands work offline. Each approval and launch needs a separate confirmation.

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

| Where to look | What happens |
| --- | --- |
| [CampaignPlanner.jsx](frontend/src/components/CampaignPlanner.jsx) | The form and [chat](frontend/src/components/Assistant.jsx) share the same actions for saving, approving and launching. |
| [Backend/index.js](Backend/index.js) and [Middleware](Backend/Middleware/requireMarketing.js) | Express checks the session, looks up the account and lets only Marketing reach the campaign routes. |
| [recommendations.js](Backend/services/recommendations.js) | The event, audience and program determine the channel order, targeting and starting budgets. |
| [shared/](shared/) | React previews estimates and copy errors. Express runs the same checks again on the saved data. |
| [campaignRoutes.js](Backend/Routes/campaignRoutes.js) | Checks ownership and revision before an update. Saves the change and log entry together. |
| [generator.js](Backend/services/generator.js) | Drafts the approved channels, page and form. Regeneration requests just the selected asset. |

### What gets saved

A [session](Backend/Model/Session.js) stores the demo email, browser key, token and expiry. Switching roles rotates the token and keeps the same workspace. A [campaign](Backend/Model/Campaign.js) stores the brief, channels, budgets, costs, drafts, approvals, revision, activity log and launch receipt. A stale edit gets HTTP 409.

Changing the brief or channel plan clears the drafts. Editing or regenerating one asset clears only its approval. You can save unfinished copy. Before launch, the server checks the event time, budget, selection, copy, consent and every approval again. A confirmed launch locks the campaign.

### Try OpenRouter

The template generator works offline. To use [OpenRouter](https://openrouter.ai/docs/guides/routing/routers/free-router), set `OPENROUTER_API_KEY` in `Backend/.env` or the backend host’s environment. The default model is `openrouter/free`. To choose another model, set `OPENROUTER_MODEL`. Restart the API and approve a new plan or regenerate an asset.

One request covers all selected assets. Each accepted draft shows the model name. Missing or invalid drafts fall back to templates individually. A timeout uses templates for the whole request. The model cannot change budgets, approve copy or launch.

## Why the forecast changes

Lowering Google Search to $1,400 drops the total to 119. At $32 per registration, $1,400 covers 43 registrations with $24 left over. Adding just $8 pays for the 44th and brings the plan back to 120 for $3,808.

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

- `npm test` checks access, budgets, copy, consent, concurrent edits, persistence and launch. It uses a temporary local MongoDB database and simulated OpenRouter responses.
- Run `npx playwright install chromium` once, then `npm run test:browser` for the desktop and phone flows. The tests run the frontend and API on separate origins.

### Hosting the app

Use the repository root for the frontend. On Render, set the Node service root to `Backend/` and include `shared/**` in the build filter along with `Backend/**` and the root package files. Use HTTPS origins without trailing slashes. Leave both URL variables unset locally.

| Service | Commands | Environment |
| --- | --- | --- |
| Express on [Render](https://render.com/docs/web-services#port-binding) | Build with `npm install && npm run build` and start with `npm run start` | Set `HOST=0.0.0.0`, `MONGODB_URI` and `FRONTEND_URL` for the website. Render supplies `PORT`. |
| React on Netlify or Vercel | Build with `npm run build` and publish `frontend/dist` | Set `VITE_BASE_URL` to the API origin without `/api` before building. |

Keep credentials on the backend. [Vite](https://vite.dev/guide/env-and-mode) includes client environment variables in the build.

## What I would build next

I’d compare registrations and attendance by channel after each event. That would let the team update the cost estimates and see which channels bring students to the event.

## How I used AI

I used AI to understand the admissions workflow, break down the approval rules and learn how the React screens, API and database fit together. It helped me write repetitive form and route code, implement parts of the planner, test edge cases like two tabs editing the same campaign and edit this README.
