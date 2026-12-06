# Contributing to VoxCPM Realtime

Small fixes, documentation improvements, and reproducible bug reports are welcome. For a new feature or behavior change, open an issue before writing the patch so we can agree on scope.

## Report an issue

Check for an existing report. Describe what you expected, what happened, your environment, and the smallest way to reproduce the problem. Follow the project notes below and share only redacted logs or sample data. Report security issues privately as described in the [Security policy](SECURITY.md).

## Send a pull request

1. Follow the setup instructions in the README and branch from the default branch.
2. Keep the change focused. Explain why it is needed and link the relevant issue.
3. Run the relevant checks or manual reproduction. Say what passed and what you could not test. Add or update tests or documentation when they would help.
4. Identify any third-party code, data, or assets and their licenses. Submit only material you have permission to share. Do not include secrets or private information.

## Project-specific checks

For audio or latency issues, give operating system, backend/runtime version, GPU class, mode, reproduction text, and sanitized timing results. For streaming changes, test both successful playback and failure handling; do not bypass the project's required verification. Use synthetic or explicitly permissioned fixtures.

Keep the following out of public issues, PRs, and fixtures: private voice recordings, model weights, adapters, reference audio, identifying voice data, and recordings you lack permission to share.
