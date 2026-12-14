## 14.0.8

- Fix Foundry v14 settings menu registration so Home/Commands launchers initialize and startup splash settings are registered.

## 14.0.7

- Publish the /query command migration, settings Home/Commands launchers and matching in-module help. /p is no longer handled; !mq and !query remain available.
- Replace development/build-folder notes in the README with installation, updates and usage instructions.
- Retain the unsupported manifest templates-field correction from 14.0.6.

## 14.0.6

- Remove the unsupported top-level templates manifest field to eliminate Foundry package warnings. Template files and runtime loading are preserved.

## 14.0.4

- Distribution packaging: Foundry v14 only; public GitHub release delivery.
- Runtime files unchanged from 14.0.3.

# Changelog

## 14.0.3

- Removed the $10 discount pill and referral link from the home splash.
- Added an MQ version pill to query chat cards, using the installed module version.
- Wrapped card status badges for narrow chat columns and exposed vote selection to assistive technology.
- Fixed single-poll JSON export/import round trips.
- Fixed aggregate card totals using stale state during vote updates.

## 14.0.2

### Fixed

- Removed nonexistent GitHub project, remote manifest, and release download URLs from module metadata.

## 14.0.1

### Fixed

- Corrected display-card visibility and lock icons so the icon reflects the current state.

### Added

- Locked and revealed query cards now highlight the winning option or tied winning options.

## 14.0.0

Initial V14-ready release.

### Fixed

- Captures `/p` chat input before PF2e/SF2e slash-command validation can reject it, while preserving macro-created query behavior.

### Added

- `/p TITLE` query creation with one option per following line.
- Single-choice bubble mode.
- `-multi` multiple-choice checkbox mode.
- Inline mode aliases: `-toggle`, `-multiple`, `-checkbox`, `-checkboxes`, `-single`, `-radio`, `-bubble`, and `-bubbles`.
- Interactive chat cards with player voting.
- GM-only result block on query cards.
- GM reveal/hide public results control.
- GM lock/unlock voting control.
- GM repeat-run control so the same query can be used multiple times while preserving each run.
- Overall results aggregation across repeated runs using matching option text.
- Journal save button for the current run's results.
- Journal save button for overall series results.
- Journal save outcome button for final GM notes.
- `Muerte's Queries` journal creation and logging.
- Solid home/splash page with command examples, defaults, journal status, author links, and visual table-control icons.
- Startup home/splash setting: off shows only when the module version changes; on shows every startup.
- Settings for defaults, player access, reveal behavior, journal name, and card appearance.
- Separate chat-card settings for border color, inner tint color, and inner tint opacity.
- Compact chat-card spacing with no clear-response button.
- Home/splash author footer and condensed mode/control explanations.
- Splash command examples use `-multi` as the visible multiple-choice flag.
- GM prepared poll library window.
- Prepared poll creation, editing, duplication, deletion, and one-click chat launch.
- Prepared poll JSON export for one poll or the full library.
- Prepared poll JSON import for reuse on another world or table.
- `!mqlib`, `!mq library`, and `!mq prep` commands for opening the prepared poll library.
- Foundry V13+ namespaced Handlebars rendering.
- Foundry V14 `renderChatMessageHTML` chat-card binding.
- PF2e and SF2e system relationships.
- Foundry V13 minimum and V14 verified manifest compatibility.
