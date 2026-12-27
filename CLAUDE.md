# Checking your work

- Run `npm run check` before you say a change is done. It is what CI runs, takes seconds and lists every failure. While fixing, narrow it: `npm run check -- test`.
- After a change to Swift, `app/plugins` or a native dependency, also run `npm run check:ios` (minutes, needs Xcode).
- New logic gets a test next to it (`name.test.ts`). Keep logic out of `.tsx` files so that a test can reach it.
- No check sees the screen. After a visible change, look at it in the iOS Simulator, or say that you have not.
- Background location, notifications, Bluetooth and widgets behave differently on a real iPhone. Say what still needs one.

# Opening a pull request

- Write every PR body with the `pr` skill. If it is not in your skill list, read `.claude/skills/pr/SKILL.md` and follow it.
