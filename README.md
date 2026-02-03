# Test Impact Analyzer

A simple tool to see which Playwright tests are affected by a git commit.

## What it does

Give it a commit SHA, and it tells you:
- Which tests were added
- Which tests were removed  
- Which tests were modified (including when helper files change)

## Setup

```bash
git clone <your-repo-url>
cd playwright-test-impact-analyzer
npm install
npm run build
```

## How to use

```bash
npx test-impact --commit <commit-sha> --repo <path-to-flash-tests>
```

## Examples

**New test added:**
```bash
npx test-impact --commit 75cdcc5 --repo ./flash_tests
```
Output:
```
Impact analysis for commit 75cdcc5:

1 test added: "safeBash tool execution to get commit SHA" in tests/tool-execution/session.spec.ts
```

**Test removed:**
```bash
npx test-impact --commit 6d8159d --repo ./flash_tests
```
Output:
```
Impact analysis for commit 6d8159d:

1 test removed: "Sort sessions by title" in tests/sessions.spec.ts
```

**Helper file changed (affects multiple tests):**
```bash
npx test-impact --commit 45433fd --repo ./flash_tests
```
Output:
```
Impact analysis for commit 45433fd:

1 test modified: "snooze failed test and verify re-run shows snoozed status" in tests/snooze.spec.ts
1 test modified: "submit button is not disabled when triggering test run" in tests/test-runs.spec.ts
... (30 total tests affected)
```

## How it works

1. Uses git commands to see what files changed in a commit
2. If test files (.spec.ts) changed, it compares before/after to see which tests were added/removed/modified
3. If helper files changed, it finds all test files that import them and marks those tests as modified

## What you need

- Node.js 16+
- Git installed
- A local copy of the repository you want to analyze

## Built for

This was made for the Empirical AI Engineer assignment. The idea is to help figure out which tests to run when code changes, instead of running everything.