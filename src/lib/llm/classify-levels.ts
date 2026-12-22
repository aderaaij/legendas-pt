/**
 * Fourth LLM consumer: give phrases a CEFR level. A short, mechanical
 * classification, so it runs on the cheap bulk-extraction model and needs only
 * the phrases, not the subtitle. Pure: no DB, no Next.
 */
import { generateObject } from "ai";
import { z } from "zod";
import { LANGUAGES, type TargetLanguage } from "@/lib/i18n/languages";
import { CEFR_LEVELS } from "@/lib/phrase-levels/cefr";
import type { LevelAnswer } from "@/lib/phrase-levels/batches";
import { getModel, providerOptionsFor, resolveSelection } from "./providers";
import { DEFAULT_MODELS, isProvider, type LlmSelection, type Provider } from "./types";

/**
 * Provider: `LEVELS_LLM_PROVIDER` → `LLM_PROVIDER` → openai. Model:
 * `LEVELS_LLM_MODEL` → that provider's default extraction model (with its default
 * effort). `LLM_MODEL` is not used, as with essentials: raising the extraction
 * model shouldn't raise the cost of this step.
 */
export function resolveLevelsSelection(): LlmSelection {
  const provider =
    process.env.LEVELS_LLM_PROVIDER || process.env.LLM_PROVIDER || "openai";
  const model =
    process.env.LEVELS_LLM_MODEL ||
    (isProvider(provider) ? DEFAULT_MODELS[provider] : undefined);
  // Validates the provider (throws UnknownProviderError) and adds the effort.
  return resolveSelection({ provider: provider as Provider, model });
}

export const levelsSchema = z.object({
  levels: z.array(
    z.object({
      id: z.number().describe("The number of the phrase"),
      level: z.enum(CEFR_LEVELS).describe("The phrase's CEFR level"),
    })
  ),
});

export interface PhraseToLevel {
  phrase: string;
  translation: string;
}

function buildPrompt(phrases: PhraseToLevel[], language: TargetLanguage): string {
  const { englishName } = LANGUAGES[language];
  const list = phrases
    .map((p, i) => `${i + 1}. ${p.phrase} — ${p.translation}`)
    .join("\n");
  return `Below are numbered phrases in ${englishName}, taken from TV subtitles, each with an English translation. Give every phrase a CEFR level: the lowest level at which a learner of ${englishName} would be expected to understand it.

Judge the phrase by its hardest part (vocabulary, grammar or idiom), not by its length:
- A1: basic everyday words, present tense, set greetings and courtesy phrases
- A2: common everyday vocabulary, simple past and near future, simple requests
- B1: less common everyday vocabulary, common subjunctive and conditional forms, frequent colloquial expressions
- B2: abstract or specific vocabulary, complex sentences, idioms whose meaning can't be guessed word by word
- C1: rare or strongly figurative idioms, regional slang, formal or literary register
- C2: archaic, highly specialised or very subtle expressions that even advanced learners miss

A short phrase can be hard (a slang word) and a long one easy. Words that look like English don't make an otherwise difficult phrase easy. Use the whole scale where the phrases call for it.

Return exactly one entry per phrase, using its number as the id.

Phrases:
${list}`;
}

/**
 * Classify one batch of phrases. Answers carry the 1-based number of the phrase
 * in `phrases`; map them back with `groupAnswers`. Throws on provider errors and
 * on output that doesn't match the schema, like the other consumers.
 */
export async function classifyLevels(
  phrases: PhraseToLevel[],
  language: TargetLanguage
): Promise<LevelAnswer[]> {
  const resolved = resolveLevelsSelection();
  const { object } = await generateObject({
    model: getModel(resolved),
    schema: levelsSchema,
    system: `You are an experienced ${LANGUAGES[language].englishName} teacher who grades learning material by CEFR level.`,
    prompt: buildPrompt(phrases, language),
    maxOutputTokens: 8000,
    providerOptions: providerOptionsFor(resolved),
  });
  return object.levels;
}
