# Commands / Getting Started

Muerte's Query 14.0.7 — Foundry VTT PF2e / SF2e

## Create your first query

Type the title on the first line. Use Shift+Enter to add each answer on its own line, then Enter to send. You can also paste a complete multiline question. Blank option lines are ignored. Include at least one answer; two or more usually make sense. Do not type the Markdown code fences.

/query -single Which route?
The old tunnel
The ridge path
Parley at the gate

## Choose a mode

/query -multi Pick rewards
Gold
Contacts
Information
Safe passage

/query without a mode uses the world's Query mode setting. Use -single to force one choice or -multi to allow several. Put mode flags on the title line. Multiple-choice aliases: -toggle, -multiple, -checkbox, -checkboxes. Single-choice aliases: -radio, -bubble, -bubbles. Commands and mode flags ignore case. Options are plain text, one per line; commas do not split choices.

## Home and prepared queries

!mq opens Home / Splash. Module Settings > Muerte's Query > Open Home also opens it. Open Commands shows this guide.

!mqlib, !mq library, or !mq prep opens the GM prepared poll library. Create, edit, duplicate, delete, and run reusable questions there. Export one or all as JSON and import into another world.

!query and !mq followed by a title and option lines are alternative query prefixes. /p has been retired; update old macros and copied examples to /query.

## Voting and permissions

Only GMs can create queries by default. Enable Players can create queries to allow players. Click a bubble for a single answer or checkboxes for several answers. Votes can be changed or cleared before locking when Players can change votes is enabled. When that setting is disabled, the first response is final.

Results default to GM-only until revealed. The GM can choose Public immediately in settings. Revealed results show counts to players; voter names are controlled separately by Show voter names to players. GMs can see names.

## GM card controls and journal

Reveal shows or hides player results. Close locks voting; reopen to allow answers again. Run Again creates a fresh card in the same series. Save Run writes this run to the configured query journal. Save Overall combines runs still present in chat, matching answer text across runs. Save a final Outcome note to record the decision. The journal is created on first save; its default name is Muerte's Queries. Auto-save when locked is optional and off by default.

## Splash and troubleshooting

The home splash opens for GMs on first use and after the installed module version changes, once per client. Show every startup is off by default; enabling it opens Home on every launch. Open Home remains available whenever you need it.

If no card appears, check creation permissions and include answer lines after the title. Use Shift+Enter for line breaks. If /p invokes another chat command, change your example or macro to /query. Locked cards cannot accept votes. Reveal results before players can see totals. Appearance settings control the card border, tint, and tint opacity.
