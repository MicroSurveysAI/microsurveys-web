//
// @microsurveysai/web-core
//
// Framework-agnostic browser runtime for MicroSurveys. Feed it events + identity
// and it decides, on-device, when a survey is eligible and emits it for a UI
// layer (e.g. @microsurveysai/react) to render. A faithful port of the iOS SDK
// runtime; the wire contract is docs/API-CONTRACT.md.
//

export { createClient, MicroSurveysClient } from "./client";
export type { CreateClientOptions, ActiveSurvey } from "./client";

// Pure helpers exposed for testing + advanced use.
export { fnv1a32, inSample, matches, audienceMatches, eventMatchesStep, stringify } from "./sampling";
export { advance, windowExpired } from "./triggerSequencer";
export { TriggerEngine, passesFrequency } from "./triggerEngine";
export type { TriggerEngineOptions } from "./triggerEngine";
export type { PendingEvent } from "./apiClient";
export { ConfigStore, TriggerStateStore } from "./persistence";
export { IdentityStore } from "./identity";
export { EventCounter } from "./eventCounter";
export type { EventCount } from "./eventCounter";
export { SDK_VERSION } from "./version";
export { debugKey } from "./debug";
export type { DebugEntry } from "./debug";
export type { Decision, DecisionReason } from "./triggerEngine";
export { parseConfig, endUserIdOf, newTriggerRecord, newUserTriggerState } from "./types";
export { thanksDurationMs, thanksMessage, DEFAULT_SUCCESS_MESSAGE } from "./thanks";
export { localizeSurvey, surveyLabels, availableLanguages } from "./localize";
export type { LocalizedSurvey, SurveyLabels } from "./localize";
export { normalizeLanguage, matchLanguage } from "./locale";
export { SHIPPED_LANGUAGES, RTL_LANGUAGES, SURVEY_STRINGS, labelLanguage, surveyString, isRtlLanguage } from "./strings";
export type { SurveyStringKey } from "./strings";

export type {
  Json,
  JsonObject,
  QuestionType,
  QuestionConfig,
  EmojiOption,
  ChoiceOption,
  Question,
  TriggerType,
  TriggerStep,
  Trigger,
  Survey,
  SurveyTranslation,
  QuestionTranslation,
  SuccessPace,
  SDKConfig,
  ProjectTheme,
  WebPlacement,
  DeviceContext,
  Identity,
  AnswerValue,
  SurveyAnswer,
  SurveyResult,
  TriggerRecord,
  SurveyRecord,
  UserTriggerState,
} from "./types";
