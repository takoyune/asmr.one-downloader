## Summary of Changes

<!-- A clear and concise description of what this PR introduces or fixes. -->

## Type of Change

- [ ] 🐛 Bug fix (non-breaking change that fixes an issue)
- [ ] ✨ New feature (non-breaking change that adds functionality)
- [ ] 💥 Breaking change (fix or feature that changes existing behavior)
- [ ] 🧹 Refactoring / Code cleanup (no functional change)
- [ ] 📚 Documentation update
- [ ] 🔒 Security fix
- [ ] ⚡ Performance improvement

## Related Issues

<!-- Link any related issues: Closes #123 / Fixes #456 -->

## How Was This Tested?

<!-- Describe how you verified your changes work correctly. -->

- [ ] Tested locally with `python main.py` (interactive mode)
- [ ] Tested the specific command/feature affected by this change
- [ ] Ran the test suite: `pytest tests/ -v`

## Verification Checklist

- [ ] Code compiles cleanly: `python -m compileall main.py main/`
- [ ] No new `print()` statements added (use `logging` or `console` instead)
- [ ] All SQL queries use parameterized statements (no f-string SQL)
- [ ] New functions/classes have docstrings
- [ ] `requirements.txt` updated if new dependencies were added
- [ ] `README.md` updated if CLI flags, config options, or behavior changed
- [ ] `CHANGELOG.md` entry added under `[Unreleased]`

## Screenshots / Output

<!-- If applicable, paste relevant terminal output or logs to show the fix/feature working. -->

## Notes for Reviewer

<!-- Anything specific you'd like the reviewer to focus on or be aware of. -->
