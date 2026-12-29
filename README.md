# Scholarship Scout

[Live site](https://scholarship-scout.onrender.com) · [Demo video](https://youtu.be/UJytOdmmfi0)

Scholarship Scout helps students compare a pasted posting with a country, course and year profile. It shows code-computed verdicts with the posting quotes, and saves reviews, deadlines and document checklists in the current browser. Read each quote and confirm requirements with the scholarship provider. The site does not determine eligibility or submit applications.

## Run locally

From this folder, with Node.js 22 or newer and the starter kit available, run

```powershell
node C:\dev\agentic-web\skills\agentify-website\scripts\serve_site.mjs . --port 8080
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Enter a profile, paste a posting or load the fictional sample, then select **Check posting**. Save a review after checking the confirmation. A saved card lets you update the checklist and quoted deadline.

Run automated tests with `node --test tests/*.test.mjs`. No package installation or model key is needed for these tests.

Run the independent checker tests with `node --test quote-check/quote-check.test.mjs`.
Run `node scripts/package.mjs` to package the public files into an empty `dist` directory. Move an existing package aside before rebuilding. The package does not contain the requested hosting header configuration. See `PROGRESS.md`.

## Assistant and privacy

The page works without an AI key. The assistant uses the supplied browser runtime and the visitor's chosen provider. Open **AI model settings** to see provider choices and the OpenRouter and Otari connect buttons. A real request can incur provider charges and free-tier limits. Do not paste keys into chat or posting text.

Profile and saved reviews are stored in localStorage for this site origin. A saved review includes the posting text. **Clear my data** removes the Scout profile and saved reviews and clears the current draft. Runtime model settings are separate. The supplied runtime stores saved setups in browser storage and, on localhost and 127.0.0.1, also in a cookie shared across local ports. Use a limited-spend key for local trials. To remove the runtime setup, use **Advanced settings → Delete setup**, then close the tab.

When using the assistant, messages and page data it reads, including the pasted text and profile, are sent to the chosen AI provider. Avoid sensitive information. Provider connectivity, billing and availability depend on the provider.

## Behavior and limits

The offline checker recognizes labelled lines such as `Country: Canada or Kenya`, `Course: Nursing`, `Year: 2 or 3`, `Deadline: 2027-04-30` and `Documents: Transcript; Personal statement`. It also recognizes a few explicit prose forms. Unrecognized or ambiguous wording needs human review. Dates use ISO format. Missing fields and other requirements remain Unknown. Quotes must occur in the posting, allowing whitespace differences.

The planner can use all five page actions. Intake can read state and check criteria. Documents can read state to list missing documents and draft questions. Changes to saved items require confirmation and are checked again in code. No outside scholarship search or application submission is available.

The network source is `scholarship_scout.hocon`. Its built output is `scholarship_scout.network.json`, with discovery files under `.well-known` and `bridge`. Other agent sites receive no private page actions. The network address is the site's base URL followed by `scholarship_scout`.

## Files

- `index.html`, `styles.css`, `assistant.css` — page and assistant layout
- `scout.js`, `script.js` — extraction, checks, shared page state and interface
- `site-actions.js`, `site.js` — action registration and assistant mount
- `agent-manifest.json`, `scholarship_scout.hocon`, generated network and discovery files — agent definitions
- `runtime/` — supplied runtime, kept unchanged
- `tests/` — scripted model and automated checks
- `PROGRESS.md` — actual verification results and remaining limitations

This project was built with Codex.
