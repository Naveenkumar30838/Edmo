# EDMO 360 Campaign Planner

[Open the live planner](https://edmo-nine.vercel.app/) · [Run locally](#run-locally) · [Tech stack](#tech-stack) · [How it works](#how-it-works) · [Tests](#tests) · [Deployment](#deployment)

[EDMO](https://goedmo.com/admissions-agent-workflow-automation/) helps universities use AI to follow up with prospective students and guide them through admissions. We built this planner to help a university marketing team promote an event within a fixed budget.

The demo follows the marketing team at **Connected University**, a fictional institution. The team enters an event brief, compares advertising channels and reviews the ads, landing page and registration form before launch.

**Launches are simulated.** The planner records the approved campaign without publishing ads, sending emails or spending money.

## Online MBA walkthrough

Maya Chen is planning **Inside the Online MBA**, a webinar for working professionals. Her team has a $4,000 budget and a goal of 120 registrations. In this example, we adjust the channel budgets to meet that goal while keeping $192 in reserve.

### 1. Event brief

The [demo](https://edmo-nine.vercel.app/) opens as Maya from Marketing with the webinar details already filled in. To reopen the example, select **New campaign**, then **Load example** and **Inside the Online MBA**. All event times use US Eastern time.

![Online MBA event brief with a goal of 120 registrations and a $4,000 budget](docs/screenshots/event-brief.png)

### 2. Channel plan and registration forecast

Select **Generate channel plan** to compare five channels. Each recommendation includes the intended audience, the reason for choosing the channel and an editable budget. The four selected channels initially forecast **126 registrations for $4,000**.

![Four selected channels forecast 126 registrations for $4,000](docs/screenshots/channel-plan.png)

Changing Google Search from $1,600 to $1,900 puts the plan $300 over budget and disables approval. Lowering it to **$1,400** brings the total down to $3,800 and the forecast to 119 registrations.

The planner divides each selected channel's budget by its assumed cost per registration, rounds down and adds the results. YouTube stays out of the total because it's unselected.

| Selected channel | Budget | Assumed cost per registration | Estimated registrations |
| --- | ---: | ---: | ---: |
| Google Search | $1,400 | $32 | 43 |
| LinkedIn | $1,200 | $50 | 24 |
| Meta Ads | $800 | $25 | 32 |
| Retargeting | $400 | $20 | 20 |
| **Total** | **$3,800** | | **119** |

Google Search accounts for 43 registrations at $32 each, or $1,376. That leaves $24 of its $1,400 budget toward the next registration. Adding $8 brings the allocation to $1,408 and the estimate to 44.

Select **Add $8 to Google Search to meet goal**, then **Approve plan**. The updated forecast is **120 registrations for $3,808**. The example uses fictional costs, and audiences can overlap.

### 3. Draft review and approval

Approving the plan creates six drafts. Each selected channel gets its own ad. All four ads share one landing page and one registration form, keeping the event details and consent wording consistent.

![AI-generated Meta ad preview with two of six assets approved](docs/screenshots/copy-review.png)

The editor checks the copy as you type. For example, `Guaranteed admission` fits the Google headline limit but promises an outcome. **Save edit** keeps the draft available after a refresh. Approval stays blocked until the wording passes the checks.

Replace the headline with `Explore the Online MBA` or select **Regenerate**. Review and approve each draft. The registration form also needs a checkbox with clear wording that lets students opt in to email.

### 4. Simulated launch and activity log

Once all six drafts are approved, select **Launch campaigns**, review the spend and channel count, then select **Confirm launch**. The campaign becomes read-only. Expand Google Search under **What went live** to see its audience, forecast, approved copy and reviewer.

The **Activity log** records who made each edit, approval and launch, along with the time. To check permissions, use **Switch demo account** and select Alex Reed, the Admissions advisor. Alex cannot open the planner or access campaigns through the API. Switching back to Maya restores the same workspace.

### Ask planner commands

**Ask planner** provides shortcuts for the current step and accepts typed commands. We use a rule-based parser for these commands, so chat works without an AI key. The form and chat share the same campaign actions. Chat requests a separate confirmation for every approval and launch.

| Campaign step | Example command |
| --- | --- |
| Create a brief | `Plan a webinar for the Online MBA on Jan 14 with $4,000` |
| Generate recommendations | `Generate channel plan` |
| Adjust channels | `Set LinkedIn to $800` or `Remove Meta` |
| Approve the plan | `Approve plan` |
| Revise the current draft | `Set headline to Meet the MBA team` or `Regenerate this asset` |
| Approve the current draft | `Approve this asset` |
| Launch the approved campaign | `Launch campaigns` |

Use the form for changes outside the supported commands, such as rewriting the target audience.

## Run locally

Install Node.js 24 with npm and start MongoDB on port `27017`. From a fresh checkout, the defaults are enough to run the full workflow with template drafts.

```sh
git clone https://github.com/Naveenkumar30838/Edmo.git
cd Edmo
npm ci
npm run dev
```

Run the last two commands from the repository root. `npm ci` installs both workspaces and `npm run dev` starts both servers. Open [the planner](http://127.0.0.1:5186). The [API home page](http://127.0.0.1:5000/) should return `EDMO API is running`.

For separate terminals, run `npm run dev` in `frontend/` and `npm start` in `Backend/` instead of running the root dev command.

### Local environment settings

For custom settings, copy [Backend/.env.example](Backend/.env.example) and [frontend/.env.example](frontend/.env.example) to `.env` in their respective folders. If you already have these files, keep your credentials and check the following values.

**Backend/.env**

```dotenv
PORT=5000
HOST=127.0.0.1
MONGODB_URI=mongodb://127.0.0.1:27017/edmo_planner
FRONTEND_URL=
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openrouter/free
```

**frontend/.env**

```dotenv
VITE_BASE_URL=
```

- Leave `FRONTEND_URL` and `VITE_BASE_URL` blank. Vite forwards `/api` to Express on port 5000. Production URLs here can cause a 403 at sign-in.
- To use a hosted database, set `MONGODB_URI` to the Atlas connection string and allow your development machine's IP in Atlas.
- For AI drafts, set `OPENROUTER_API_KEY` on the backend. Leave it blank for templates. Keep secrets out of Git and all `VITE_` variables.

Restart both apps after changing environment settings.

## Tech stack

| Area | Technology | Role in the planner |
| --- | --- | --- |
| Frontend | React, Vite | Event form, budget forecast, draft editor and chat |
| Backend | Node.js, Express | Session handling, access control and campaign actions |
| Database | MongoDB, Mongoose | Campaigns, approvals, activity history and sessions |
| Draft generation | JavaScript templates, optional OpenRouter API | Ad copy, landing page and registration form |
| Testing | Node.js test runner, Playwright | API, planning rules and browser workflows |

## How it works

We keep the budget calculations and copy checks in `shared/` so React can show immediate feedback and Express can enforce the same rules on saved data.

```text
React + Vite (form and chat)
    |
    | Axios requests to /api
    v
Express on Node.js
    |-- Session and Marketing role checks
    |-- Campaign routes
    |     |-- Channel recommendations and budget calculations
    |     |-- Draft generator (templates and optional OpenRouter)
    |     |-- Copy, consent and approval checks
    |
    v
Mongoose -> MongoDB (sessions and campaigns)
```

### Campaign creation and access control

The form and chat submit the event brief to `POST /api/campaigns`. [Express](Backend/index.js) runs the [session and role checks](Backend/Middleware/requireMarketing.js) before every campaign request. Only Marketing can use these routes. The server validates the brief, recommends channels and saves the initial plan in the current browser's workspace.

### Plan approval and draft generation

[CampaignPlanner.jsx](frontend/src/components/CampaignPlanner.jsx) saves pending budget changes through `PUT /api/campaigns/:id/plan`. It sends the returned revision with `POST /api/campaigns/:id/approve` so the server approves the exact plan the marketer reviewed.

The [campaign routes](Backend/Routes/campaignRoutes.js) check workspace ownership, revision, event time, channel selection and spend. Once those checks pass, [generateDrafts](Backend/services/generator.js) prepares a template for each asset.

With an API key configured, the backend also requests all drafts from [OpenRouter](https://openrouter.ai/docs/guides/routing/routers/free-router) in one call. Each valid AI draft replaces its template. If a single ad fails validation, the planner keeps the template for that ad. A failed request or two-minute timeout leaves the full set of templates available.

The server saves the approval and drafts together. The editor labels each draft **AI generated** or **Template based**. Regenerating one asset leaves the others unchanged.

### Launch checks

The final confirmation sends `POST /api/campaigns/:id/launch`. Express checks the event time and budget again. It also verifies that every selected ad, the landing page and the registration form still pass validation and have approval. The server then saves the launch receipt and locks the campaign.

### Data model and saved changes

The browser remembers the last campaign opened. On reload, React retrieves the saved version from the API. MongoDB stores two types of records.

- A **[session](Backend/Model/Session.js)** links the browser to a demo account and workspace for seven days. [Switching accounts](Backend/Routes/sessionRoutes.js) replaces the session token while keeping the workspace.
- A **[campaign](Backend/Model/Campaign.js)** contains the brief, channel budgets, drafts, approvals, activity log and launch receipt. Each save updates the revision number. If an older tab tries to overwrite a newer save, the API returns HTTP 409.

The scope of an edit determines which approvals need to be repeated.

| Saved change | Effect |
| --- | --- |
| Update the event brief | Generate a new channel plan and clear the previous drafts and approvals |
| Change the channel selection or budget | Clear the drafts and require plan approval again |
| Edit or regenerate one asset | Clear only that asset's approval |

### Key files by feature

| Feature | Files | Responsibility |
| --- | --- | --- |
| Event brief | [Brief.jsx](frontend/src/components/Brief.jsx) and [recommendations.js](Backend/services/recommendations.js) | Collect event details, rank channels and assign starting budgets |
| Forecast | [ChannelPlan.jsx](frontend/src/components/ChannelPlan.jsx) and [plan.js](shared/plan.js) | Calculate totals and suggest the smallest increase on a single selected channel that meets the goal |
| Chat | [Assistant.jsx](frontend/src/components/Assistant.jsx) and [chat.js](frontend/src/utils/chat.js) | Parse commands and route them to the planner's actions |
| Draft review | [Assets.jsx](frontend/src/components/Assets.jsx) and [checks.js](shared/checks.js) | Preview copy and check field limits, promises and email consent |
| Receipt and history | [Launch.jsx](frontend/src/components/Launch.jsx) and [Library.jsx](frontend/src/components/Library.jsx) | Display approved content, saved campaigns and the activity log |

## Product decisions

### Channel selection

We rank channels according to the event and audience. For a campus tour, we put Meta Ads first to reach people within commuting distance. For an Online MBA webinar, we prioritize Google Search to reach people actively comparing programs. [LinkedIn's job and education filters](https://business.linkedin.com/content/dam/lem/business/en/advertise/resources/strategy-guides/linkedin-marketing-solutions-updated-targeting-playbook-2020.pdf#page=5) also help reach working professionals.

### Budget and registration goals

We treat the budget as a hard limit and the registration goal as a target. A plan that exceeds the budget cannot be approved. A plan below the registration goal shows the shortfall so Marketing can decide whether to adjust the spend or focus on a smaller audience.

### Copy review

We use the [Google Search limits of 30 characters per headline and 90 per description](https://support.google.com/google-ads/answer/17092074). The other channel limits are assumptions for this demo. The planner flags common promises of admission, jobs or scholarships. Since wording can depend on context, a marketer reviews each draft before launch.

## Tests

Run these from the repository root with local MongoDB running. The test suites use their own databases and don't need an OpenRouter key.

| Command | Purpose |
| --- | --- |
| `npm test` | 40 tests for calculations, validation, permissions, concurrent edits, approval order, persistence and generation fallback |
| `npx playwright install chromium` | Installs the browser for the first run |
| `npm run test:browser` | Two browser tests covering the desktop workflow and a phone-sized chat workflow |
| `npm run build` | Builds the production frontend in `frontend/dist` |

[API tests](tests/planner.test.js) send requests directly to Express. They check cases the UI normally prevents, such as an advisor trying to launch or a marketer approving a 31-character Google headline. [Planning tests](tests/planning.test.js) cover the forecast, chat commands and simulated provider responses.

[Browser tests](tests/workflow.spec.js) start their own frontend and API on ports 4319 and 4320. The desktop test saves a blocked draft, reloads it, corrects it and checks the receipt. The phone test cancels confirmations to make sure the campaign only advances after approval.

## Deployment

The [live frontend](https://edmo-nine.vercel.app/) runs on Vercel. The [Express API](https://edmo-backend.onrender.com/) runs on Render and stores campaigns in MongoDB Atlas.

### 1. Database and build settings

Create an Atlas database user and allow the Render service's outbound IP addresses in Atlas. Connect both hosts to the same GitHub repository on `main`.

| Setting | Render | Vercel |
| --- | --- | --- |
| Project type | Node web service | Single Vite project |
| Root directory | `Backend` | `frontend` |
| Build | `npm run build` installs backend dependencies | Install with `npm install`, then build with `npm run build` |
| Start or publish | `npm start` | Publish `dist` |

Set `HOST=0.0.0.0` and the Atlas `MONGODB_URI` on Render. Render supplies `PORT`. Add the optional AI settings here too.

Both apps import `shared/`. Enable [source files outside the root directory](https://vercel.com/docs/monorepos/monorepo-faq) on Vercel. Include `Backend/**`, `shared/**`, `package.json` and `package-lock.json` in [Render's build filters](https://render.com/docs/monorepo-support) so shared changes trigger a deployment.

### 2. Service URLs

Once Render assigns an address, give it to Vercel before building. Once Vercel assigns a production domain, allow that origin on Render. Use your own domains without a trailing slash or `/api`. These are the values for the live demo.

| Service | Variable | Value |
| --- | --- | --- |
| Vercel | `VITE_BASE_URL` | `https://edmo-backend.onrender.com` |
| Render | `FRONTEND_URL` | `https://edmo-nine.vercel.app` |

### 3. Deployment verification

Rebuild the frontend after changing its URL and restart the backend after changing its allowed origin. Open the site in a fresh browser session, generate a plan and reload. The saved plan should return. If the API home page works but the workspace won't open, check that the two URLs match the deployed domains exactly.

## Planned improvements

- **Attendance reporting.** We plan to record attendance by channel and compare cost per attendee with cost per registration. This would help the team decide where to spend on the next event.
- **Recommendation explanations in chat.** The next version of Ask planner could explain why a channel suits the current audience using the same details shown on its card.

## AI use during development

I used AI to understand the admissions workflow, clarify the approval rules and help implement the planner, including repetitive code for React forms .
