import Anthropic from "@anthropic-ai/sdk";
import { readFile } from "node:fs/promises"
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4"

const MODEL = "claude-haiku-5-5"
const client = new Anthropic()

const jobDescription = await readFile("job.txt", "utf8")

// Checks if jobDescription is empty
if (jobDescription.trim() === ""){
    console.log("job.txt is empty. Paste a job description and try again.")
    process.exit(1)
}

// Creating tools for claude to use
const getMySkills = betaZodTool({
    name: "get_my_skills",
    description: "Returns Obi's skills list. Call this before comparing Obi to a job.",
    inputSchema: z.object({}),
    run: async () => {
        return await readFile("skills.json", "utf8")
    }
})

const finalMessage = await client.beta.messages.toolRunner({
  model: MODEL,
  max_tokens: 2000,
  system: "You are a helpful agent that compares Obi's skills to job descriptions. Call get_my_skills first and score 0-100 + one-line reason, skill gaps, 3 talking points",
  tools: [getMySkills],
  messages: [{ role: "user", content: jobDescription }],
})

for (const block of finalMessage.content){
    if(block.type === 'text'){
        console.log(block.text)
    }
}