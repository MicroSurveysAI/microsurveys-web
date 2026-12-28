# @microsurveysai/react

React SDK for [MicroSurveys](https://microsurveys.ai). Wrap your app in a provider, fire events, and
targeted in-app surveys present themselves — or embed a specific survey inline.

```bash
npm install @microsurveysai/react
```

## Auto-triggered surveys

```tsx
import { MicroSurveysProvider, useMicroSurveys } from "@microsurveysai/react";

export default function App({ children }) {
  return <MicroSurveysProvider apiKey="ms_live_…">{children}</MicroSurveysProvider>;
}

function Checkout() {
  const { track, identify } = useMicroSurveys();
  identify("user_123", { plan: "pro" });
  return <button onClick={() => track("checkout_completed")}>Buy</button>;
}
```

Eligibility (triggers, audience, sampling, frequency caps) is configured in the dashboard and
evaluated **on-device**. An eligible survey presents where its configuration says: a card floating in a
corner of the page, a bottom sheet, or a centered dialog, optionally starting minimized as a small
button visitors click to open.

## Inline surveys

```tsx
import { MicroSurvey } from "@microsurveysai/react";

<MicroSurvey surveyId="svy_abc" onComplete={(result) => console.log(result)} />;
```

## Languages

Surveys you've added languages to in the dashboard show in the visitor's language (from the
browser's list), with buttons and screen-reader labels to match, right to left for Arabic and
Hebrew. If your app has its own language setting:

```tsx
const { setLocale } = useMicroSurveys();
setLocale("pt-BR"); // null goes back to the browser's languages
```

## Props

`MicroSurveysProvider`:

| Prop | Default | Description |
| --- | --- | --- |
| `apiKey` | — | Browser-embeddable project key (`ms_live_…` / `ms_test_…`). |
| `apiBaseURL` | `https://console.microsurveys.ai` | Override for self-hosted deployments. |
| `autoStart` | `true` | Start on mount (fetch config, flush ingest). |
| `refreshOnForeground` | `true` | Refresh config when the tab regains focus. |
| `appVersion` | — | Your app's version (e.g. `"3.2.0"`), sent with responses so results can be compared across releases. |

Next.js App Router: the package ships with `"use client"`, so you can render `<MicroSurveysProvider>`
from a Server Component without extra wrapping.

## License

MIT
