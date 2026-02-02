import * as path from 'path';
import { TestImpact, PlaywrightTest } from './types';
import { getCommitDiff, isTestFile, isHelperFile, getFileAtCommit, getFileAtParentCommit } from './gitUtils';
import { parsePlaywrightTestFile, getTestFiles, extractHelperMethods, findTestsUsingHelper } from './testParser';

/**
 * Analyzes the impact of a commit on Playwright tests
 */
export async function analyzeCommitImpact(commitSha: string, repoPath: string): Promise<TestImpact[]> {
  const impacts: TestImpact[] = [];
  
  try {
    // Get the diff for this commit
    const diffs = getCommitDiff(commitSha, repoPath);
    
    for (const diff of diffs) {
      if (isTestFile(diff.fileName)) {
        // Direct test file changes
        const testImpacts = await analyzeTestFileChanges(commitSha, diff.fileName, repoPath, diff.status);
        impacts.push(...testImpacts);
      } else if (isHelperFile(diff.fileName) || diff.fileName.endsWith('.ts')) {
        // Helper file changes that might impact tests
        const helperImpacts = await analyzeHelperFileChanges(commitSha, diff.fileName, repoPath);
        impacts.push(...helperImpacts);
      }
    }
    
    return impacts;
  } catch (error) {
    throw new Error(`Failed to analyze commit impact: ${error}`);
  }
}

/**
 * Analyzes changes to test files
 */
async function analyzeTestFileChanges(
  commitSha: string,
  filePath: string,
  repoPath: string,
  status: 'added' | 'deleted' | 'modified'
): Promise<TestImpact[]> {
  const impacts: TestImpact[] = [];
  
  if (status === 'added') {
    // New test file - all tests are added
    const content = getFileAtCommit(commitSha, filePath, repoPath);
    const tempFilePath = path.join(repoPath, filePath);
    
    // Create a temporary file to parse
    const fs = require('fs');
    const tempDir = path.dirname(tempFilePath);
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    fs.writeFileSync(tempFilePath + '.temp', content);
    
    const tests = parsePlaywrightTestFile(tempFilePath + '.temp');
    
    for (const test of tests) {
      if (test.type === 'test') {
        impacts.push({
          testName: test.name,
          filePath,
          action: 'added'
        });
      }
    }
    
    // Clean up temp file
    try {
      fs.unlinkSync(tempFilePath + '.temp');
    } catch {}
    
  } else if (status === 'deleted') {
    // Deleted test file - all tests are removed
    const parentContent = getFileAtParentCommit(commitSha, filePath, repoPath);
    
    if (parentContent.trim()) {
      // Parse the parent content to find removed tests
      const lines = parentContent.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        const testMatch = line.match(/test\s*\(\s*['"`]([^'"`]+)['"`]/);
        if (testMatch) {
          impacts.push({
            testName: testMatch[1],
            filePath,
            action: 'removed'
          });
        }
      }
    }
    // If parent file was empty, no tests to report as removed
    
  } else {
    // Modified test file - compare before and after
    const currentContent = getFileAtCommit(commitSha, filePath, repoPath);
    const parentContent = getFileAtParentCommit(commitSha, filePath, repoPath);
    
    const currentTests = extractTestsFromContent(currentContent);
    const parentTests = extractTestsFromContent(parentContent);
    
    // Find added tests
    for (const test of currentTests) {
      if (!parentTests.some(p => p.name === test.name)) {
        impacts.push({
          testName: test.name,
          filePath,
          action: 'added'
        });
      }
    }
    
    // Find removed tests
    for (const test of parentTests) {
      if (!currentTests.some(c => c.name === test.name)) {
        impacts.push({
          testName: test.name,
          filePath,
          action: 'removed'
        });
      }
    }
  }
  
  return impacts;
}

/**
 * Analyzes changes to helper files
 */
async function analyzeHelperFileChanges(
  commitSha: string,
  filePath: string,
  repoPath: string
): Promise<TestImpact[]> {
  const impacts: TestImpact[] = [];
  
  try {
    // Get all test files in the repository
    const testFiles = getTestFiles(path.join(repoPath, 'tests'));
    
    // Get helper methods from the changed file
    const currentContent = getFileAtCommit(commitSha, filePath, repoPath);
    const helpers = extractHelpersFromContent(currentContent);
    
    // For each helper method, find which tests use it
    for (const helper of helpers) {
      const impactedTestFiles = findTestsUsingHelper(helper, testFiles);
      
      for (const testInfo of impactedTestFiles) {
        // Extract test name from the format "testName in fileName"
        const match = testInfo.match(/^(.+) in (.+)$/);
        if (match) {
          impacts.push({
            testName: match[1],
            filePath: match[2],
            action: 'modified'
          });
        }
      }
    }
  } catch (error) {
    console.warn(`Warning: Could not analyze helper file ${filePath}:`, error);
  }
  
  return impacts;
}

/**
 * Extracts test information from file content
 */
function extractTestsFromContent(content: string): PlaywrightTest[] {
  const tests: PlaywrightTest[] = [];
  const lines = content.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const testMatch = line.match(/test\s*\(\s*['"`]([^'"`]+)['"`]/);
    if (testMatch) {
      tests.push({
        name: testMatch[1],
        line: i + 1,
        type: 'test'
      });
    }
  }
  
  return tests;
}

/**
 * Extracts helper methods from file content
 */
function extractHelpersFromContent(content: string): string[] {
  const helpers: string[] = [];
  
  // Extract function declarations
  const functionMatches = content.matchAll(/(?:export\s+)?(?:async\s+)?function\s+(\w+)/g);
  for (const match of functionMatches) {
    helpers.push(match[1]);
  }
  
  // Extract const/let function assignments
  const arrowFunctionMatches = content.matchAll(/(?:export\s+)?const\s+(\w+)\s*=\s*(?:\([^)]*\)|[^=]+)\s*=>/g);
  for (const match of arrowFunctionMatches) {
    helpers.push(match[1]);
  }
  
  return helpers;
}