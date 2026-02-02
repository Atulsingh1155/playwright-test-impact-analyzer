import * as fs from 'fs';
import * as path from 'path';
import { PlaywrightTest } from './types';

/**
 * Parses a Playwright test file to extract test information
 */
export function parsePlaywrightTestFile(filePath: string): PlaywrightTest[] {
  if (!fs.existsSync(filePath)) {
    return [];
  }

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const tests: PlaywrightTest[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Match test() calls
    const testMatch = line.match(/test\s*\(\s*['"`]([^'"`]+)['"`]/);
    if (testMatch) {
      tests.push({
        name: testMatch[1],
        line: i + 1,
        type: 'test'
      });
    }
    
    // Match test.describe() calls
    const describeMatch = line.match(/test\.describe\s*\(\s*['"`]([^'"`]+)['"`]/);
    if (describeMatch) {
      tests.push({
        name: describeMatch[1],
        line: i + 1,
        type: 'test.describe'
      });
    }
  }

  return tests;
}

/**
 * Gets all test files in a directory recursively
 */
export function getTestFiles(dir: string): string[] {
  const testFiles: string[] = [];
  
  if (!fs.existsSync(dir)) {
    return testFiles;
  }
  
  function walkDir(currentPath: string) {
    const entries = fs.readdirSync(currentPath, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry.name);
      
      if (entry.isDirectory()) {
        walkDir(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.spec.ts')) {
        testFiles.push(fullPath);
      }
    }
  }
  
  walkDir(dir);
  return testFiles;
}

/**
 * Extracts helper methods and their imports from a file
 */
export function extractHelperMethods(filePath: string): string[] {
  if (!fs.existsSync(filePath)) {
    return [];
  }

  const content = fs.readFileSync(filePath, 'utf8');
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

/**
 * Finds which tests use a specific helper method
 */
export function findTestsUsingHelper(helperName: string, testFiles: string[]): string[] {
  const impactedTests: string[] = [];
  
  for (const testFile of testFiles) {
    if (!fs.existsSync(testFile)) continue;
    
    const content = fs.readFileSync(testFile, 'utf8');
    
    // Check if helper is imported or used
    if (content.includes(helperName)) {
      const tests = parsePlaywrightTestFile(testFile);
      for (const test of tests) {
        if (test.type === 'test') {
          impactedTests.push(`${test.name} in ${path.basename(testFile)}`);
        }
      }
    }
  }
  
  return impactedTests;
}