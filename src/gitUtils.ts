import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { GitDiff } from './types';

/**
 * Gets git diff information for a specific commit
 */
export function getCommitDiff(commitSha: string, repoPath: string): GitDiff[] {
  try {
    // Get the diff for the commit compared to its parent
    const gitPath = process.platform === 'win32' ? '"C:\\Program Files\\Git\\bin\\git.exe"' : 'git';
    const diffOutput = execSync(
      `${gitPath} show --name-status ${commitSha}`,
      { cwd: repoPath, encoding: 'utf8' }
    );

    const fileChanges: GitDiff[] = [];
    const lines = diffOutput.split('\n');
    
    for (const line of lines) {
      const match = line.match(/^([AMD])\s+(.+)$/);
      if (match) {
        const [, status, fileName] = match;
        const statusMap: { [key: string]: 'added' | 'deleted' | 'modified' } = {
          'A': 'added',
          'D': 'deleted',
          'M': 'modified'
        };
        
        fileChanges.push({
          fileName,
          status: statusMap[status] || 'modified',
          additions: [],
          deletions: []
        });
      }
    }

    // Get detailed diff for each file
    for (const fileChange of fileChanges) {
      if (fileChange.status !== 'deleted') {
        try {
          const detailedDiff = execSync(
            `${gitPath} show ${commitSha} -- "${fileChange.fileName}"`,
            { cwd: repoPath, encoding: 'utf8' }
          );
          
          const diffLines = detailedDiff.split('\n');
          for (const line of diffLines) {
            if (line.startsWith('+') && !line.startsWith('+++')) {
              fileChange.additions.push(line.substring(1));
            } else if (line.startsWith('-') && !line.startsWith('---')) {
              fileChange.deletions.push(line.substring(1));
            }
          }
        } catch (error) {
          // Ignore errors for individual files
        }
      }
    }

    return fileChanges;
  } catch (error) {
    throw new Error(`Failed to get commit diff: ${error}`);
  }
}

/**
 * Checks if a file path is a test file
 */
export function isTestFile(filePath: string): boolean {
  return filePath.endsWith('.spec.ts') || filePath.endsWith('.test.ts');
}

/**
 * Checks if a file path is a helper/utility file
 */
export function isHelperFile(filePath: string): boolean {
  return filePath.endsWith('.ts') && !isTestFile(filePath) && 
         (filePath.includes('/helpers/') || 
          filePath.includes('/utils/') || 
          filePath.includes('/lib/'));
}

/**
 * Gets the content of a file at a specific commit
 */
export function getFileAtCommit(commitSha: string, filePath: string, repoPath: string): string {
  try {
    const gitPath = process.platform === 'win32' ? '"C:\\Program Files\\Git\\bin\\git.exe"' : 'git';
    return execSync(
      `${gitPath} show ${commitSha}:${filePath}`,
      { cwd: repoPath, encoding: 'utf8' }
    );
  } catch (error) {
    // File might not exist at this commit, return empty string
    return '';
  }
}

/**
 * Gets the content of a file at the parent commit
 */
export function getFileAtParentCommit(commitSha: string, filePath: string, repoPath: string): string {
  try {
    const gitPath = process.platform === 'win32' ? '"C:\\Program Files\\Git\\bin\\git.exe"' : 'git';
    const parentCommit = execSync(
      `${gitPath} rev-parse ${commitSha}^`,
      { cwd: repoPath, encoding: 'utf8' }
    ).trim();
    
    return execSync(
      `${gitPath} show ${parentCommit}:${filePath}`,
      { cwd: repoPath, encoding: 'utf8' }
    );
  } catch (error) {
    // File might not exist at parent commit, return empty string
    return '';
  }
}