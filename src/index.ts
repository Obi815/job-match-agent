import { readFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";

// Change this one line to switch models (e.g. "claude-sonnet-5-5").
const MODEL = "claude-haiku-5-5";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

const getMySkills = betaZodTool({
  name: "get_my_skills",
  description: "Returns the list of skills the candidate has.",
  inputSchema: z.object({}),
  run: async () => readFile(new URL("../skills.json", import.meta.url), "utf8"),
});

const SYSTEM_PROMPT = `You are a career fit assistant. Compare the candidate's skills (call the get_my_skills tool to get them) against the job description the user sends.

Reply in exactly this format:

Fit score: <number from 0 to 100>
Reason: <one line>

Skill gaps:
- <gap>

Cover letter talking points:
1. <point>
2. <point>
3. <point>`;

async function readJobText(): Promise<string> {
  try {
    return (await readFile(new URL("../job.txt", import.meta.url), "utf8")).trim();
  } catch {
    throw new Error("Could not read job.txt. Create it and paste a job description into it.");
  }
}

const jobText = await readJobText();
if (!jobText) {
  console.error("job.txt is empty. Paste a job description into it first.");
  process.exit(1);
}

try {
  const runner = client.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    tools: [getMySkills],
    messages: [{ role: "user", content: `Job description:\n\n${jobText}` }],
  });

  const finalMessage = await runner.runUntilDone();
  const text = finalMessage.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("\n");

  console.log(text);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
