export interface TestImpact {
  testName: string;
  filePath: string;
  action: 'added' | 'removed' | 'modified';
}

export interface GitDiff {
  fileName: string;
  status: 'added' | 'deleted' | 'modified';
  additions: string[];
  deletions: string[];
}