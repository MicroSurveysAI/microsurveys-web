//
// localize.ts
//
// Which language a survey is shown in, its text in that language, and the card's own words to
// match (API-CONTRACT §Languages). Resolved once per showing and used for everything about it: the
// text, the card's words, its direction, the thank-you, and `surveyLanguage` on the impression and
// the response.
//

import { matchLanguage, normalizeLanguage } from "./locale";
import { isRtlLanguage, labelLanguage, surveyString } from "./strings";
import type { SHIPPED_LANGUAGES, SurveyStringKey } from "./strings";
import type { Question, QuestionConfig, Survey, SurveyTranslation } from "./types";

/** The card's own words (buttons, screen-reader labels, defaults) and direction in one language. */
export interface SurveyLabels {
  /** One of the shipped languages (`SHIPPED_LANGUAGES`). */
  language: (typeof SHIPPED_LANGUAGES)[number];
  /** Arabic and Hebrew lay the card out right to left. */
  rtl: boolean;
  /** The card's `dir` attribute: `"rtl"` for Arabic and Hebrew, `"ltr"` for any other known language,
   *  `null` when the language isn't known (a survey with no `sourceLanguage` and no translation
   *  shown). `null` sets no direction, so the card follows the page's, as before languages existed. */
  dir: "rtl" | "ltr" | null;
  /** A built-in word, with `{placeholders}` filled in. */
  text(key: SurveyStringKey, vars?: Record<string, string | number>): string;
}

/** The card's words for a survey shown in `shown`: the closest shipped language, English if none fits.
 *  An unknown `shown` (null, or not a language tag) gives English words and no forced direction. */
export function surveyLabels(shown: string | null | undefined): SurveyLabels {
  const language = labelLanguage(shown);
  // From the shown language, not the words' language: Persian text gets a right-to-left card
  // with English buttons.
  const rtl = isRtlLanguage(shown);
  const dir = normalizeLanguage(shown) === null ? null : rtl ? "rtl" : "ltr";
  return { language, rtl, dir, text: (key, vars) => surveyString(language, key, vars) };
}

/** A survey ready to show to one user. */
export interface LocalizedSurvey {
  /** The survey with translated text over the source. Question ids and option values are
   *  unchanged, so answers are the same whatever language was shown. */
  survey: Survey;
  /** The language the text is shown in: a translation, or the survey's `sourceLanguage` (null when
   *  that isn't known and nothing matched). */
  language: string | null;
  labels: SurveyLabels;
}

/** The languages a survey can be shown in: its source first, then its translations (sorted). */
export function availableLanguages(survey: Survey): string[] {
  const out = survey.sourceLanguage ? [survey.sourceLanguage] : [];
  return out.concat(Object.keys(survey.translations ?? {}).sort());
}

/** `survey` for a user whose languages are `preferred` (most preferred first). */
export function localizeSurvey(survey: Survey, preferred: readonly string[]): LocalizedSurvey {
  const source = survey.sourceLanguage ?? null;
  const picked = matchLanguage(preferred, availableLanguages(survey));
  const language = picked ?? source;
  const labels = surveyLabels(language);
  const translation = picked && picked !== source ? survey.translations?.[picked] : undefined;
  if (!translation) return { survey, language, labels };
  return { survey: applyTranslation(survey, translation), language: picked, labels };
}

/** Translated text when there is some, else the source. */
function pick(translated: unknown, source: string): string;
function pick(translated: unknown, source: string | undefined): string | undefined;
function pick(translated: unknown, source: string | undefined): string | undefined {
  return typeof translated === "string" && translated.trim() ? translated : source;
}

/** The translated label for an option value; own keys only, so a value such as "constructor"
 *  never picks up an inherited property. */
function optionLabel(options: Record<string, string> | undefined, value: string): string | undefined {
  return options && Object.prototype.hasOwnProperty.call(options, value) ? options[value] : undefined;
}

function applyTranslation(survey: Survey, t: SurveyTranslation): Survey {
  const questions = survey.questions.map((q): Question => {
    const qt = t.questions && Object.prototype.hasOwnProperty.call(t.questions, q.id) ? t.questions[q.id] : undefined;
    if (!qt) return q;
    let config: QuestionConfig = q.config;
    switch (q.config.kind) {
      case "scale":
        config = { ...q.config, minLabel: pick(qt.minLabel, q.config.minLabel), maxLabel: pick(qt.maxLabel, q.config.maxLabel) };
        break;
      case "emoji":
        config = { ...q.config, options: q.config.options.map((o) => ({ ...o, label: pick(optionLabel(qt.options, o.value), o.label) })) };
        break;
      case "singleChoice":
        config = { ...q.config, options: q.config.options.map((o) => ({ ...o, label: pick(optionLabel(qt.options, o.value), o.label) })) };
        break;
      case "openText":
        config = { ...q.config, placeholder: pick(qt.placeholder, q.config.placeholder) };
        break;
    }
    return { ...q, prompt: pick(qt.prompt, q.prompt), config };
  });
  return { ...survey, questions, successMessage: pick(t.successMessage, survey.successMessage ?? undefined) ?? null };
}
