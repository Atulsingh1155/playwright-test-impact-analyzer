import * as path from 'path';
import { TestImpact } from './types';
import { getCommitDiff, isTestFile, getFileAtCommit, getFileAtParentCommit } from './gitUtils';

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
        const testImpacts = analyzeTestFileChanges(commitSha, diff.fileName, repoPath, diff.status);
        impacts.push(...testImpacts);
      } else if (isHelperFile(diff.fileName, repoPath)) {
        // Helper file changes - find which tests import this file
        const helperImpacts = findTestsUsingHelperFile(diff.fileName, repoPath);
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
function analyzeTestFileChanges(
  commitSha: string,
  filePath: string,
  repoPath: string,
  status: 'added' | 'deleted' | 'modified'
): TestImpact[] {
  const impacts: TestImpact[] = [];
  
  if (status === 'added') {
    // New test file - all tests are added
    const content = getFileAtCommit(commitSha, filePath, repoPath);
    const tests = extractTestsFromContent(content);
    
    for (const test of tests) {
      impacts.push({
        testName: test.name,
        filePath,
        action: 'added'
      });
    }
    
  } else if (status === 'deleted') {
    // Deleted test file - all tests are removed
    const parentContent = getFileAtParentCommit(commitSha, filePath, repoPath);
    const tests = extractTestsFromContent(parentContent);
    
    for (const test of tests) {
      impacts.push({
        testName: test.name,
        filePath,
        action: 'removed'
      });
    }
    
  } else {
    // Modified test file - check for added/removed tests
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
    
    // If no tests were added or removed but file was modified, 
    // find tests that exist in both versions (potentially modified)
    if (impacts.length === 0 && currentTests.length > 0) {
      const commonTests = currentTests.filter(current => 
        parentTests.some(parent => parent.name === current.name)
      );
      
      for (const test of commonTests) {
        impacts.push({
          testName: test.name,
          filePath,
          action: 'modified'
        });
      }
    }
  }
  
  return impacts;
}

/**
 * Extracts test information from file content
 */
function extractTestsFromContent(content: string): { name: string; line: number }[] {
  const tests: { name: string; line: number }[] = [];
  const lines = content.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const testMatch = line.match(/test\s*\(\s*['"`]([^'"`]+)['"`]/);
    if (testMatch) {
      tests.push({
        name: testMatch[1],
        line: i + 1
      });
    }
  }
  
  return tests;
}

/**
 * Checks if a file is a helper/utility file that could impact tests
 */
function isHelperFile(filePath: string, repoPath: string): boolean {
  // Helper files are typically .ts/.js files in tests directory that aren't test files
  return filePath.startsWith('tests/') && 
         (filePath.endsWith('.ts') || filePath.endsWith('.js')) && 
         !filePath.endsWith('.spec.ts') && 
         !filePath.endsWith('.test.ts');
}

/**
 * Finds all test files that import/use a helper file
 */
function findTestsUsingHelperFile(helperFilePath: string, repoPath: string): TestImpact[] {
  const impacts: TestImpact[] = [];
  
  try {
    const { execSync } = require('child_process');
    const fs = require('fs');
    const path = require('path');
    
    // Get all test files
    const testFiles = getAllTestFiles(repoPath);
    
    // Check each test file for imports of the helper file
    for (const testFile of testFiles) {
      const testFilePath = path.join(repoPath, testFile);
      if (fs.existsSync(testFilePath)) {
        const content = fs.readFileSync(testFilePath, 'utf8');
        
        // Check if this test file imports the helper file
        if (importsFile(content, helperFilePath)) {
          // Get all tests in this file
          const tests = extractTestsFromContent(content);
          
          for (const test of tests) {
            impacts.push({
              testName: test.name,
              filePath: testFile,
              action: 'modified'
            });
          }
        }
      }
    }
    
  } catch (error) {
    console.warn(`Warning: Could not analyze helper file ${helperFilePath}:`, error);
  }
  
  return impacts;
}

/**
 * Gets all test files in the repository
 */
function getAllTestFiles(repoPath: string): string[] {
  const fs = require('fs');
  const path = require('path');
  const testFiles: string[] = [];
  
  function walkDir(dir: string, basePath: string = '') {
    const fullDir = path.join(repoPath, dir);
    if (!fs.existsSync(fullDir)) return;
    
    const items = fs.readdirSync(fullDir);
    
    for (const item of items) {
      const fullPath = path.join(fullDir, item);
      const relativePath = path.join(dir, item).replace(/\\/g, '/');
      
      if (fs.statSync(fullPath).isDirectory()) {
        walkDir(path.join(dir, item), relativePath);
      } else if (item.endsWith('.spec.ts') || item.endsWith('.test.ts')) {
        testFiles.push(relativePath);
      }
    }
  }
  
  walkDir('tests');
  return testFiles;
}

/**
 * Checks if a file imports another file
 */
function importsFile(content: string, targetFile: string): boolean {
  // Convert Windows paths to forward slashes for consistency
  const normalizedTarget = targetFile.replace(/\\/g, '/');
  
  // Remove file extension for import matching
  const targetWithoutExt = normalizedTarget.replace(/\.(ts|js)$/, '');
  
  // Extract just the filename without directory for relative imports
  const targetFileName = targetWithoutExt.split('/').pop() || '';
  
  // Look for various import patterns - more flexible matching
  const importPatterns = [
    // Direct relative imports from pages directory
    `from\\s+['"\`]\\./pages/${targetFileName}['"\`]`,
    `from\\s+['"\`]\\.\\./${targetFileName}['"\`]`,
    // Any import containing the filename
    `from\\s+['"\`][^'"\`]*/${targetFileName}['"\`]`,
    `from\\s+['"\`][^'"\`]*${targetFileName}['"\`]`,
  ];
  
  return importPatterns.some(pattern => {
    const regex = new RegExp(pattern, 'i');
    return regex.test(content);
  });
}