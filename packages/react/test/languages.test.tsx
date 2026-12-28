import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { localizeSurvey, parseConfig } from "@microsurveysai/web-core";
import type { Survey } from "@microsurveysai/web-core";
import { SurveyCard } from "../src/SurveyCard";

// The card's words and direction follow the language the survey is shown in.

const config = parseConfig(
  JSON.stringify({
    projectId: "p",
    surveys: [
      {
        id: "s1",
        name: "Checkout",
        sourceLanguage: "en",
        questions: [
          { id: "q1", order: 0, type: "CSAT_STAR", prompt: "How was delivery?", required: true, config: { count: 5 } },
          { id: "q2", order: 1, type: "THUMBS", prompt: "Would you order again?", required: false, config: {} },
        ],
        translations: {
          ar: { questions: { q1: { prompt: "كيف كان التوصيل؟" } } },
          "pt-BR": { questions: { q1: { prompt: "Como foi a entrega?" } } },
        },
      },
    ],
  }),
);
const survey = config!.surveys[0] as Survey;

function render(preferred: string[]): string {
  const l = localizeSurvey(survey, preferred);
  return renderToStaticMarkup(createElement(SurveyCard, { survey: l.survey, labels: l.labels, language: l.language, onClose: () => {} }));
}

describe("SurveyCard languages", () => {
  it("lays Arabic out right to left with Arabic words", () => {
    const html = render(["ar-AE"]);
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('lang="ar"');
    expect(html).toContain("كيف كان التوصيل؟");
    expect(html).toContain("التالي"); // Next
    expect(html).toContain("1 من 2"); // 1 of 2
    expect(html).not.toContain(">Next<");
  });

  it("uses the shown language for the button, progress and screen-reader labels", () => {
    const html = render(["pt-BR"]);
    expect(html).toContain('dir="ltr"');
    expect(html).toContain("Como foi a entrega?");
    expect(html).toContain(">Próxima<");
    expect(html).toContain("1 de 2");
    expect(html).toContain('aria-label="Fechar pesquisa"');
    expect(html).toContain('aria-label="Nota 3 de 5"');
  });

  it("forces left to right for an English survey on a Hebrew browser it has no translation for", () => {
    const plain = { ...survey, translations: null };
    const l = localizeSurvey(plain, ["he-IL"]);
    const html = renderToStaticMarkup(createElement(SurveyCard, { survey: l.survey, labels: l.labels, language: l.language, onClose: () => {} }));
    expect(html).toContain('dir="ltr"');
    expect(html).toContain(">Next<");
    expect(html).toContain('aria-label="Rating 1 of 5"');
  });

  it("defaults to English words and sets no direction without labels", () => {
    const html = renderToStaticMarkup(createElement(SurveyCard, { survey, onClose: () => {} }));
    expect(html).not.toContain("dir=");
    expect(html).toContain(">Next<");
    expect(html).toContain("1 of 2");
  });

  it("sets no direction for a survey without languages, so it follows the page as before", () => {
    const plain = { ...survey, sourceLanguage: undefined, translations: undefined };
    for (const preferred of [["he-IL"], ["en-US"], []]) {
      const l = localizeSurvey(plain, preferred);
      expect(l.language).toBeNull();
      expect(l.labels.dir).toBeNull();
      const html = renderToStaticMarkup(createElement(SurveyCard, { survey: l.survey, labels: l.labels, language: l.language, onClose: () => {} }));
      expect(html).not.toContain("dir=");
      expect(html).not.toContain("lang=");
      expect(html).toContain(">Next<");
    }
  });
});
