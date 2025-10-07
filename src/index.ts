import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import 'dotenv/config';
import OpenAI from 'openai';
import { generateOutreachEmail, inferCompanyDetails } from './email_generation.ts';

export type OutreachParams = {
	ceoName: string;
	companyName: string;
	companyDescription: string;
	emailTone: 'direct' | 'warm';
};

async function main(): Promise<void> {
	if (!process.env.OPENAI_API_KEY) throw new Error('Please set the OPENAI_API_KEY environment variable');
	const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
	const outreachParams = await gatherInputFromCLI();
	console.log("Inferring company details...");
	const companyDetails = await inferCompanyDetails(openai, outreachParams);
	console.log("Generating email...");
	const generatedEmail = await generateOutreachEmail(openai, outreachParams, companyDetails);
	console.log("--- Generated Email ---");
	console.log(generatedEmail);
}

async function gatherInputFromCLI(): Promise<OutreachParams> {
	const rl = readline.createInterface({ input, output });
	console.log('Please specify the following details to generate your outreach email');
	const ceoName = await rl.question('CEO name: ');
	const companyName = await rl.question('Company name: ');
	const companyDescription = await rl.question('Brief description of the company: ');
	let emailTone: OutreachParams['emailTone'] | undefined;
	while (!emailTone) {
		const toneInput = await rl.question('Email tone (direct/warm): ');
		if (toneInput === 'direct' || toneInput === 'warm') emailTone = toneInput;
	}

	rl.close();
	return { ceoName, companyName, companyDescription, emailTone };
}

main()