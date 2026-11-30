# Muerte's Query

Muerte's Query is a lightweight Foundry VTT chat query module for PF2e and SF2e worlds. It creates interactive question cards from inline chat commands, supports single-choice and multiple-choice responses, lets the GM reveal or hide results, locks finished queries, and saves results or outcomes to a journal named `Muerte's Queries`.

## Commands

Single-choice query:

```text
/p Which route?
The old tunnel
The ridge path
Parley at the gate
```

Multiple-choice query:

```text
/p -multi Pick rewards
Gold
Contacts
Information
Safe passage
```

Supported mode aliases:

- Multiple choice: `-toggle`, `-multi`, `-multiple`, `-checkbox`, `-checkboxes`
- Single choice: `-single`, `-radio`, `-bubble`, `-bubbles`

Backup command prefixes `!mq` and `!query` also create query cards. Posting only `!mq` opens the home/splash app.
Posting `!mqlib`, `!mq library`, or `!mq prep` opens the GM prepared poll library.

The home/splash app opens for GMs when the module version changes. Enable `Home/Splash: Show every startup` to show it every launch.

## Prepared Polls

GMs can save reusable poll templates in the prepared poll library, then run the one they need as a fresh chat card during play.

- Create, edit, duplicate, delete, and run prepared polls
- Export one poll or the whole library as JSON
- Import prepared polls from JSON on another world or table

## GM Controls

- Reveal or hide public results
- Lock or unlock voting
- Run the same query again as a fresh card
- Save results to `Muerte's Queries`
- Save overall results across every run in the same series
- Save a final outcome note to `Muerte's Queries`

Repeated runs keep their own results. Overall results add matching option text together across every run in the same query series.

## Release Layout

- Current nonzip source: `builds/build-vX.Y.Z-src/`
- Release zips: `dist/`
- Old artifacts: `archive/`
- Planning and release PDFs/data: `notes/`
- Module change history: `CHANGELOG.md`

## Appearance Settings

- Chat-card border color
- Chat-card inner tint color
- Chat-card inner tint opacity
