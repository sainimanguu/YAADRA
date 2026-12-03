# React + Vite

## YAADRA AI Insights

AI Insights reads the existing patient-scoped `GameSession`, `GameProgress`, and `DailyTask` records. It does not calculate or change official game scores or difficulty. Saved reports and validated observations are stored in the `AIInsight` MongoDB collection and cached using the patient, report period, source-data version, and model/prompt version.

Gemini is the default AI provider. Configure its key only in the server environment (never in Vite/client variables or browser storage):

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_server_side_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

To use OpenAI instead, set `AI_PROVIDER=openai`, `OPENAI_API_KEY`, and optionally `OPENAI_MODEL`. Keep keys in the server's ignored `.env` file or deployment secret manager; do not commit `.env`.

If the selected provider key is absent, its service is unavailable, or its quota is exhausted, the API returns data-grounded summaries and recommendations from local templates so gameplay remains available. Gemini uses structured JSON output and its responses pass through the existing server validators. The provider request contains computed metrics and game IDs, not patient names, IDs, raw session identifiers, or routine titles. Reports can be printed or saved as PDF using the browser print dialog.

The current game flow does not record abandoned sessions, hints, or per-question mistakes. Those values are shown as unavailable. Routine totals in a report are a snapshot of the assigned tasks at report-generation time.

## YAADRA sign-in and roles

YAADRA now opens with a short welcome screen, then verifies a server session before mounting patient views. Authentication uses the existing MongoDB connection. Passwords are stored as salted scrypt hashes, and the browser receives an HttpOnly, SameSite session cookie. Patient and caregiver API access is checked on every request against server-side account assignments.

Set `MONGODB_URI` for the existing database. To create the first administrator, provide `BOOTSTRAP_ADMIN_USERNAME` and `BOOTSTRAP_ADMIN_PASSWORD` in the server environment and run `npm run auth:bootstrap-admin` once. Optional `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_NAME` set the account contact and display name. The setup command does not print or store the password in source files. Administrators can then provision patient, caregiver, and administrator accounts and assign existing patient records.

Self-registration is enabled by default so new caregivers can create an account and continue into patient registration. Set `AUTH_ALLOW_REGISTRATION=false` to disable account creation. New accounts start with no patient assignments, and authenticated registration drafts are stored against the caregiver account so onboarding can resume after sign-in. For a deployed cross-origin frontend, configure `APP_ORIGIN` to the exact trusted frontend origin (multiple origins may be comma-separated). The local Vite default is `http://localhost:5173`.

Offline sign-in remains unavailable because the previous application had no trusted offline authentication policy. If the server cannot verify a session, patient information stays hidden until connectivity returns.

Run the focused analytics tests with `npm test`.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
