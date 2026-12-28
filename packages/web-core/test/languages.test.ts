import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import cases from "./locale-cases.json";
import { matchLanguage, normalizeLanguage } from "../src/locale";
import { SHIPPED_LANGUAGES, SURVEY_STRINGS, labelLanguage } from "../src/strings";
import { localizeSurvey, surveyLabels } from "../src/localize";
import { thanksDurationMs, thanksMessage } from "../src/thanks";
import { createClient } from "../src/client";
import type { ApiClient } from "../src/apiClient";
import { parseConfig } from "../src/types";
import type { Survey } from "../src/types";

// Languages (API-CONTRACT §Languages): the shared matching cases every SDK runs, the translation
// overlay, and what's reported with impressions and responses.

describe("shared locale cases", () => {
  it("normalizes tags", () => {
    for (const c of cases.normalize) expect(normalizeLanguage(c.tag), `normalize ${c.tag}`).toBe(c.expect);
  });

  it("matches the user's languages against the survey's", () => {
    for (const c of cases.match) {
      expect(matchLanguage(c.prefs, c.available), `match ${JSON.stringify(c.prefs)} in ${JSON.stringify(c.available)}`).toBe(c.expect);
    }
  });

  it("picks the built-in label language", () => {
    for (const c of cases.labels) expect(labelLanguage(c.shown), `labels for ${c.shown}`).toBe(c.expect);
  });

  it("ships every key in every language", () => {
    const keys = Object.keys(SURVEY_STRINGS.en).sort();
    for (const lang of SHIPPED_LANGUAGES) expect(Object.keys(SURVEY_STRINGS[lang]).sort(), lang).toEqual(keys);
  });
});

const surveyJSON = {
  id: "s1",
  name: "Checkout",
  sourceLanguage: "en",
  successMessage: "Thanks for helping us grow!",
  questions: [
    { id: "q1", order: 0, type: "CES", prompt: "How easy was checkout?", required: true,
      config: { min: 1, max: 7, minLabel: "Very difficult", maxLabel: "Very easy" } },
    { id: "q2", order: 1, type: "SINGLE_CHOICE", prompt: "Who are the plants for?", required: false,
      config: { options: [{ value: "Me", label: "Me" }, { value: "A gift", label: "A gift" }] } },
    { id: "q3", order: 2, type: "CSAT_EMOJI", prompt: "How do you feel?", required: false,
      config: { options: [{ value: "sad", emoji: "😞", label: "Sad" }, { value: "happy", emoji: "😀", label: "Happy" }] } },
    { id: "q4", order: 3, type: "OPEN_TEXT", prompt: "Anything else?", required: false,
      config: { placeholder: "Tell us more", maxLength: 500 } },
  ],
  translations: {
    "pt-BR": {
      successMessage: "Obrigado por nos ajudar a crescer!",
      questions: {
        q1: { prompt: "Quão fácil foi finalizar a compra?", minLabel: "Muito difícil", maxLabel: "   " },
        q2: { options: { "A gift": "Um presente", Me: 7 } },
        q3: { prompt: "Como você se sente?", options: { happy: "Feliz" } },
        q4: { placeholder: "Conte mais", prompt: 42 },
      },
    },
    ar: { questions: { q1: { prompt: "ما مدى سهولة الدفع؟" } } },
    de: "not an object",
    fr: { questions: "nope", successMessage: ["x"] },
  },
};

function parsedSurvey(raw: unknown = surveyJSON): Survey {
  const config = parseConfig(JSON.stringify({ projectId: "p", surveys: [raw] }));
  const survey = config?.surveys[0];
  if (!survey) throw new Error("survey dropped");
  return survey;
}

describe("config", () => {
  it("parses sourceLanguage and translations, dropping malformed entries and fields", () => {
    const s = parsedSurvey();
    expect(s.sourceLanguage).toBe("en");
    expect(Object.keys(s.translations ?? {}).sort()).toEqual(["ar", "fr", "pt-BR"]);
    expect(s.translations?.fr).toEqual({});
    expect(s.translations?.["pt-BR"]?.questions?.q2).toEqual({ options: { "A gift": "Um presente" } });
    expect(s.translations?.["pt-BR"]?.questions?.q4).toEqual({ placeholder: "Conte mais" });
  });

  it("loads a survey from before languages (neither field)", () => {
    const { sourceLanguage: _s, translations: _t, ...old } = surveyJSON;
    const s = parsedSurvey(old);
    expect(s.sourceLanguage).toBeNull();
    expect(s.translations).toBeNull();
    expect(localizeSurvey(s, ["pt-BR"]).survey).toBe(s);
  });

  it("keeps the survey when translations isn't an object", () => {
    const s = parsedSurvey({ ...surveyJSON, translations: "broken" });
    expect(s.translations).toBeNull();
    expect(s.questions).toHaveLength(4);
  });
});

describe("localizeSurvey", () => {
  it("overlays translated text and keeps ids and values", () => {
    const source = parsedSurvey();
    const l = localizeSurvey(source, ["pt-BR", "en-US"]);
    expect(l.language).toBe("pt-BR");
    expect(l.labels.language).toBe("pt-BR");
    const [q1, q2, q3, q4] = l.survey.questions;
    expect(q1?.prompt).toBe("Quão fácil foi finalizar a compra?");
    // A blank translation falls back to the source.
    expect(q1?.config).toEqual({ kind: "scale", min: 1, max: 7, minLabel: "Muito difícil", maxLabel: "Very easy" });
    expect(q2?.prompt).toBe("Who are the plants for?");
    expect(q2?.config).toEqual({ kind: "singleChoice", options: [{ value: "Me", label: "Me" }, { value: "A gift", label: "Um presente" }] });
    expect(q3?.config).toEqual({ kind: "emoji", options: [{ value: "sad", emoji: "😞", label: "Sad" }, { value: "happy", emoji: "😀", label: "Feliz" }] });
    expect(q4?.prompt).toBe("Anything else?");
    expect(q4?.config).toEqual({ kind: "openText", placeholder: "Conte mais", maxLength: 500 });
    expect(l.survey.successMessage).toBe("Obrigado por nos ajudar a crescer!");
    // Answers are the same whatever language was shown.
    const shape = (s: Survey) => s.questions.map((q) => ({ id: q.id, type: q.type, order: q.order, required: q.required,
      values: "options" in q.config ? q.config.options.map((o) => o.value) : null }));
    expect(shape(l.survey)).toEqual(shape(source));
    expect(l.survey.id).toBe(source.id);
    // The source survey isn't changed.
    expect(source.questions[0]?.prompt).toBe("How easy was checkout?");
  });

  it("matches a regional preference and shows the source when nothing matches", () => {
    const s = parsedSurvey();
    expect(localizeSurvey(s, ["pt-PT"]).language).toBe("pt-BR");
    const fr = localizeSurvey(s, ["fr-FR"]);
    // "fr" is there but empty: it still counts as the shown language, every field falling back.
    expect(fr.language).toBe("fr");
    expect(fr.survey.questions[0]?.prompt).toBe("How easy was checkout?");
    const ja = localizeSurvey(s, ["ja-JP"]);
    expect(ja.language).toBe("en");
    expect(ja.survey).toBe(s);
    expect(ja.labels.language).toBe("en");
  });

  it("lays Arabic out right to left, and keeps an English survey left to right on an Arabic browser", () => {
    const l = localizeSurvey(parsedSurvey(), ["ar-AE"]);
    expect(l.language).toBe("ar");
    expect(l.labels.rtl).toBe(true);
    expect(l.labels.dir).toBe("rtl");
    expect(l.labels.text("next")).toBe("التالي");
    const plain = parsedSurvey({ ...surveyJSON, translations: undefined });
    const en = localizeSurvey(plain, ["ar"]);
    expect(en.labels.dir).toBe("ltr");
    expect(en.labels.text("submit")).toBe("Submit");
  });

  it("forces no direction for a survey without languages (as before languages existed)", () => {
    const plain = parsedSurvey({ ...surveyJSON, sourceLanguage: undefined, translations: undefined });
    for (const preferred of [["ar"], ["he-IL"], ["en"], []]) {
      const l = localizeSurvey(plain, preferred);
      expect(l.language).toBeNull();
      expect(l.survey).toBe(plain);
      expect(l.labels.dir).toBeNull();
      expect(l.labels.rtl).toBe(false);
      expect(l.labels.text("submit")).toBe("Submit");
    }
    expect(surveyLabels(null).dir).toBeNull();
    expect(surveyLabels("not a tag").dir).toBeNull();
    expect(surveyLabels("he").dir).toBe("rtl");
    expect(surveyLabels("sw").dir).toBe("ltr");
  });

  it("ignores inherited keys: an option value or question id like \"constructor\" keeps its source text", () => {
    const s = parsedSurvey({
      id: "s6", name: "n", sourceLanguage: "en",
      questions: [{ id: "toString", order: 0, type: "SINGLE_CHOICE", prompt: "Pick", required: false,
        config: { options: [{ value: "constructor", label: "Build" }, { value: "x", label: "X" }] } }],
      translations: { es: { questions: {} } },
    });
    const l = localizeSurvey(s, ["es"]);
    expect(l.language).toBe("es");
    expect(l.survey.questions[0]?.prompt).toBe("Pick");
    const t = parsedSurvey({ ...s, translations: { es: { questions: { toString: { options: { x: "Equis" } } } } } });
    expect(localizeSurvey(t, ["es"]).survey.questions[0]?.config).toEqual({
      kind: "singleChoice", options: [{ value: "constructor", label: "Build" }, { value: "x", label: "Equis" }],
    });
  });

  it("gives a survey written in Spanish Spanish words", () => {
    const s = parsedSurvey({ id: "s3", name: "n", questions: [], sourceLanguage: "es" });
    const l = localizeSurvey(s, ["en-US"]);
    expect(l.language).toBe("es");
    expect(l.labels.text("submit")).toBe("Enviar");
    expect(l.labels.text("progress", { current: 1, total: 3 })).toBe("1 de 3");
  });

  it("uses English words when the source language is unknown", () => {
    const l = localizeSurvey(parsedSurvey({ id: "s4", name: "n", questions: [] }), ["de-DE"]);
    expect(l.language).toBeNull();
    expect(l.labels.text("thanks")).toBe("Thanks!");
    expect(l.labels.text("rating", { n: 2, max: 5 })).toBe("Rating 2 of 5");
  });
});

describe("thank-you default", () => {
  it("follows the shown language", () => {
    const es = surveyLabels("es");
    expect(thanksMessage(null, es.text("thanks"))).toBe("¡Gracias!");
    expect(thanksMessage("  ")).toBe("Thanks!");
    expect(thanksDurationMs(null, null, es.text("thanks"))).toBe(1450);
  });
});

// ── Client: setLocale and what's reported ─────────────────────────────────────

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

type Sent = { path: string; body: Record<string, Record<string, unknown>[]> };

describe("client languages", () => {
  let sent: Sent[];

  beforeEach(() => {
    sent = [];
    vi.stubGlobal("localStorage", memoryStorage());
    vi.stubGlobal("navigator", { language: "pt-BR", languages: ["pt-BR", "en-US"] });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        sent.push({ path: new URL(url).pathname, body: JSON.parse(init.body as string) });
        return new Response("{}", { status: 200 });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function flush(client: ReturnType<typeof createClient>): Promise<void> {
    for (let i = 0; i < 10; i++) await Promise.resolve();
    await (client as unknown as { api: ApiClient }).api.flush();
  }

  const item = (path: string, key: string) => sent.find((s) => s.path === path)?.body[key]?.[0] ?? {};

  it("uses the browser's languages, else navigator.language, unless setLocale overrides them", () => {
    const client = createClient({ apiKey: "ms_test_x", refreshOnForeground: false });
    expect(client.preferredLanguages()).toEqual(["pt-BR", "en-US"]);
    client.setLocale("ar");
    expect(client.preferredLanguages()).toEqual(["ar"]);
    client.setLocale("  ");
    expect(client.preferredLanguages()).toEqual(["pt-BR", "en-US"]);
    client.setLocale("de");
    client.setLocale(null);
    vi.stubGlobal("navigator", { language: "fr-FR" });
    expect(client.preferredLanguages()).toEqual(["fr-FR"]);
  });

  it("shows the survey in the picked language and reports it on the impression and the response", async () => {
    vi.stubGlobal("document", { documentElement: { lang: "pt_br" } });
    const client = createClient({ apiKey: "ms_test_x", appVersion: "3.2.0", refreshOnForeground: false });
    const active = client.presentInline(parsedSurvey());
    expect(active.localized.language).toBe("pt-BR");
    expect(active.localized.survey.questions[0]?.prompt).toBe("Quão fácil foi finalizar a compra?");
    expect(active.survey.questions[0]?.prompt).toBe("How easy was checkout?");
    active.shown();
    active.close({ completed: true, dismissed: false, answers: [{ questionId: "q2", value: { choice: "A gift" } }] });
    await flush(client);

    const context = { platform: "web", appVersion: "3.2.0", locale: "pt-BR", appLanguage: "pt-BR", surveyLanguage: "pt-BR" };
    expect(item("/api/sdk/impressions", "impressions").context).toEqual(context);
    const response = item("/api/sdk/responses", "responses");
    expect(response.context).toEqual(context);
    // The answer carries the option's value, not the translated label.
    expect(response.answers).toEqual([{ questionId: "q2", value: { choice: "A gift" } }]);
  });

  it("keeps the languages read when the survey appeared, and reports setLocale as the app's language", async () => {
    const client = createClient({ apiKey: "ms_test_x", refreshOnForeground: false });
    client.setLocale("ar");
    const active = client.presentInline(parsedSurvey());
    expect(active.localized.language).toBe("ar");
    expect(active.localized.labels.dir).toBe("rtl");
    client.setLocale("pt-BR"); // too late for this showing
    active.shown();
    active.close({ completed: false, dismissed: true, answers: [] });
    await flush(client);
    const contexts = sent.filter((s) => s.path === "/api/sdk/impressions").flatMap((s) => s.body.impressions ?? []).map((i) => i.context);
    expect(contexts.length).toBeGreaterThan(0);
    for (const c of contexts) expect(c).toEqual({ platform: "web", locale: "ar", appLanguage: "ar", surveyLanguage: "ar" });
  });

  it("leaves surveyLanguage and appLanguage out when unknown", async () => {
    const client = createClient({ apiKey: "ms_test_x", refreshOnForeground: false });
    const active = client.presentInline(parsedSurvey({ id: "s5", name: "n", questions: [] }));
    active.shown();
    await flush(client);
    const context = item("/api/sdk/impressions", "impressions").context as Record<string, unknown>;
    expect(context).toEqual({ platform: "web", locale: "pt-BR" });
    expect("surveyLanguage" in context).toBe(false);
    expect("appLanguage" in context).toBe(false);
  });
});
