import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { type OutreachParams } from './index.ts';
import exampleEmailsData from './example_data/example_emails.json' with { type: 'json' };
import exampleCompaniesData from './example_data/example_companies.json' with { type: 'json' };
import { z } from 'zod';

const MODEL_NAME = 'gpt-5-mini-2025-08-07';
const COMPANY_NAME = 'Everyday Capital';
const DEBUG_MODE = false;

export const InferredCompanyDetails = z.object({
	industry: z.string(),
	isSoftware: z.boolean(),
	isHighlyRegulated: z.boolean(),
});
export type CompanyDetails = z.infer<typeof InferredCompanyDetails>;

const EMAIL_WRITING_DEV_PROMPT = (() => {
	const fewShotExamples = exampleEmailsData
		.map((example, index) => {
			const userPrompt = generateEmailPrompt(
				example.input.companyDetails as OutreachParams,
				example.input.industryDetails,
			);
			return [
				`<example id="${index}">`,
				'<input>',
				userPrompt,
				'</input>',
				'<output>',
				example.modelResponse,
				'</output>',
				'</example>',
			].join('\n');
		})
		.join('\n\n');

	return `# Task
Write professional, concise outreach emails from ${COMPANY_NAME}, a private equity firm looking seeking to potentially acquire companies. 

# Style
- Do not use double hyphens ("—").
- Do not start any sentence with "Furthermore" or "Additionally".
- Do not use the word "fantastic"
- Emails must be written in first person, and be signed off as ${COMPANY_NAME}.
- Be sure to use the correct tone as specified by the user

# Examples
${fewShotExamples}
`;
})();
if (DEBUG_MODE) console.debug('Email writing developer prompt:', EMAIL_WRITING_DEV_PROMPT);

const INFER_COMPANY_DETAILS_PROMPT = (() => {
	const fewShotExamples = exampleCompaniesData
		.map((example, index) => {
			const { industry, isSoftware, isHighlyRegulated } = example.details;
			return [
				`<example id="${index}">`,
				`<input>${example.description}</input>`,
				`<output>`,
				JSON.stringify({ industry, isSoftware, isHighlyRegulated }),
				`</output>`,
				`</example>`,
			].join('\n');
		})
		.join('\n\n');

	return `# Task
Given brief company descriptions, output the following details in json format:
- Primary industry
- Whether it is a software company
- Whether it operates in a highly regulated industry

# Examples
${fewShotExamples}`;
})();
if (DEBUG_MODE) console.debug('Company details inference developer prompt:', INFER_COMPANY_DETAILS_PROMPT);

function generateEmailPrompt(params: OutreachParams, companyDetails: CompanyDetails): string {
	const promptLines = [
		`Write an outreach email in a ${params.emailTone} tone to the CEO of "${params.companyName}", ${params.ceoName}.`,
		`The company is described as follows: "${params.companyDescription}"`,
		`The company operates in the ${companyDetails.industry} industry.`,
		`The email should include the CEO's name, the company name, and a commentary about why the company's industry is existing to invest in.`
	];

	if (companyDetails.isSoftware) {
		promptLines.push(
			`Because ${params.companyName} is a software company, mention the line "We have a long history of investing in software businesses in Australia and New Zealand."`,
			'Also please use technical language where appropriate.',
		);
	}

	if (companyDetails.isHighlyRegulated) {
		promptLines.push(
			`Because ${params.companyName} operates in a highly regulated industry, mention that ${COMPANY_NAME} has experience investing in, and helping businesses that operate in regulated industries.`,
		);
	}

	promptLines.push('Finally, the email should express an interest to meet up.');

	return promptLines.join(' ');
}

export async function generateOutreachEmail(openai: OpenAI, params: OutreachParams, companyDetails: CompanyDetails): Promise<String> {
	const prompt = generateEmailPrompt(params, companyDetails);
	if (DEBUG_MODE) console.debug('Email generation prompt:', prompt);
	let additionalInstructions = '';

	for (let attempt = 0; attempt < 2; attempt++) {
		let response = await openai.responses.create({
			model: MODEL_NAME,
			input: [
				{ role: 'developer', content: EMAIL_WRITING_DEV_PROMPT },
				{ role: 'user', content: prompt + additionalInstructions },
			],
		});
		const output = response.output_text;

		const doubleHyphenRegex = /--/;
		const forbiddenWordRegex = /\bfantastic\b/i;
		const forbiddenStartRegex = /\b(Furthermore|Additionally)\b/; // Case sensitive (to match start of sentence)

		if (doubleHyphenRegex.test(output) || forbiddenWordRegex.test(output) || forbiddenStartRegex.test(output)) {
			additionalInstructions = '\n\nPlease ensure the email follows the style guidelines.';
			if (DEBUG_MODE) console.debug('Regenerating email due to style guideline violation...');
		} else {
			return output;
		}
	}
	throw new Error('Failed to generate an email that adheres to the style guidelines after multiple attempts.');
}


export async function inferCompanyDetails(openai: OpenAI, params: OutreachParams): Promise<CompanyDetails> {
	const response = await openai.responses.parse({
		model: MODEL_NAME,
		input: [
			{ role: 'developer', content: INFER_COMPANY_DETAILS_PROMPT },
			{ role: 'user', content: params.companyDescription },
		],
		text: {
			format: zodTextFormat(InferredCompanyDetails, 'companyDetails'),
		},
	});

	const parsedDetails = response.output_parsed;
	if (!parsedDetails) {
		throw new Error('Failed to infer company details from the model response.');
	}
	if (DEBUG_MODE) console.debug('Inferred company details:', parsedDetails);
	return parsedDetails;
}
