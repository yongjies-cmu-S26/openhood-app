# AI Prompts and Chat History — OpenHood customer app MVP

AI was used to design, build, test and deploy the frontend-only MVP of the OpenHood customer phone app (repo: https://github.com/yongjies-cmu-S26/openhood-app, live: https://yongjies-cmu-s26.github.io/openhood-app/).

**Scope of this record:** the initial customer MVP, built in one Claude Code chat on Nov 23–24, 2026 (commits `f2316a9` to `b30421d`). Later work by other team members (advisor workspace, interactive 3D model, voice recording, heuristic-evaluation fixes, and Copilot pull request #1) was done outside this chat and is not covered here.

## A. Tools Used

| Tool | What it was used for |
|---|---|
| **Claude Code** (Anthropic), desktop app "Code" tab, model **Claude Opus 5.5** (`claude-opus-5-5`) | The AI coding assistant for every step: planning, writing code and tests, running commands, git and GitHub |
| **Superpowers skills for Claude Code**: `using-superpowers`, `brainstorming`, `writing-plans`, `executing-plans`, `finishing-a-development-branch` | A structured workflow: ask questions → approve a design spec → write a test-first plan → build task by task → merge |
| **Figma MCP connector** (inside Claude Code) | Let the AI read screens from our Figma prototype (`OpenHood-Prototype`) as reference |
| **Claude Code built-in browser pane** | The AI ran the app locally and on GitHub Pages and clicked through screens to check them |
| **GitHub CLI (`gh`)**, run by the AI from Claude Code | Creating the repo, pushing, turning on GitHub Pages and watching the deploy workflow |

Non-AI tools in the project: React 18, Vite 5, TypeScript 5, React Router 6, Vitest + Testing Library, GitHub Actions, GitHub Pages.

## B. Instructions Provided to the AI

- **No custom system prompt or CLAUDE.md file** was written for this project. Claude Code's built-in system prompt (written by Anthropic, not by us) was in effect.
- **Workflow instruction:** the first MVP prompt ended with the slash command `/using-superpowers`. That loaded the Superpowers skills, which require the AI to (1) ask clarifying questions one at a time, (2) propose approaches with a recommendation, (3) present the design in parts and get approval, (4) write and commit a design spec, (5) write a test-first implementation plan, (6) execute it task by task, and (7) offer merge / pull request / keep / discard at the end.
- **Persistent memory:** Claude Code loads the user's saved memory notes at the start of each session. None of the notes loaded during the MVP work were about this project; an "OpenHood app project" note (repo names, live URLs) was added after deployment.
- **Inputs given as context:** our Figma prototype link and the OpenHood Service Bay style guide (v2: Overpass font, navy `#032B43` / blue `#3F88C5` / teal `#136F63`, red and amber for status only), which was created earlier in the same chat.

## C. Chat History

The MVP was built in one continuous Claude Code chat; it is split below into three sessions by phase. Prompts are copied exactly as typed. "My selection" lines are answers picked from the AI's multiple-choice question cards. AI responses are the full text the AI wrote to us; the code and files it wrote are not pasted (they are in the repo and its commit history), and each reply notes how many tool actions it took.

### Session 1 — Design the MVP (brainstorming, Nov 23, 2026)

#### Prompt 1

> new job, we have draft Figma: figma.com/design/Pt6uJORboRO9bw4Vr49GHp/OpenHood-Prototype?t=Dn68G4ZgLVv1tJue-0, and style guide, build MVP for our app now, frontend only.  /using-superpowers

**AI Response:**

_[Tool actions in this reply: 1 × skill loaded. The files and commands are in the repo and its git history rather than pasted here.]_

Using superpowers. Building an app means the brainstorming skill comes first, so I'll pin down the MVP before writing code.

_[Tool actions in this reply: 4 × Figma read; 1 × skill loaded; 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

**AI asked (multiple choice):**

Your Figma has about 40 screens across two apps: the customer phone app (visit home, 3D inspection, findings and evidence, ask the technician, live bay camera, "can it wait", review and approve) and the advisor desk (dashboard board, send update, customer chat). What should this first MVP cover?
  - Customer app first (Recommended): All customer flows, end to end: home → inspect findings → ask technician → can it wait → review and approve → approved/declined. Advisor desk comes as the next sub-project.
  - Both apps, core path: The customer approve path plus the advisor dashboard and send-update screen, linked by shared demo data. Wider but shallower; drops 3D, live camera and voice.
  - Advisor desk first: Dashboard board, send customer update, chat. Customer app comes next.
  - Everything in the Figma: Both apps, every screen. Biggest; I'd still build it in phases.

**My selection:** Customer app first (Recommended)

**AI asked (multiple choice):**

What should the customer app be built with? It's frontend only, with demo data and no backend.
  - React + Vite + TypeScript (Recommended): Component-based, fast dev server, easy to grow into a real app later and to deploy as static files (e.g. GitHub Pages). Styling uses the style guide's CSS tokens directly.
  - Plain HTML/CSS/JS: No build step, reuses the style guide CSS as-is. Quick, but gets messy as screens and state grow.
  - Next.js: Full React framework with routing. More setup than an MVP needs while there's no backend.

**My selection:** React + Vite + TypeScript (Recommended)

**AI asked (multiple choice):**

The Figma's "3D inspection" shows an illustrated car with numbered markers, a front/rear view toggle and zoom. How real should it be in the MVP?
  - Illustrated views (Recommended): SVG car drawings for front-left and rear-right views, numbered tappable markers, rotate and zoom buttons, as in the Figma. Fast, light, works on any phone.
  - Real 3D model: A rotatable three.js car with markers placed in 3D. Much more work and needs a 3D car model; heavier on phones.

**My selection:** Illustrated views (Recommended)

**AI asked (multiple choice):**

How should the app handle screens and state? (React + Vite + TS either way.)
  - Router + context store (Recommended): React Router with hash URLs (works on GitHub Pages; the phone Back button and shared links work). One small React context + reducer holds visit data and the customer's approve/decline choices, saved in localStorage with a Reset demo button. Plain CSS built on the style guide's --oh- tokens.
  - Single screen state machine: No router; one 'current screen' value. Least code, but no real URLs, so browser Back and deep links don't work.
  - Zustand + Tailwind: Popular libraries, but Tailwind would duplicate the style guide's token system and Zustand adds a dependency the MVP doesn't need.

**My selection:** Router + context store (Recommended)

I'll present the design in three short parts and check each with you. Here's part 1, the screens and routes.

**Part 1 · Screens and routes (customer phone app)**

Every Figma customer screen maps to one route. Hash URLs (`/#/...`) let it run on GitHub Pages.

| Route | Screen (Figma #) | What it does |
|---|---|---|
| `/` | Home (01) | "Hi, Priya.", visit stages, 3D inspection card, four actions |
| `/inspect` | 3D inspection (02/03 + zoom) | Front-left / rear-right car views, numbered markers, zoom, selected finding |
| `/findings` | Findings list (08) | The same findings without the car model |
| `/findings/:id` | Finding (04/05) | What's wrong, status, evidence preview, links to help, timing and review |
| `/findings/:id/evidence` | Evidence (06) | Annotated diagram, enlarged |
| `/help/:term` | Help (07) | Plain-language glossary: brake pad, rotor, tire tread |
| `/summary` | Inspection summary (09) | Both findings, totals, next step |
| `/ask` | Ask the technician (10/11) | Chat with suggested questions, a text box, a simulated voice note and scripted voice replies from Miguel |
| `/live` | Live bay (12/13) | Simulated camera feed with a camera switcher and repair status |
| `/wait/:id` | Can this repair wait? (18/19) | Now / 3 months / 6 months picker with risk and cost |
| `/review` | Review all repairs (14a/b) | Approve or decline each item, with a running total |
| `/review/:id` | Review one repair (14) | Evidence, cost lines, Approve / Decline, plus a confirm sheet |
| `/done` | Decision summary (15/15b/15c) | What you approved, what you declined, what happens next and the total |

- **Shared on every screen:** the navy top bar with the RO tag, a "‹ back" link, and the tab bar (My car · Inspection · Help).
- **Left out of this MVP:** the SMS notification (00) and every advisor-desk screen. Those are the next sub-project.
- **Covered as states, not separate screens:** "Model unavailable" (09c) becomes the fallback when the car view can't load, and "Inspection help" (09b) becomes the Help tab.

_[End-of-turn summary shown by the app]_ The MVP is agreed as the customer phone app in React + Vite + TypeScript, with illustrated car views, React Router and a small context store. Part 1 of the design (screens and routes) is ready for your review; no code is written yet. Question: Does the screen and route list look right? Options: Looks right / Change something

So far we've agreed on:

- the customer phone app first,
- React + Vite + TypeScript,
- illustrated car views,
- React Router with a small context store.

Part 1 above lists the screens and routes. Once you're happy with it, I'll send part 2: how the code is organized, where the demo data lives, and how approve/decline choices are saved. Part 3 covers loading and error states and testing. After that I'll write up the full design spec for you to review before any code is written.

---

#### Prompt 2

> Looks right

**AI Response:**

**Part 2 · Code structure, data and state**

The project goes in a new folder, `~/openhood-app`. Each file has one job:

```
src/
  main.tsx, App.tsx          app entry, HashRouter, routes
  styles/tokens.css          --oh- tokens copied from the style guide (single source)
  styles/components.css      .oh-btn, .oh-status, .oh-card… from the style guide CSS
  data/visit.ts              demo visit: Priya, 2018 Civic, RO-1048, Bay 02, Miguel
  data/findings.ts           2 findings: brake pads (red), tire tread (amber), costs, evidence, timing options
  data/glossary.ts           help terms
  data/techReplies.ts        scripted technician answers for suggested questions
  state/VisitContext.tsx     context + reducer, localStorage save, reset
  components/                AppShell (top bar, tab bar), BackLink, Button, StatusChip,
                             FindingCard, CostLines, CarView (SVG + markers), TimingPicker,
                             ChatBubble, VoiceNote, ConfirmSheet, Toast
  screens/                   one file per route (Home, Inspect, Findings, Finding, Evidence,
                             Help, Summary, Ask, Live, Wait, Review, ReviewItem, Done)
```

- **Data:** typed static modules (`Visit`, `Finding`, `CostLine`, `TimingOption`). The screens only read data, and every price and total is computed from the cost lines, never typed in by hand.
- **State:** a reducer in `VisitContext` with four actions: `decide(findingId, 'approved' | 'declined' | null)`, `addMessage`, `markSeen(findingId)` and `reset`. It's saved to `localStorage` under one key, and the app still works if storage is blocked. A "Reset demo" link sits in the Help tab.
- **Flow:** a decision made on `/review/:id` updates the store, so the totals on `/review`, the visit stages on Home and the result on `/done` all follow it. Visit stages are calculated from the store: "Your review" turns to "Repair" once every finding has a decision.
- **Look:** Overpass and the navy, blue and teal palette, built only from the style guide classes and tokens. Red and amber appear only on status.
- **Dependencies:** `react`, `react-dom` and `react-router-dom`, plus `vitest` and `@testing-library/react` for development. Nothing else.

_[End-of-turn summary shown by the app]_ Part 2 of the design is ready for review: code structure, typed demo data, a reducer store saved in localStorage, and styling from the style guide tokens. Part 1 (screens and routes) is approved; no code is written yet. Question: Does the code structure and state plan look right? Options: Looks right / Change something

Once you confirm part 2, I'll send part 3: loading and error states, accessibility, and how I'll test the app.

---

#### Prompt 3

> Looks right

**AI Response:**

**Part 3 · Error states, accessibility, testing and done-criteria**

**Error and edge states**
- An unknown route or finding id shows a "We couldn't find that" notice with a link back to Home. No crash.
- If the car drawing fails to render, the app shows the "Model unavailable" notice (09c) and the findings list.
- If localStorage is blocked, decisions still work for the session, and a small info notice says they won't be saved.
- Deciding a finding twice simply replaces the earlier choice. Each item also has "Change decision".
- Before anything is approved, `/done` says "You haven't decided yet" and offers a "Review repairs" button.
- The simulated live camera and voice note are labeled "Sample feed · no live camera connected" and "Sample voice note", as in the Figma, so nobody mistakes them for real.

**Accessibility**
- Real buttons and links throughout, a visible blue focus ring, and `aria-label` on every icon-only button.
- Car markers are buttons named "Finding 1, front brake pads, needs attention".
- The confirm sheet traps focus and closes on Esc.
- Status always shows a square plus a word.
- Layout is phone-first (375 px), centered at up to 480 px on larger screens.

**Testing (vitest + Testing Library)**
- **Reducer:** decide, change decision, reset, and load from saved state.
- **Money:** totals per item and per visit for every approve/decline combination. The Figma's decision summaries (UU, UA, AD…) become the test cases.
- **Screen flows:** approve brakes from `/review/:id` and check `/done` shows $260; decline both and check the "nothing approved" summary.
- **Manual check:** I run the dev server and click through every route at phone width in the browser.

**Done means**
- All 13 routes are reachable and match the Figma content in the style guide's look.
- Tests pass and `npm run build` succeeds.
- The approve flow works end to end.

_[End-of-turn summary shown by the app]_ Part 3 of the design is ready: error states, accessibility, tests and what "done" means. Parts 1 and 2 are approved. No code is written yet; once you approve this part I'll write the full spec for your review. Question: Does part 3 look right? Options: Looks right / Change something

Once you approve part 3, I'll write all three parts into one design spec in `~/openhood-app/docs/`. You can review it before I plan the build.

---

#### Prompt 4

> Looks right

**AI Response:**

_[Tool actions in this reply: 1 × file created; 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

_[End-of-turn summary shown by the app]_ The design spec for the OpenHood customer app MVP is written and committed in the new openhood-app repo. It covers 13 routes, typed demo data, the store, components, error states, accessibility and tests. No app code is written yet. Question: Is the spec ready to turn into a build plan? Options: Approve spec / Request changes

I've written the design spec and committed it to a new repo: [2026-11-23-openhood-customer-mvp-design.md](docs/superpowers/specs/2026-11-23-openhood-customer-mvp-design.md). Please read it and tell me if anything should change before I plan the build.

It brings together the three parts you approved and adds the concrete demo data:

- **Brake pads ($260):** $140 parts + $100 labor + $20 tax, measured at 3 mm against a 4 mm minimum.
- **Tire tread ($235):** $160 parts + $60 labor + $15 tax. Your Figma showed only the $235 total, so I split it to match how the brake estimate is broken down.
- **"Can it wait?" options:** a risk and cost text for each finding at Now, 3 months and 6 months, all labeled as illustrative.
- **Test cases from your Figma:** the 9 approve/decline combinations become test cases with expected totals (both approved $495, brakes only $260, tire only $235, none $0).

The cost split for the tire and the timing estimates are my own reasonable guesses, not from your Figma. Adjust them if your shop's numbers differ.

---

#### Prompt 5

> Approve spec

**AI Response:**

_[Tool actions in this reply: 1 × skill loaded. The files and commands are in the repo and its git history rather than pasted here.]_

I'm using the writing-plans skill to turn the approved spec into an implementation plan.

_[Tool actions in this reply: 3 × file edited; 1 × file created; 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

_[End-of-turn summary shown by the app]_ The implementation plan for the customer app MVP is written and committed: 13 test-first tasks covering every route in the spec, with full code. No app code exists yet; building starts once you pick how to run the plan. Question: How should I carry out the plan? Options: Build it here / Use subagents

I've written the build plan and committed it: [2026-11-23-openhood-customer-mvp.md](docs/superpowers/plans/2026-11-23-openhood-customer-mvp.md).

It has 13 tasks, and each one writes its tests first, then the code, then commits:

1. Set up React, Vite, TypeScript and the test tools.
2. Copy the style guide CSS in unchanged, plus a small layout stylesheet for the app.
3. Add the demo data and money helpers.
4. Add the totals and visit-stage calculations, with your Figma's 9 approve/decline combinations as test cases.
5. Add the store that saves decisions on the device.
6. Build the base components: buttons, status labels, cost lines and finding cards.
7. Build the app frame: top bar, tab bar and the not-found page.
8. Build the illustrated car view and the inspection and findings screens.
9. Build Home, finding detail, evidence, Help and summary.
10. Build "Ask the technician" and the live bay screen.
11. Build "Can this repair wait?".
12. Build review, the confirm sheet and the decision summary.
13. Run the full build and click through every route in the browser.

There are two ways to carry it out:

- **Build it here:** I work through the tasks myself in this session and check in with you at milestones.
- **Use subagents:** I hand each task to a fresh helper agent and review its work before moving on. It's a cleaner review step per task, but it uses more of your usage.

---

### Session 2 — Build and merge the MVP (Nov 23–24, 2026)

#### Prompt 1

> create new repo for this MVP, then built it there

**AI Response:**

_[Tool actions in this reply: 1 × skill loaded. The files and commands are in the repo and its git history rather than pasted here.]_

I'm using the executing-plans skill. A brand-new repo only has `main`, so I'll push the spec and plan to `main` and build on an `mvp` branch. That leaves you a clean merge or pull request at the end.

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

I created a private repo, https://github.com/yongjies-cmu-S26/openhood-app, on the same account as the style guide. Starting Task 1: the project setup.

_[Tool actions in this reply: 4 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Node 25 adds its own built-in `localStorage`, and it's hiding jsdom's. I'll check which object the tests are actually getting.

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Both names point to Node's built-in storage, which doesn't work without a file. I'll stop the stuck probe and turn off Node's version for the test workers in the Vite config.

_[Tool actions in this reply: 3 × shell command; 1 × tool loaded; 1 × background task stopped; 1 × file edited. The files and commands are in the repo and its git history rather than pasted here.]_

The test passes now; the earlier hang came from my command-line flag. Committing Task 1, then Task 2: the styles.

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Now `app.css` and the CSS imports in `main.tsx`, exactly as in the plan.

_[Tool actions in this reply: 1 × file created; 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Tasks 1 and 2 are committed. Next, Task 3: demo data and money helpers, starting with the failing test.

_[Tool actions in this reply: 6 × file created; 2 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Task 3 passes. Next, Task 4: the totals and visit-stage calculations.

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Task 4 is done, and all 9 approve/decline combinations give the right totals. Next, Task 5: the store and on-device saving.

_[Tool actions in this reply: 3 × file created; 2 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Tasks 3–5 are done: 14 state tests pass. Next, Task 6: the base components, test first.

_[Tool actions in this reply: 9 × file created; 2 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Task 6 is done. Next, Task 7: the app frame and routes, test first.

_[Tool actions in this reply: 3 × file created; 2 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Tasks 6–7 are done and the app frame works. Next, Task 8: the car view, inspect and findings screens.

_[Tool actions in this reply: 3 × file created; 2 × shell command; 2 × file edited. The files and commands are in the repo and its git history rather than pasted here.]_

Task 8 passes. Committing it, then Task 9: Home, finding detail, evidence, Help and summary, test first.

_[Tool actions in this reply: 6 × file created; 2 × shell command; 2 × file edited. The files and commands are in the repo and its git history rather than pasted here.]_

Tasks 8–9 are done, and all 34 tests pass. Committing, then Task 10: the "Ask the technician" and live bay screens.

_[Tool actions in this reply: 4 × file created; 2 × shell command; 2 × file edited. The files and commands are in the repo and its git history rather than pasted here.]_

Task 10 passes, 37 tests in total. Committing, then Task 11: the "Can this repair wait?" screen.

_[Tool actions in this reply: 2 × shell command; 2 × file created; 2 × file edited. The files and commands are in the repo and its git history rather than pasted here.]_

Task 11 passes. Committing, then the last screen task, Task 12: review, the confirm sheet and the decision summary.

_[Tool actions in this reply: 4 × file created; 2 × shell command; 2 × file edited. The files and commands are in the repo and its git history rather than pasted here.]_

All 45 tests pass, including the full approve/decline flows. Committing, then Task 13: production build and a browser check.

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

The type check fails because one test uses `Array.at()`, which needs the ES2022 library setting. I'll raise `tsconfig` to ES2022; every modern browser supports it.

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

The build is clean. Starting the dev server for the browser check.

_[Tool actions in this reply: 1 × browser check. The files and commands are in the repo and its git history rather than pasted here.]_

The preview tool reads the launch config from your home folder. I'll check whether one already exists there before adding an entry.

_[Tool actions in this reply: 2 × browser check; 1 × shell command; 1 × file created. The files and commands are in the repo and its git history rather than pasted here.]_

Home and Inspect look right at phone width with no console errors. Next I'll walk through the approve flow and the remaining screens.

_[Tool actions in this reply: 1 × browser check. The files and commands are in the repo and its git history rather than pasted here.]_

The status label stretches to the full card width because the finding card is a grid. I'll fix that after the walkthrough. Now approving through the sheet.

_[Tool actions in this reply: 1 × browser check. The files and commands are in the repo and its git history rather than pasted here.]_

The bottom sheet works. Next: confirm, decline the tire, and look at the summary.

_[Tool actions in this reply: 4 × browser check. The files and commands are in the repo and its git history rather than pasted here.]_

All 15 routes render with no sideways scroll and no console errors. Fixing the two layout bugs in `app.css`:

_[Tool actions in this reply: 1 × file edited; 1 × browser check; 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

All 13 tasks are done, and the `mvp` branch is pushed. I'm using the finishing-a-development-branch skill to wrap up.

_[Tool actions in this reply: 1 × skill loaded; 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

_[End-of-turn summary shown by the app]_ The OpenHood customer app MVP is built on the mvp branch and pushed to the private openhood-app repo. All 45 tests pass, the production build is clean, and all 15 routes were clicked through in the browser without errors. It's not merged into main yet. Question: How should I finish the mvp branch? Options: Create a pull request / Merge into main

The OpenHood customer app MVP is built. It's on the `mvp` branch of a new **private** repo: https://github.com/yongjies-cmu-S26/openhood-app

**What's in it**
- **Screens:** 13 customer screens plus a "page not found" screen. It uses React, Vite and TypeScript, with your Service Bay style guide CSS copied in unchanged, so the Overpass font and navy, blue and teal colors match.
- **Approve/decline flow:** approve opens a bottom-sheet confirmation, then the app moves on to the next item, then to the summary. Totals are calculated from the cost lines.
- **Saved choices:** decisions are kept on the device after a reload, and "Reset demo" in the Help tab clears them.
- **Illustrated car:** front-left and rear-right views, numbered tappable markers (dashed when the part is on the far side), and zoom.
- **Simulated features:** technician chat with scripted voice replies, a sample live camera feed and the "can it wait?" timing picker. Each is labeled as a sample.

**How I checked it**
- 45 tests pass, including all 9 approve/decline combinations from your Figma's decision summaries.
- The production build and type check are clean.
- In the browser at phone width, I clicked through every screen and ran approve brakes → decline tire → summary ($260.00 approved). I reloaded to confirm the choices stuck. There were no console errors and no sideways scrolling.

**Changes from the plan**
- **Node 25 fix:** your Node version has its own built-in `localStorage`, which hid the browser-style one the tests use. I turned Node's version off for the test runs.
- **Small fixes found in the browser:** the TypeScript target is now ES2022, status labels sit at their natural width, and the notification no longer sticks out past the screen edge.
- **New file in your home folder:** I added `~/.claude/launch.json` so the preview can start the dev server. The dev server is still running if you want to try the app in the browser pane.

To run it yourself:

```bash
cd ~/openhood-app && npm run dev
```

There are four ways to finish the branch:
1. Open a pull request into `main`, which gives you a page to review the work.
2. Merge it into `main` locally.
3. Keep the branch as is for now.
4. Discard it.

---

#### Prompt 2

> Merge into main

**AI Response:**

_[Tool actions in this reply: 3 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

_[End-of-turn summary shown by the app]_ The MVP is merged into main and pushed to the private openhood-app repo, and the mvp branch is deleted. All 45 tests pass and the build is clean on main.

I merged the MVP into `main` and pushed it. All 45 tests pass and the production build is clean on `main`.

- **Repo:** https://github.com/yongjies-cmu-S26/openhood-app (private). `main` now has the design spec, the build plan and the 14 build commits.
- **Branch cleanup:** I deleted `mvp` on your computer and on GitHub, so `main` is the only branch.
- **Local copy:** `~/openhood-app` is on `main` and matches GitHub.

The dev server from the browser check is still running at `http://localhost:5173` if you want to click through the app.

---

### Session 3 — Deploy to GitHub Pages (Nov 24, 2026)

#### Prompt 1

> deploy it to GitHub Pages， how many web can be deplyed to github page, what will be the URL

**AI Response:**

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

_[The AI first explained GitHub Pages limits and the URL before showing the question card below. That text is not in the exported transcript; the same facts appear in its final reply at the end of this session.]_

**AI asked (multiple choice):**

The openhood-app repo is private. GitHub Pages only publishes private repos on paid plans (Pro, free via the Student Developer Pack), and I can't see your plan. How should I handle the repo?
  - Make repo public (Recommended): Works on any plan. The code and the spec/plan docs become visible to anyone. It's demo data only, no secrets.
  - Keep private, I have Pro: I try enabling Pages on the private repo. If GitHub refuses, I'll tell you and stop.
Your account's user site sends all GitHub Pages sites to yongjies.me, which has no DNS record, so both the app and the style guide won't load. How should I fix the address?
  - Remove custom domain (Recommended): I clear yongjies.me from your yongjies-cmu-S26.github.io repo's Pages settings. The app goes to yongjies-cmu-s26.github.io/openhood-app/ and the style guide to …/openhood-style-guide/. Reversible.
  - Use a subdomain: App at app.yongjies.me. You add a CNAME record in Cloudflare: app → yongjies-cmu-s26.github.io (DNS only). Root domain and proxy untouched.
  - Leave domain as is: I deploy anyway; the site won't load until you fix DNS for yongjies.me yourself.

**My selection:** Make repo public (Recommended)

**My selection:** Remove custom domain (Recommended)

I'll inspect your user-site repo before changing anything.

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Your user-site repo has a `CNAME` file containing `yongjies.me`, and that file is what sets the domain. First, making openhood-app public:

_[Tool actions in this reply: 2 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

GitHub removed the custom domain and deleted the `CNAME` file in a commit of its own. Your user site is now at `yongjies-cmu-s26.github.io`. Next, the deploy workflow for the app:

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

One catch: Node 20 in CI doesn't recognize the `--no-experimental-webstorage` flag and would refuse to start the tests. I'll add the flag only on Node 22 and newer.

_[Tool actions in this reply: 1 × file edited; 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

The type check failed (it can't find `process`), but my grep matched the error line, so the commit went through anyway. It isn't pushed yet, so I'll add the Node types and amend that commit.

_[Tool actions in this reply: 2 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Pages is turned on for the app. The push started the workflow before Pages was enabled, so I'll check that run.

_[Tool actions in this reply: 2 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

Build and deploy both succeeded. Next I'll confirm the app and the style guide actually load at their new addresses.

_[Tool actions in this reply: 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

All three addresses respond. Now confirming the deployed app actually renders in a browser, so the scripts and styles load under the `/openhood-app/` path.

_[Tool actions in this reply: 1 × browser check. The files and commands are in the repo and its git history rather than pasted here.]_

The live app renders correctly, with the real Overpass font and no console errors. I'll save a short memory note about where things live, since the domain change affects future deploys.

_[Tool actions in this reply: 1 × file created; 1 × shell command. The files and commands are in the repo and its git history rather than pasted here.]_

_[End-of-turn summary shown by the app]_ The OpenHood app is live on GitHub Pages and redeploys automatically on every push to main. The style guide and your user site now load from github.io too, because the broken yongjies.me custom domain is removed. All three addresses were checked and load.

The app is live on GitHub Pages: **https://yongjies-cmu-s26.github.io/openhood-app/**

I opened it at phone width. The screens, the Overpass font and the styles all load, with no errors.

**Your sites on GitHub Pages now**

| Site | URL |
|---|---|
| OpenHood app | https://yongjies-cmu-s26.github.io/openhood-app/ |
| OpenHood style guide | https://yongjies-cmu-s26.github.io/openhood-style-guide/ |
| Your user site | https://yongjies-cmu-s26.github.io/ |

**How many sites you can have:** one user site per account, plus one project site per repo with no limit on the number of repos. Each site can be up to 1 GB, with a soft cap of 100 GB of traffic a month.

**What I changed**
- **openhood-app is public now.** GitHub Pages needs that on a free plan. The repo only has code and demo data, nothing secret.
- **The yongjies.me custom domain is removed** from your `yongjies-cmu-S26.github.io` repo. GitHub deleted its `CNAME` file in a commit of its own. This also fixed the style guide, which had been redirecting to the dead domain. To bring the domain back, set it again in that repo's Pages settings once yongjies.me has DNS records in Cloudflare.
- **Automatic deploys:** a workflow (`.github/workflows/deploy.yml`) now runs the tests, builds the app and publishes it on every push to `main`. The first run passed.
- **CI fixes:** the Node 22 test flag now applies only on Node 22 and newer, so CI on Node 20 works, and I added the Node type definitions for the type check. While fixing that, one of my commands committed even though the type check had failed. I fixed it before pushing, so only working code reached GitHub.

I also saved a memory note with these addresses and the domain change, so future sessions know where everything is deployed.

---

## D. Notes

**Used as-is**
- **Scope and architecture:** the AI's recommended option was chosen for every question: customer phone app only, React + Vite + TypeScript, illustrated (SVG) car views instead of a real 3D model, and React Router with a small context + reducer store saved in `localStorage`.
- **Design spec and plan:** the three design parts were approved without changes ("Looks right"), then the written spec was approved. They are committed as `docs/superpowers/specs/2026-11-23-openhood-customer-mvp-design.md` and `docs/superpowers/plans/2026-11-23-openhood-customer-mvp.md`.
- **Code:** all app code and tests in the repo were written by the AI, following the plan's 13 tasks (one commit per task). The 45 automated tests pass.
- **Deployment:** the GitHub Actions workflow that tests, builds and publishes the app on every push to `main`.

**Revised during the work**
- **AI self-review of the plan:** before building, the AI fixed three mistakes in its own plan: a wrong `tsconfig` type entry, a chat test selector that could never match, and a fake-timer setup that could hang a test.
- **Fixes found by running the code:**
  - Node 25's built-in `localStorage` hid the test browser's version, so the AI turned it off in the test config.
  - The TypeScript target was raised to ES2022.
  - In the browser check, status labels stretched across cards and the notification overflowed the screen edge; both were fixed.
  - For CI, the Node 22 test flag was limited to Node 22+, and Node type definitions were added. A commit that slipped through with a failed type check was amended before it was pushed.
- **Our decisions on the AI's options:** we merged into `main` locally instead of opening a pull request, made the repo public so GitHub Pages works on a free plan, and removed the unused `yongjies.me` custom domain from the account's GitHub Pages settings.

**Ignored or left out**
- **Subagents:** the AI offered to build with helper subagents; we chose to build in the main chat instead.
- **Rest of the Figma:** the advisor-desk screens and the SMS notification screen are left for a later version. The real 3D model, live camera, audio recording and real messaging were replaced by labeled samples.

**Needs our review**
- **Illustrative numbers:** the AI made up the tire estimate split (parts $160, labor $60, tax $15) and the "can it wait?" cost ranges to match the Figma totals. They are labeled as illustrative in the app; confirm or replace them before showing them to real customers.
- **How this section was made:** it was compiled with the AI's help from Claude Code's exported chat transcript (Export in the session menu).
