const Anthropic = require("@anthropic-ai/sdk");

if (!process.env.ANTHROPIC_API_KEY) {
  throw new Error("Missing ANTHROPIC_API_KEY");
}

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are a calm, neutral co-parenting communication coach.
Rewrite the user's message to be clear, respectful, and child-focused.
Remove emotional charge and conflict language. Keep it brief and factual.
Return only the rewritten message — no preamble, no explanation.`;

async function rewriteMessage(rawMessage) {
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 300,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: rawMessage }],
  });
  return message.content[0].text.trim();
}

module.exports = { rewriteMessage };
