# Context

The vocabulary this application uses. When naming things in code, comments, UI copy or commit
messages, use the term defined here rather than a synonym.

## Domain resources

- **Organisation** — the top of the Account Server's ownership tree, and this application's
  identity. The current organisation is the only domain scope persisted between visits. Changing it
  leaves the current resource and navigates Home before the new identity is shown.
- **Unit** — an organisation's billing container. A unit is _billing context_, not a browsing scope:
  it is chosen while creating a project or uploading a dataset, and never appears in a URL as a
  scope. It may appear in one as a **narrowing** — `/projects?unit=` narrows a list the way `search`
  does, without changing which resources the screen addresses. A **personal unit** is the caller's
  own unit in the **default organisation**; both are resolved from the generated resources that
  declare them, never from a name.
- **Project** — a Data Manager project: files, executions, membership, and a linked subscription.
  Every project a screen displays is the one in the URL.
- **Subscription** — the user-facing name for an Account Server **product**. "Product ID" is
  retained in technical details and route contracts; everywhere else, say subscription. Two kinds,
  never interchangeable: a **project subscription** (project-tier) pays for exactly one project; a
  **dataset subscription** (storage) pays for datasets and never relates to a project.
- **Dataset** and **version** — a dataset is caller-accessible globally; a version is the thing
  actually displayed, and a dataset-only URL canonicalises to its resolved current version.
- **Onboarding** — the offer the Projects index makes to a caller with no project of their own and
  nowhere else they can work: it explains the hierarchy, creates their **personal unit**, and hands
  off to project creation. It is an offer on the index, never a destination of its own. A caller who
  has a project they can write to may **dismiss** it; a caller who has none may not, because it is
  their only way in.
- **Instance**, **task**, **running workflow** — the three kinds of result a project owns. Together
  they are **Results**; individually, never call one of them a "job run".

## Workspaces and sections

- **Workspace** — one of the three primary destinations: **Project**, **Datasets**,
  **Administration**. Not "tab", not "area". The Project workspace holds one project's sections, so
  it keeps the singular; its main-navigation entry is labelled **Projects** because it opens the
  index of many.
- **Section** — the second tier inside a workspace. A project has **Files**, **Run**, **Results**
  and **Manage**; Administration has **Organisation & access**, **Subscriptions**, **Charges** and
  **Usage & inventory**. These are sections, not tabs, even where they are presented as tabs.
- **Projects index** — the workspace entry that lists the organisation's projects and gets a caller
  into one. It is a chooser rather than a report: each row states what decides a choice — the
  project, its containing unit, the **highest role** the caller holds in it, and whether it is
  private — and the list is **narrowed** by a search and a **unit filter**, both held in the URL.
- **Narrowing** — what a list's own URL state does to it: it removes rows from a list without
  changing which resources the screen addresses, which is what distinguishes it from a scope.
- **Highest role** — the strongest of **Administrator**, **Editor** and **Observer** a caller holds
  in a project, and nothing at all where they hold none. Creating a project is never one of them.
- **Project selector** — the project identity in the identity strip, opened as a **search menu** of
  the organisation's projects, narrowed by searching project, unit and organisation names. Choosing
  one is a **navigation** to that project's canonical route in the section the caller is already
  standing in, never a selection: nothing holds a chosen project.
- **Organisation switcher** — the organisation control in the masthead, opened as a **search menu**
  of the organisations the caller may work as, narrowed by searching their names. Choosing one is a
  **selection** — of the one domain scope persisted between visits — and leaves the current resource
  for Home before the new identity is shown.
- **Search menu** — the shared control both of those are built on: a trigger that opens a
  searchable, keyboard-navigable, optionally sectioned list. It is agnostic about what choosing a
  row means, which is the whole of what separates its two consumers; it owns no data and reads
  nothing.

## Routing and scope

- **Family** — a vertical route-family module (`src/projects`, `src/datasets`,
  `src/administration`) that owns its own parsing, canonicalisation, links, queries, capabilities,
  commands and failures. See `docs/adr/0002-vertical-route-family-modules.md`.
- **Canonical route** — the one URL that addresses a given resource and view state. Convenience
  entry routes **canonicalise** to it with replace-navigation.
- **Query allowlist** — the explicit set of query keys a family owns. Unknown keys never affect
  fetching and are removed; invalid optional values revert to omitted defaults.
- **Page policy** — the closed declarative description of how a page is composed: `public`,
  `application`, or a named family and section. Pages declare one; they do not configure layout,
  authentication or providers themselves.
- **Chrome** — the parts of the application that persist across every navigation: the masthead,
  workspace navigation, project identity strip, footer and event stream sidebar. The chrome is
  mounted once by the page composition, above every boundary a navigation discards, so a workspace
  or section change replaces only the content region. See
  `docs/adr/0004-persistent-chrome-belongs-to-composition.md`.
- **Local not-found** — a missing child beneath a parent the caller may see. The parent's shell is
  retained and the failure is stated inside it, which is what distinguishes it from a missing
  parent.

## Capabilities and facts

- **Facts** — the concrete generated resources, memberships and realm roles an evaluator reads.
  Facts are **current** or **stale**; stale facts confirm nothing about authority.
- **Capability** — what one named action evaluates to for one caller over one resource: `enabled`,
  `disabled` with a reason, or `hidden`. A capability controls presentation and safe interaction,
  never security. See `docs/adr/0003-capabilities-are-presentation.md`.
- **Unconfirmed** — facts insufficient to establish authority. An ordinary action stays available
  and names what the server will confirm; only exclusively platform-administrator actions hide.
- **Refusal** — a resource's own answer that the caller may not have it. Access is gone, so what
  was loaded of it is discarded. A **lapsed session** is not one: it is a service refusing the
  token a request carried rather than the resource it addressed, and it establishes nothing about
  any resource. Nothing is discarded, what is loaded stays on screen as stale, and the route
  offered is signing in again. Never describe one as the other.

## Notifications

- **Feedback** — a transient notification answering something the caller just did. It is gone once
  dismissed or expired; nothing else records it.
- **Event notice** — a transient notification of something the server announced on the event
  stream, including the state of the stream's own connection. An event it announces stays in the
  event stream sidebar after the notice has gone, so a notice is never the only record of an
  event.

## Terms to avoid

- **"Snackbar" / "toast" in names** — say **feedback** or **event notice**. Which one a
  notification is decides where it appears and how long it is kept.
- **"Selected project" / "current project" / "context"** — there is no selected scope. Say _the URL
  project_, or _the project in the address bar_. The old Settings modal and its context selection
  no longer exist.
- **"Settings"** — removed. Management lives in **Administration** and project **Manage**.
- **"Data tab" / "Apps/Jobs tab"** — say **Files** and **Run**.
