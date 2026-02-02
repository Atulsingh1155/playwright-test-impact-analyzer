#!/usr/bin/env node

import { program } from 'commander';
import { analyzeCommitImpact } from './analyzer';

program
  .name('test-impact')
  .description('Analyze the impact of commits on Playwright tests')
  .version('1.0.0')
  .option('-c, --commit <sha>', 'Commit SHA to analyze')
  .option('-r, --repo <path>', 'Path to the flash-tests repository')
  .option('--github-token <token>', 'GitHub personal access token (if needed)')
  .parse();

const options = program.opts();

if (!options.commit) {
  console.error('Error: --commit is required');
  process.exit(1);
}

if (!options.repo) {
  console.error('Error: --repo is required');
  process.exit(1);
}

async function main() {
  try {
    const results = await analyzeCommitImpact(options.commit, options.repo);
    
    if (results.length === 0) {
      console.log('No test impacts found for this commit.');
      return;
    }

    console.log(`\nImpact analysis for commit ${options.commit}:\n`);
    
    results.forEach(result => {
      const actionText = result.action === 'added' ? 'test added' : 
                        result.action === 'removed' ? 'test removed' : 
                        'test modified';
      
      console.log(`1 ${actionText}: "${result.testName}" in ${result.filePath}`);
    });

  } catch (error) {
    console.error('Error analyzing commit impact:', error);
    process.exit(1);
  }
}

main();