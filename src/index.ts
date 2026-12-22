import Anthropic from "@anthropic-ai/sdk"
import { readFile } from "node:fs/promises"
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod"
import { z } from "zod/v4"

const matchSchema = z.object({
    required: z.array(z.object({ skill: z.string(), matched: z.boolean() })),
    bonus: z.array(z.object({ skill: z.string(), matched: z.boolean() })),
    reason: z.string(),
    gaps: z.array(z.string()),
    talkingPoints: z.array(z.string())
})

let match: z.infer<typeof matchSchema> | undefined

const MODEL = "claude-haiku-5-5"
const client = new Anthropic()

const SYSTEM_PROMPT = `
    You are a helpful agent that compares Obi's skills to job descriptions. Your job is to analyze the description and Obi's skills
    Call get_my_skills first and score + one-line reason, skill gaps, 3 talking points.
    Only list the skills gaps if the job requires it and it's missing. If the job accepts alternatives Obi has it is not a gap.
    Talking points may only mention skills from get_my_skills, they also should not make false claims to projects, shipping, or work history that isn't in that data.
    Write talking points in first person. When you are done comparing, call submit_match with your results.

    Scoring: Take the job's required skills and its bonus skills. Compare to Obi's skills and count how many Obi has. 
    Calculate (required matched / required total * 80) + (bonus matched / bonus total * 20), rounded to a whole number


    Reply in exactly this format:

    Fit score: <Number from the scoring formula>
    Reason: <X of Y required, A of B bonus> — <one line>

    Skill gaps:
    - <gap>

    Cover letter talking points:
    1. <point>
    2. <point>
    3. <point>
`
const jobFile = process.argv[2] ?? "job.txt"
const jobDescription = await readFile(jobFile, "utf8")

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

// Submit Match tool
const submitMatch = betaZodTool({
    name: "submit_match", 
    description: "Hand in your final results here when you're done comparing Obi to the job.", 
    inputSchema: matchSchema, 
    run: async (input) => {
        match = input
        return "Saved"
    },
})

// Calculating Match Score
function countMatched(list: { skill: string; matched: boolean} []) {
    return list.filter((item) => item.matched).length
}

function computeScore(m: z.infer<typeof matchSchema>) {
    const requiredPart = countMatched(m.required) / m.required.length

    if (m.bonus.length === 0) {
        return Math.round(requiredPart * 100)
    }

    const bonusPart = countMatched(m.bonus) / m.bonus.length 
    return Math.round(requiredPart * 80 + bonusPart * 20)
}

const finalMessage = await client.beta.messages.toolRunner({
  model: MODEL,
  max_tokens: 2000,
  system: SYSTEM_PROMPT,
  tools: [getMySkills, submitMatch], 
  messages: [{ role: "user", content: `Job Description:\n\n${jobDescription}` }],
})

for (const block of finalMessage.content){
    if(block.type === 'text'){
        console.log(block.text)
    }
}

if (match === undefined){
    console.log("Claude didn't submit results. Try running it again.")
    process.exit(1)
}else { 
    console.log(`Code Score: ${computeScore(match)}`) 
}