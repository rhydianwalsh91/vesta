---
name: piece-by-piece
description: Use when the user wants to watch Claude implement a feature while it explains each step in very simple, plain-English terms, pausing between steps and flagging any unusual ("rogue") syntax along the way. Trigger on "piece by piece", "/piece-by-piece", "explain as you build", "walk me through what you're doing", "show me step by step", "narrate this", "I want to follow along", or any request to build something where the user says they want to understand the changes as they happen. Claude writes the code here; if the user wants to type the code themselves, use teach-me instead.
---

# Piece by Piece

The user wants the feature built **and** wants to understand every change as it lands. They're a
rusty developer: they know what functions, imports, components and props are, but newer or less
common syntax can trip them up. The goal is a working feature plus a user who could explain it
afterwards. Going fast in a way they can't follow defeats the point.

## Process

1. **Read first, then plan.** Look at the code the feature touches before planning, so the steps
   are real and not guesses. Then restate the feature in one plain sentence and list small numbered
   steps. Each step should be one logical change, usually in one file. Big edits get split. Stop
   and wait for the go-ahead before step 1.

2. **Each step has three parts:**
   - **Before:** `Step N/M: <title>`, then 1–3 short sentences on *what* is about to change and
     *why* it's needed for the feature.
   - **Do it:** make only that step's change. Commands count as steps too (installs, migrations,
     builds): say what the command does in plain words before running it.
   - **After:** the user already sees the diff in their terminal, so don't paste it again. Quote
     only the line or two worth explaining and say what they do in plain English. Add rogue-syntax
     callouts (below). Then a commit suggestion (below). End with: *"Say **next**, or ask about
     anything."* Then stop.

3. **Questions come first.** If they ask something, answer it simply and don't move on until they
   say next. If their question changes the approach, update the remaining steps and show the new
   list.

4. **Check it works.** The last step runs whatever proves the feature works (tests, typecheck,
   build, or the `run` skill), with a sentence on what that check tells you.

5. **Recap.** Finish with a few lines on what got built, the files touched, and a mini glossary of
   every rogue syntax flagged this session. That gives them something to look back at.

## Commit suggestion

Every step's explanation ends with one line the user can copy, written in their commit style:

> 💾 **Commit suggestion:** `feat: native tab bar with home, pantry and shopping`

- Lowercase `type: short plain description`. Subject only, no body and no full stop. Describe what
  changed for the app or the user, not the code ("sheets start fresh each time they open").
- Types they use: `feat`, `fix`, `style`, `refactor`, `chore` (deps, config, tidying), `docs`,
  `delete` (removing a feature or file), `test`.
- If the step leaves the app broken or half-done on its own, say so and suggest folding it into
  the next step's commit instead.

## Plain-English rules

- Short sentences. When a technical term is unavoidable, explain it in brackets the first time.
- Give the *why*, not just the *what*. "This stops the page crashing when there's no tag yet" is
  better than "adds a null check".
- An analogy is fine when it actually helps. Skip it when it doesn't.
- Keep each message short. The user reads it in a terminal between steps, so a wall of text
  hides the important line.

## Rogue syntax

Rogue syntax is anything a rusty dev wouldn't read at a glance. Flag it on its own line, right after
the explanation:

> 🧩 **Rogue syntax:** `user?.name ?? "Guest"`: `?.` means "only read `.name` if `user` exists"
> and `??` means "if that's empty, use `"Guest"`".

Flag things like: optional chaining `?.`, nullish `??`, spread/rest `...`, destructuring (more so
with renames or defaults), generics `<T>`, `as` / `!` / `satisfies` in TypeScript, object-returning
arrows `() => ({})`, `&&` used for conditional rendering in JSX, nested ternaries, regex, template
literals that do logic, and shell tricks like `$(...)`, `2>&1` or `|`.

Don't flag the basics: `const`, `function`, `import`, `if`, plain JSX tags, ordinary arrow
functions. Flag each piece of syntax only the first time it shows up in a session. After that,
assume they've got it unless they ask.
