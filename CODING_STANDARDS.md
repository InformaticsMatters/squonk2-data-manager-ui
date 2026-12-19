# Coding standards

Judgement calls a reviewer enforces on a diff. Mechanical rules belong in ESLint, not here.

## User-facing copy

### A disabled capability's reason states a cause the user can act on

Each kind of cause gets its own wording, matching the terms in `CONTEXT.md`:

- A **refusal** names the access the user lacks: "You can't change files in this project because
  you don't have access to its subscription."
- An outage says it couldn't be loaded and to try again later: "Files can't be changed right now
  because this project's subscription couldn't be loaded. Try again later."
- A pending read says it is still loading: "This directory is still loading."

Never describe one as another, and never give a reason that names no cause ("cannot be established
as safe", "couldn't be checked").
