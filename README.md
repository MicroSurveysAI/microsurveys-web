# MicroSurveys Web SDK

In-app micro-surveys for the web — the browser counterpart to the
[MicroSurveys iOS SDK](https://github.com/MicroSurveysAI/microsurveys-ios). Drop it into your
React app, fire events, and targeted surveys present themselves; AI reads the responses back for
you in the [dashboard](https://microsurveys.ai).

This repository holds the web/JS packages: one package per framework, all sharing a single
framework-agnostic runtime.

## Packages

| Package | What it is |
| --- | --- |
| [`@microsurveysai/web-core`](./packages/web-core) | Framework-agnostic browser runtime — on-device trigger evaluation, deterministic sampling, config cache, offline ingest. No UI. |
| [`@microsurveysai/react`](./packages/react) | React SDK — provider, hooks, auto-triggered overlay surveys, and inline `<MicroSurvey>`. |

Planned: `@microsurveysai/js` (script-tag embed), `@microsurveysai/vue`, `@microsurveysai/svelte` — all
reusing `web-core` unchanged.

## Quick start (React)

```bash
npm install @microsurveysai/react
```

```tsx
import { MicroSurveysProvider, useMicroSurveys } from "@microsurveysai/react";

function App() {
  return (
    <MicroSurveysProvider apiKey="ms_live_…">
      <YourApp />
    </MicroSurveysProvider>
  );
}

function Checkout() {
  const { track } = useMicroSurveys();
  // Fire an event; an eligible survey presents itself after its configured delay.
  return <button onClick={() => track("checkout_completed", { plan: "pro" })}>Buy</button>;
}
```

Embed a specific survey inline (e.g. in a settings page):

```tsx
import { MicroSurvey } from "@microsurveysai/react";

<MicroSurvey surveyId="svy_abc" onComplete={(r) => console.log(r)} />;
```

Your API key is the browser-embeddable project key from the dashboard (same key type the iOS SDK
ships). Surveys, triggers, targeting, and theme are configured in the dashboard and evaluated
**on-device** — no server round-trip to decide what to show.

Surveys can also trigger on events your backend sends to Amplitude (set up under server events in
the dashboard). The SDK picks them up for the signed-in user when the page opens, when the tab
comes back into view, and every few minutes while it's open, so call `identify(userId)` with the
same user id your backend sends to Amplitude.

## Languages

A survey shows in the visitor's language when you've added that language to it in the dashboard;
otherwise it shows as written. The SDK picks the language from the browser's language list
(`navigator.languages`): a visitor whose browser prefers `pt-PT` gets a `pt-BR` translation when
there's no `pt-PT`. Only the text changes: answers carry the same values in every language. The
buttons and screen-reader labels ("Submit", "Next", "1 of 3", the default thank-you) follow the
language the survey is shown in, in 21 languages, and Arabic and Hebrew lay the card out right to
left. Where the card sits on the page doesn't change with the language.

If your app has its own language setting, tell the SDK:

```tsx
const { setLocale } = useMicroSurveys();
setLocale("pt-BR"); // null goes back to the browser's languages
```

The page's `<html lang>` is reported with responses as the app's language, so set it if you can.

## Development

```bash
pnpm install
pnpm build       # tsup → ESM + CJS + d.ts
pnpm test        # vitest (web-core runtime)
pnpm typecheck
```

> Releases are published to npm and tagged here, with notes on the
> [Releases](https://github.com/MicroSurveysAI/microsurveys-web/releases) page. This repository
> doesn't take pull requests; found a bug or need something? Open an issue.

## License

MIT
