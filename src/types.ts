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

export interface PlaywrightTest {
  name: string;
  line: number;
  type: 'test' | 'test.describe';
}

export interface HelperMethod {
  name: string;
  filePath: string;
  usedInTests: string[];
}