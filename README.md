# Muerte's Query

Create interactive chat polls in Foundry VTT v14 for Pathfinder 2e and Starfinder 2e. Players can choose answers, while the GM controls when results are revealed, locks voting, and saves outcomes to a journal.

## Install and update

In Foundry Setup, open **Add-on Modules → Install Module** and paste this public manifest URL:

```text
https://raw.githubusercontent.com/muerte0666/muertes-query/main/manifest.json
```

Install the module, then enable it in your world's Manage Modules window. Existing manifest installations can use Foundry's normal update control. Reload connected clients after updating. On Forge, use its supported module installation or upload workflow.

For manual installation, download the [14.0.7 ZIP](https://github.com/muerte0666/muertes-query/releases/download/v14.0.7/muertes-query-14.0.7.zip), extract it under `Data/modules`, and check that `Data/modules/muertes-query/module.json` exists. Restart Foundry and enable the module.

## Create a query

Use `/query` followed by the question, with each answer on its own line. Use Shift+Enter for line breaks, then Enter to send.

Single choice:

```text
/query Which route?
The old tunnel
The ridge path
Parley at the gate
```

Multiple choice:

```text
/query -multi Pick rewards
Gold
Contacts
Information
Safe passage
```

`/query` replaces the older `/p` command. `/p` is no longer handled by Query. The alternate prefixes `!mq` and `!query` still create query cards.

Multiple-choice aliases: `-toggle`, `-multi`, `-multiple`, `-checkbox`, `-checkboxes`. Single-choice aliases: `-single`, `-radio`, `-bubble`, `-bubbles`.

## Home, command guide and prepared polls

Open **Configure Settings → Module Settings → Muerte's Query** and choose **Home** or **Commands**. The Commands guide includes examples and usage instructions. Entering `!mq` by itself also opens Home.

Enter `!mqlib`, `!mq library`, or `!mq prep` to open the GM's prepared poll library. Create, edit, duplicate and run reusable polls, or export/import them as JSON. Each run creates a fresh chat card.

Home opens for GMs when the installed version changes. **Home/Splash: Show every startup** is off by default; enable it if you want Home on every launch.

## Voting and GM controls

Players select answers on the chat card. The module settings control whether players can create queries or change votes. GMs can reveal or hide results, lock or unlock voting, and run the query again.

Save a run's results, combined results from repeated runs, or a final outcome note to the **Muerte's Queries** journal. Repeated runs keep separate results; combined results match answers by their text.

## Appearance

Module settings control the chat-card border, inner tint and tint opacity.

## What's changed in 14.0.7

- Updated the command handler, examples, settings hints, README and in-module guides to `/query`.
- Added Home and Commands launchers to Module Settings and refreshed the getting-started guide.
- Removed developer build-folder information from this user guide.
- Retained the manifest fix that removes the unsupported top-level `templates` field.

See the [command reference](COMMANDS.md) and [full changelog](CHANGELOG.md). Automated command, voting, import/export, settings and package checks passed. Live Foundry multiplayer acceptance remains pending.
