# Muerte's Query

**Current release 14.0.8** · [Module profile](https://www.muertesrpg.com/foundry/modules/muertes-query)

Create interactive single-choice or multiple-choice chat polls, reuse prepared polls, control result visibility, and save results to a journal. Requires Foundry VTT v14.

## Install and update

In Foundry Setup, open **Add-on Modules → Install Module** and paste this public manifest URL.

```text
https://raw.githubusercontent.com/muerte0666/muertes-query/main/manifest.json
```

Enable the module under **Manage Modules**. Use Foundry's package update control for manifest installs. For a manual install, get the [release ZIP](https://github.com/muerte0666/muertes-query/releases/download/v14.0.8/muertes-query-14.0.8.zip).

For a manual installation, extract the ZIP to `Data/modules`, confirm `Data/modules/muertes-query/module.json` exists, then restart Foundry and enable the module.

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

You can also create query cards with the `!mq` and `!query` prefixes.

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

[Changelog](../CHANGELOG.md) · [Command reference](../COMMANDS.md)
