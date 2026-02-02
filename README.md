# Playwright Test Impact Analyzer

A CLI tool that analyzes git commits to determine their impact on Playwright tests. Built for the Empirical AI Engineer assignment.

## Overview

This tool takes a git commit SHA and analyzes the changes to determine which Playwright tests are impacted. It can detect:
- **Added tests**: New tests introduced in the commit
- **Removed tests**: Tests deleted in the commit  
- **Modified tests**: Existing tests that were changed
- **Helper method impacts**: Tests affected by changes to helper functions/utilities

## Installation

1. Clone this repository:
```bash
git clone <your-repo-url>
cd playwright-test-impact-analyzer
```

2. Install dependencies:
```bash
npm install
```

3. Build the project:
```bash
npm run build
```

4. Link for global usage (optional):
```bash
npm link
```

## Usage

### Basic Usage

```bash
npx test-impact --commit <commit-sha> --repo <path-to-flash-tests>
```

### Examples

```bash
# Analyze a specific commit in the flash-tests repository
npx test-impact --commit 75cdcc5 --repo ./flash-tests

# Using full paths
npx test-impact --commit 5df7e4d --repo /Users/username/projects/flash-tests

# With GitHub token (if needed for private repos)
npx test-impact --commit 6d8159d --repo ./flash-tests --github-token your_token_here
```

### Command Line Options

- `--commit, -c <sha>`: **Required**. The commit SHA to analyze
- `--repo, -r <path>`: **Required**. Path to the local flash-tests repository
- `--github-token <token>`: Optional. GitHub personal access token for API access

## Output Format

The tool outputs impact information in the following format:

```
Impact analysis for commit 75cdcc5:

1 test added: "safeBash tool execution to get commit SHA" in tests/tool-execution/session.spec.ts
```

```
Impact analysis for commit 5df7e4d:

1 test modified: "Subscribe to session and verify in Subscribed sessions list" in tests/sessions.spec.ts
1 test modified: "Filter sessions list by users" in tests/sessions.spec.ts
```

## How It Works

### 1. Git Diff Analysis
- Uses git commands to analyze changes between the commit and its parent
- Identifies added, modified, and deleted files
- Extracts detailed line-by-line changes

### 2. Test File Detection
- Identifies Playwright test files (*.spec.ts, *.test.ts)
- Parses test structures using regex patterns to find `test()` calls
- Tracks test names and their locations

### 3. Helper Method Impact Analysis  
- Detects changes to utility/helper files
- Finds which tests import or use modified helper methods
- Maps helper changes to affected tests

### 4. Change Classification
The tool classifies changes as:
- **Added**: New tests that didn't exist in the parent commit
- **Removed**: Tests that existed in parent but not in current commit
- **Modified**: Tests that exist in both versions but have changes

## Architecture

```
src/
├── index.ts          # CLI entry point
├── analyzer.ts       # Main analysis logic  
├── gitUtils.ts       # Git operations and diff parsing
├── testParser.ts     # Playwright test file parsing
└── types.ts          # TypeScript type definitions
```

### Key Components

- **CLI Interface** (`index.ts`): Command-line argument parsing and user interaction
- **Analyzer** (`analyzer.ts`): Core logic for determining test impacts
- **Git Utils** (`gitUtils.ts`): Git operations, diff parsing, file content retrieval
- **Test Parser** (`testParser.ts`): Playwright-specific test structure parsing

## Example Test Cases

Based on the flash-tests repository examples:

### Commit 75cdcc5
- **Type**: Test addition
- **Impact**: 1 new test added to session.spec.ts

### Commit 5df7e4d  
- **Type**: Test modification
- **Impact**: 2 existing tests modified in sessions.spec.ts

### Commit 6d8159d
- **Type**: Test removal  
- **Impact**: 1 test removed from sessions.spec.ts

### Commit 45433fd
- **Type**: Helper method change
- **Impact**: 4 tests affected by helper method modification

## Development

### Running in Development Mode
```bash
npm run dev -- --commit <sha> --repo <path>
```

### Building
```bash
npm run build
```

### Testing
```bash
npm test
```

## Requirements

- Node.js >= 16.0.0
- Git installed and accessible
- Local clone of the target repository

## Limitations

- Currently optimized for Playwright test files with `.spec.ts` extension
- Helper method detection uses pattern matching (may have false positives/negatives)
- Requires local git repository access
- Test modification detection is simplified (all existing tests in changed files are marked as modified)

## Assignment Context

This tool was built as part of the AI Engineer assignment for Empirical. The goal is to help AI agents understand the impact of their code changes on test suites, enabling:

1. **Targeted test execution**: Run only impacted tests instead of full suites
2. **Change validation**: Quickly review what tests are affected by agent changes
3. **Quality assurance**: Ensure AI-generated changes don't break existing functionality

## AI Transparency

This project was built with assistance from Claude AI (Anthropic). The AI helped with:
- Architecture design and TypeScript implementation
- Git operations and diff parsing logic
- Playwright test parsing patterns
- CLI interface design and error handling

The approach combines:
- Static code analysis for test structure parsing
- Git diff analysis for change detection  
- Pattern matching for helper method impact analysis

## License

MIT