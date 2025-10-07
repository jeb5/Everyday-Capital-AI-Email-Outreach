# Everyday Capital AI Outreach tool

Requires Node.js 23.6+ (for native Typescript stripping)
Requires an OpenAI API key. Set the `OPENAI_API_KEY` environment variable, or create a `.env` file in the project root of the form `OPENAI_API_KEY=your_api_key_here`.

```bash
# Install dependencies
npm install
```

```bash
# Run the tool
npm start
```

At the moment, the tool simply generates outreach emails, but does not send them.

The "gpt-5-mini-2025-08-07" model is used by default. You can change this in `src/email_generation.ts`.

The tool uses few-shot prompting in the developer prompts to help guide the model to produce better results. The example data used is located in `src/example_data/`. No attempt at sanitization to protect against prompt injection has been made, as I'm assuming this tool is only used internally by the client.
