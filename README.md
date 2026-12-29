# job-match-agent

A command-line AI agent that compares a job post to my skills. It gives a fit score, my real skill gaps, and three cover letter talking points based on evidence from my own projects.

Built in TypeScript with the Claude API tool runner.

---

## Why I built this

Job searching means reading a lot of posts and trying to figure out which ones actually fit my skills. This tool checks a job post against my real experience and tells me how well I fit, what I'm missing, and what to highlight in a cover letter, so I can decide quickly where to apply. I built it to learn how to code with AI, and specifically how to build an agent that uses tools, because I believe that skill will be valuable for my future.

---

## Example

```bash
npm start
```

```
Fit score: 100
Reason: 4 of 4 required, 3 of 3 bonus - Obi matches all four required skills and all three nice-to-have skills, with evidence from several projects.

Skill gaps:
- None

Talking points
• I wrote job-match-agent by hand in TypeScript and run it on Node 24, reading files with fs/promises and taking CLI arguments with process.argv.
• I used Express for the server in Song of the Day, where I also stored user inputs in MongoDB.
• I built a tool-calling agent with the Anthropic SDK and Zod validation, and I manage my code with Git and GitHub.
```

*(This uses the fictional sample in `examples/sample-job.txt`.)*

---

## How it works

**The model judges, the code computes.**

1. **Read the job post** from a file (`examples/sample-job.txt` by default, or any file you pass in).
2. **Claude calls `get_my_skills`**, a tool that returns `skills.json`. Each skill comes with evidence of where I used it.
3. **Claude splits the job into required and bonus skills** and marks each one matched or not matched. A skill only counts as matched if my skills file has evidence for it.
4. **Claude hands in its results through `submit_match`**, a tool whose input is a Zod schema, so the result must be structured data rather than free text.
5. **My TypeScript code calculates the score** from that data:
   - `required matched ÷ required total × 80` + `bonus matched ÷ bonus total × 20`
   - If a job lists no bonus skills, required skills count for the full 100 (this avoids dividing by zero)
6. **My code prints the report.** The score never comes from the model's own text.

### Why this design
Early versions asked Claude to write the whole report, score included. Testing showed three problems:
- The **score swung by 16 points** on the same input.
- The **counts contradicted the reasoning** (e.g., "covers Node.js and SQL" but "0 of 6 required").
- The model **misreported its own results**: once it claimed a submitted score that didn't exist.

Moving the math into code made scores repeatable and checkable by hand. Because every required and bonus skill appears separately, I can also question any single judgment instead of trusting one number.

---

## Testing

I tested with three real job posts (kept out of this repo), and I wrote down my expected ranking before each run.

| Post | Model did the math | Code does the math | + Evidence-based skills |
|---|---|---|---|
| Strong fit (junior Node/TypeScript backend) | 32 | 36 | 44 |
| Stretch (junior full stack with AWS/Docker/Terraform) | 0 | 22 | 36 |
| Poor fit (senior iOS/Swift) | 15 | 0 | 7 |

- **Model did the math:** the ranking was wrong (the poor fit beat the stretch).
- **Code does the math:** the ranking was correct (strong > stretch > poor).
- **Evidence-based skills:** the ranking stayed correct, and talking points now cite real projects instead of inflated claims like "built and shipped."

I checked every score by hand against its counts.

---

## Setup

**Requirements:** Node.js 24+ (it runs TypeScript directly, with no build step) and access to the Claude API.

```bash
git clone https://github.com/Obi815/job-match-agent.git
cd job-match-agent
npm install
```

**Sign in to the Claude API** (one of these):
- `ant auth login` with the Anthropic `ant` CLI, or
- create `.env.local` containing `ANTHROPIC_API_KEY=your-key` (it's already in `.gitignore`)

**Run it:**
```bash
npm start                          # uses examples/sample-job.txt
npm start -- path/to/job-post.txt  # any job post saved as a text file
```

**Use your own skills:** edit `skills.json`. Give every skill a one-line `evidence` describing where you used it. Skills without evidence won't count as matches.

---

## Tech stack

- **TypeScript** on **Node.js 24** (type stripping, no build step)
- **Anthropic TypeScript SDK**: `client.beta.messages.toolRunner()` with two custom tools made with `betaZodTool`
- **Zod** to validate the model's structured output
- **Model:** `claude-haiku-5-5` (a single `MODEL` constant, easy to switch)

---

## Known limitations

- **Borderline judgments vary between runs.** For example, whether having *called* a REST API counts toward *building* one. The math is deterministic; the model's judgments aren't.
- **Granularity varies.** The model may split one job into 9 or 11 requirements, which moves the score.
- **The score measures coverage of listed requirements**, not overall fit. Junior posts often list many specific tools, so an honest score can look low.

---

## Future ideas

- **Interview mode (augmentation):** Claude asks me about past projects to find transferable experience my skills list misses.
- **Job-board agent (agency):** check new posts each morning, score them, and flag strong matches.
- **Weighted scoring:** count core skills more than specific tools, and decide what score means "worth applying."
- **Automated tests** for `computeScore()`, including the zero-bonus and zero-required cases.

---

## How I built it

Claude Code scaffolded the first version. I reviewed its plan before approving, then kept its working code as an answer key and **rewrote the core myself**, piece by piece: reading the file, the empty-file guard, the tools, the tool runner, and the output. Later changes (the structured result, the score in code, evidence-based skills) I wrote by hand, testing after each change.
