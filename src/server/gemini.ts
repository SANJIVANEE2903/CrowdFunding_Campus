import { GoogleGenAI } from '@google/genai';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function improveCampaignDescription(input: {
  title: string;
  category: string;
  shortDescription: string;
  detailedStory: string;
  reasonForFundraising: string;
}): Promise<{
  improvedShortDescription: string;
  improvedStory: string;
  claritySuggestions: string[];
}> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'AI writing assistant is not configured. Please check GEMINI_API_KEY in Settings > Secrets.',
    );
  }

  const prompt = `You are an editorial writing coach for CampusCause, a transparent student crowdfunding platform.
Help the student refine their campaign copy so donors clearly understand the educational goal, technical or academic merit, and how funds will be used.
Do NOT invent fake credentials, institutions, or financial claims. Preserve all facts provided by the student.

Campaign Title: ${input.title}
Category: ${input.category}
Current Short Summary: ${input.shortDescription}
Current Story: ${input.detailedStory}
Reason for Fundraising: ${input.reasonForFundraising}

Return structured JSON with:
- improvedShortDescription (concise 1-2 sentence summary, max 220 chars)
- improvedStory (well-structured, human, authentic multi-paragraph narrative)
- claritySuggestions (3 short actionable suggestions on what evidence or milestones would reassure donors)`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are a careful editorial coach. Never fabricate facts or approve campaigns. Return valid JSON only.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          improvedShortDescription: { type: 'string' },
          improvedStory: { type: 'string' },
          claritySuggestions: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['improvedShortDescription', 'improvedStory', 'claritySuggestions'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('AI assistant returned an empty response.');
  }
  return JSON.parse(raw) as {
    improvedShortDescription: string;
    improvedStory: string;
    claritySuggestions: string[];
  };
}

export async function recommendCampaignsWithAI(params: {
  interestQuery: string;
  campaigns: Array<{
    id: number;
    title: string;
    categoryName: string;
    shortDescription: string;
    institutionName: string;
    raisedAmountInr: number;
    targetAmountInr: number;
  }>;
}): Promise<Array<{ campaignId: number; reason: string }>> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'AI recommendation assistant is not configured. Please check GEMINI_API_KEY in Settings > Secrets.',
    );
  }

  const catalog = params.campaigns
    .map(
      (c) =>
        `ID ${c.id}: "${c.title}" (${c.categoryName}, ${c.institutionName}) — ${c.shortDescription} [Raised ₹${c.raisedAmountInr} of ₹${c.targetAmountInr}]`,
    )
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Donor interest: "${params.interestQuery}"\n\nAvailable verified campaigns:\n${catalog}\n\nSelect up to 3 most relevant campaign IDs and give a 1-sentence reason for each.`,
    system_instruction:
      'Match donor interests strictly to the listed campaigns by ID. Return JSON only.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                campaignId: { type: 'integer' },
                reason: { type: 'string' },
              },
              required: ['campaignId', 'reason'],
            },
          },
        },
        required: ['recommendations'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) return [];
  const parsed = JSON.parse(raw) as {
    recommendations: Array<{ campaignId: number; reason: string }>;
  };
  return parsed.recommendations || [];
}
