# Changelog

## [custom-v1.0.39] - 2026-12-02

### Fixed

- Open each API key in its own edit form so the previous key’s expiration date does not appear while the selected key is loading.

## [custom-v1.0.35] - 2026-11-09

### Fixed

- Release outbound JSON storage as soon as the transport consumes its last byte, including Content-Length-limited sends. Keep unfinished uploads readable when an upstream responds early, and preserve the original incoming body for retries.
- Compact tiered-billing request snapshots to the literal `param()` paths used anywhere in the frozen expression. Preserve original client values, zero/false/null and query semantics across pre-consume, retries and settlement; dynamic paths and indirect parameter access retain the full body. Reject using a compact snapshot with a different expression.
- Spill chunked and decompressed incoming bodies to disk at the configured threshold when disk caching is enabled, without first buffering the entire upload. Preserve replay, decoded-size limits and cleanup on interrupted or oversized uploads.

### Operations

- Large-body disk caching remains opt-in. With it enabled, the controlled 8 MiB HTTP Responses request now retains about 8 MiB of request data during generation, down from 24 MiB with the previous in-memory pipeline and tiered billing. This measures request heap residency, not total process RSS.
- No database migration is required. Relevant backend tests, retry/priority-billing integration checks, race checks, vet and builds passed; native WebSocket continuation and interruption behavior remain covered.

## [custom-v1.0.34] - 2026-11-09

### Fixed

- Reduce native Responses WebSocket memory amplification by rewriting only top-level transport fields, reusing the internal request body storage, and streaming the upstream frame without another full JSON decode/marshal. Release sent-frame buffers before waiting for generation and clear closed memory-storage references.
- Preserve passthrough extensions, exact JSON numbers and explicit zero/false values, last-duplicate-field validation, model mapping, field filtering and parameter overrides. Keep per-turn authentication, billing, continuation and Codex interruption behavior unchanged.

### Operations

- Add optional `CORE_GOMEMLIMIT` configuration for blue/green traffic instances. It defaults to `off`; operators can set a Go runtime soft memory budget appropriate to the host. This is not a hard RSS limit and applies when an instance is recreated.
- In the same local 8 MiB request diagnostic, cumulative allocations including the test client fell from approximately 223 MiB to 142 MiB, and request memory retained during generation fell from approximately 24 MiB to 16 MiB after GC. These measurements do not predict total production RSS under concurrent traffic.
- No database migration is required.

## [custom-v1.0.33] - 2026-11-05

### Fixed

- Expose the `service_tier` passthrough switch for advanced-custom channels, including its settings navigation and configured indicator. Preserve `allow_service_tier` when creating or updating these channels instead of deleting it on save, allowing client-supplied `service_tier: "priority"` to reach compatible upstreams such as xxgate when enabled.
- Keep service-tier passthrough disabled by default. Enabling the switch preserves the client's requested tier without automatically upgrading requests that omit `service_tier`.

### Compatibility

- No database migration is required. Enable **Allow service_tier passthrough** under the channel's **Advanced Settings → Field passthrough controls** after updating the frontend; the existing backend already supports this setting.
- Advanced-custom adaptor and relay-common tests, 12 frontend tests, TypeScript checks and lint passed. Live xxgate fast-mode behavior has not been revalidated for this change.

## [custom-v1.0.32] - 2026-11-05

### Fixed

- Recognize Codex `response.interrupt` control frames immediately, including while a response is streaming or another create is queued. Return a correlated `response.interrupt.failed` acknowledgement for this sequential relay's unsupported interruption mode, allowing Codex's new-input drain path to finish the current response and continue on the same connection instead of receiving a fatal `response.create` validation error. This fallback does not interrupt upstream generation immediately.
- Serialize downstream WebSocket writes from response streaming and control acknowledgements, keep interrupt frames out of billing and the bounded create queue, and distinguish unsupported events from malformed JSON and background-generation requests.

### Compatibility

- No database migration is required. Immediate upstream interruption and native mid-turn steering remain unsupported; the fix preserves Codex's sequential continuation behavior without reporting a false interruption success.
- Relevant backend tests and WebSocket race checks passed. A real xxgate probe sent the Codex interruption event after `response.created`, received the nonfatal acknowledgement, completed the original response, and continued successfully on the same socket. Exactly two consume records were written for the two generations, and the temporary probe token was revoked.

## [custom-v1.0.31] - 2026-11-05

### Added

- Add native WebSocket relay at `GET /v1/responses`, with WebSocket connections on both sides. Support sequential `response.create` turns, `generate: false` warmup and `previous_response_id` continuation for OpenAI-compatible, New API, Sub2API, Codex and advanced-custom channels whose matching route requires no protocol conversion.
- Apply authentication, model restrictions, request limits and billing independently to each turn. Keep the upstream connection, channel and enabled key bound to the downstream session; recheck channel access and reject changed credentials or endpoints instead of silently losing continuation state. Cancel upstream work when the client disconnects and never automatically replay an interrupted turn.
- Add isolated blue/green application deployment with a separate master Worker, per-color private gateway networks, online backup and rollback tooling, and a database-free `/api/health` endpoint. Keep the previous color available while existing streams drain.

### Changed

- Share one weekly free leaderboard change across display name, Challenger title and avatar. Each additional changed field consumes a rename card, and insufficient cards roll back the entire update. Update the frontend cost explanation and translations accordingly.
- Run group-ratio webhook delivery only on master nodes and add four composite log indexes for user/owner, log type, ID and creation-time lookups.

### Fixed

- Preserve explicit zero request parameters and warmup flags across the WebSocket transport. Reject oversized `max_output_tokens` before forwarding, including on subsequent turns, and reject advanced-custom protocol-conversion routes even when body passthrough is enabled.
- Reuse Responses token and tool accounting across SSE and WebSocket streams. Settle incomplete-response usage and interrupted tool calls, preserve authoritative zero usage, and saturate untrusted streaming token counters with the existing billing audit markers before arithmetic can overflow.

### Compatibility

- WebSocket support itself requires no database migration. This release also includes log indexes added by normal master-node migration; traffic-serving slave nodes do not create them. See [the deployment runbook](deploy/README.md) for the full release workflow.
- WebSocket sessions process turns sequentially; concurrent multiplexing, background generation and personal channels are not supported. Personal-channel outbound SSRF protections remain enforced.
- Relevant controller, relay, middleware, router, service and advanced-custom tests passed, together with WebSocket race checks and backend builds. An isolated green instance based on `custom-v1.0.30` plus the WS patch completed a real xxgate warmup and continuation on one socket, returned HTTP 400 for an oversized token limit, completed an HTTP Responses control request, and recorded separate usage charges. Public traffic remained on blue, and the temporary probe token was revoked. That live check did not exercise the additional log-index migrations or leaderboard changes included in this tag.

## [custom-v1.0.30] - 2026-11-04

### Fixed

- Send stable `session_id` and `conversation_id` headers on authenticated Chat-to-Responses conversions so upstream gateways such as xxgate can establish session-to-account bindings instead of treating every request as stateless. Derive a UUID v5 from the resolved session/cache key, authenticated user ID and API token ID, preserving session reuse while isolating different callers and tokens.
- Reset conversion-specific session affinity when initializing a channel attempt, preventing retries on native-protocol channels from inheriting a previous conversion's session headers. Preserve the existing cache-key priority and leave the original client request unchanged.

### Compatibility

- No database migration is required. Native Responses requests do not receive this generated session identity. Stable bindings do not prevent upstream failover when an account becomes unavailable or routing constraints change.
- Service, channel, OpenAI/advanced-custom adaptor and relay regression tests passed, including UUID format, caller isolation, conversation continuation and retry reset checks. Before switching the generated identity's textual format to UUID v5, three real requests through the local affinity fix to xxgate shared one account and binding with `stateless: false`; the second and third each hit 13,568 of 13,683 input tokens. The final UUID format passed regression tests but has not yet been revalidated against the live upstream.

## [custom-v1.0.29] - 2026-11-03

### Added

- Generate a stable `prompt_cache_key` when Chat Completions requests are converted to Responses without a client-supplied key. Hash a versioned, structured seed containing the model, system/developer instructions, tools, tool choice, reasoning effort, user field and first user message. Appended conversation turns, tool results, output limits and per-request metadata do not change the key.
- Prefer trimmed `session_id`, then `conversation_id` request headers over the body cache key on the host Chat-to-Responses bridge. Empty headers fall back to the body key and then content-derived generation. Apply the same priority to global-policy and advanced-custom conversions without mutating the original client request.

### Compatibility

- No database migration is required. Explicit body keys remain unchanged when no non-empty session header is present. Native Responses requests are not overridden by this header policy. Conversion routes that internally pass through Chat also receive the content-derived fallback; generated keys contain a SHA-256 digest rather than prompt text.
- DTO/conversion and host service/relay tests, independent `relaykit` builds and root builds passed. Local mock end-to-end checks verified generated keys and session-header precedence at the upstream Responses endpoint, plus preserved cache counts in client usage and persisted logs. Real WorkBuddy cache-hit behavior still requires validation after deployment; stable keys do not guarantee upstream cache hits.

## [custom-v1.0.28] - 2026-11-03

### Fixed

- Preserve Responses cache-read, cache-write and modality token details when normalizing OpenAI billing usage for settlement and consume logs. Fill missing prompt details from input details without overwriting existing non-zero values, and fall back to the legacy `prompt_cache_hit_tokens` field when needed.
- Ignore all-zero OpenAI billing snapshots, including empty input-detail objects, so valid top-level usage remains available for settlement.
- Merge partial Responses-to-Chat stream usage and matching OpenAI billing snapshots. Later events that omit cache details no longer erase earlier counts; subsequent non-zero counts update the accumulated usage without modifying the original billing snapshots.

### Compatibility

- No database migration is required. The fix applies to new requests after deployment; historical logs, charges and balances are not rewritten. Long-lived cache pricing, cache subtype breakdowns and interrupted-stream settlement changes are outside this release.
- Service, OpenAI/advanced-custom relay, DTO and conversion regression tests passed, together with the independent `relaykit` build and root build. A regression using 30,783 input tokens, 30,336 cached tokens and 373 output tokens now settles at 957 quota instead of 8,162 under the tested expression and group ratio. Local mock streaming checks verified that client usage and all three persisted consume logs retain cache counts when the terminal event omits them.

## [custom-v1.0.27] - 2026-11-03

### Fixed

- Backport upstream Chat Completions to Responses conversion fixes: preserve `prompt_cache_key`, presence/frequency penalties (including explicit zero), image detail and JSON Schema property order. Use `auto` for missing or unrecognized image detail rather than injecting `high` while parsing messages.
- Flatten file input into Responses `filename`, `file_data` and `file_id` fields. Give an explicitly supplied `max_completion_tokens` precedence over `max_tokens`, including zero, and isolate the new penalty fields when cloning requests for retries.

### Compatibility

- No database migration is required. Presence/frequency penalties are extensions for compatible upstreams, not official OpenAI Responses parameters. This backport does not include the upstream reasoning/billing refactors or add `prompt_cache_retention` forwarding.
- Conversion/DTO regression tests, host OpenAI/advanced-custom relay tests and the independent `relaykit` build passed. Local mock checks verified cache-key preservation, omission and repeatability. Three real requests through the cache-key-patched local service to xxgate used 13,683 input tokens each; the second and third reported 13,568 cached tokens. This verifies that tested path, not a general cache-hit guarantee.

## [custom-v1.0.26] - 2026-11-01

### Added

- Persist consumption-query summaries in the database by Beijing calendar month, group, owner snapshot and consuming user. The first query backfills historical requests in batches of 500 with a committed checkpoint; interrupted builds resume without restarting the month.
- Store each request's last applied contribution and durable attribution. Settlement changes and refunds mark only affected requests for incremental correction; duplicate notifications do not double count, late consume logs repair missing attribution, and conflicting owners fail closed.
- Show the last committed summary update time in the consumption query. Document the storage model, migration requirements and controlled-import repair path in [persistent consumption summaries](docs/consumption-query-cache.md).

### Changed

- Query persisted monthly aggregates instead of rescanning every request for each filter combination. Completed summaries survive process restarts and raw-log retention without TTL-based rebuilds. Group/user dimensions, funding-source filters and per-group exclusions retain owner access boundaries.
- Commit aggregate deltas, request contributions, dirty-flag acknowledgements and backfill progress together. Reporting updates preserve original settlement amounts and billing timestamps; monthly accounting's separate snapshot-window calculation remains unchanged.

### Compatibility

- Both startup migration paths add `consumption_months`, `consumption_attributions`, `consumption_contributions` and `consumption_aggregates`, plus `postpaid_settlements.consumption_dirty` and its month lookup index. Run migrations before serving traffic and upgrade all writers; instances that skip migration need these schema changes applied explicitly.
- Controlled imports or direct SQL repairs must mark affected request IDs dirty. The first query still needs the available historical settlements and logs; missing historical attribution is not invented. Do not delete reporting checkpoints or contributions as disposable cache data.
- Relevant model/controller/service regression tests, persistence race checks, four frontend tests, TypeScript, lint, and frontend/backend builds passed. Local SQLite checks verified first-build persistence, restart reuse, indexed incremental lookup, owner isolation, and unchanged wallet balances and original settlement timestamps. Live MySQL/PostgreSQL validation has not been performed.

## [custom-v1.0.25] - 2026-11-01

### Added

- Add a unified consumption query with Beijing calendar-month, group, user ID and wallet/subscription source filters. Switch between group and user summaries, drill into a group's users, and view matching totals, request counts and paginated results.
- Support independent user exclusions for each group across both summary dimensions. Show group-owner IDs and retain zero-consumption rows after exclusions so their filters remain editable. Administrators can query all groups; owners can query only requests attributed to their own groups by the recorded ownership snapshot.
- Add saved group exclusions to monthly accounting. Deduct only the selected groups' wallet consumption, without deducting excluded users twice, and show the excluded amount separately. Original wallet balances and accounting snapshots remain unchanged.

### Changed

- Replace the separate group-consumption and administrator monthly-user tables with one query interface. Keep monthly accounting as a separate section below it and provide translations in all seven languages.
- Reconcile request attribution from usage logs with net wallet/subscription settlement amounts, deduplicating repeated logs and preserving refunds. Missing or conflicting attribution and cross-period settlements/refunds require reconciliation instead of producing a definitive adjusted accounting figure.

### Fixed

- Prevent consumption filters from collapsing under container sizing, apply the current filters when searching or refreshing, and display the result month explicitly.

### Compatibility

- No database migration is required. Historical group queries depend on retained consume logs with request IDs and owner snapshots, together with postpaid settlement records; unavailable attribution is not inferred from users' current groups. Exclusions in the consumption query are temporary query filters, while accounting group exclusions are saved separately.
- Relevant backend regression tests, nine frontend tests, TypeScript checks, lint, and frontend/backend builds passed. Local administrator and owner-account checks verified matching totals across dimensions, combined filters, group drilldown and owner isolation. Live MySQL/PostgreSQL validation has not been performed.

## [custom-v1.0.24] - 2026-11-01

### Added

- Allow current Challenger users to customize their leaderboard title and avatar independently. Titles accept 1–10 Unicode characters; each changed item consumes one rename card without using the weekly free rename. Saved titles and avatars remain visible after demotion, while further edits require Challenger rank.
- Add PNG/JPEG avatar uploads with a 2 MB file limit, a 4-megapixel limit and a 4096-pixel maximum side. Crop uploads to a square and re-encode them as 128×128 JPEG avatars with metadata removed. Show customizations on the podium, desktop table and mobile cards, with editing controls and translations in all seven languages.
- Support user exclusions and credit balances in monthly accounting, including an exclusion-management interface.

### Changed

- Unify calling-user and channel views in personal usage logs, including filters and mobile presentation, while preserving group-owner access boundaries.
- Save cosmetic changes, rename-card deductions and audit events in one transaction. Unchanged values do not consume cards; failed saves and insufficient balances roll back the complete update.

### Compatibility

- Add nullable `custom_title` and `avatar_image` columns to `leaderboard_entries` through the existing startup migration paths. Existing profiles retain their default appearance until customized. Instances that skip startup migrations must add these columns before running this version.
- Relevant backend regression tests, 41 leaderboard frontend tests, TypeScript checks, lint, and frontend/backend builds passed. Local multi-account testing verified independent deductions, upload handling, insufficient-card rejection and retained customizations after demotion; user acceptance testing passed. Live MySQL/PostgreSQL migration validation has not been performed.

## [custom-v1.0.23] - 2026-10-28

### Added

- Added user-owned `custom-` groups with independently managed ratios, personal channel drafts, and administrator approval of exact submitted revisions. Published channels continue serving while changes await review.
- Added personal-group and channel-review pages, searchable upstream model selection, provider defaults, and seven-language UI text. Personal channels support OpenAI-compatible, Anthropic, Gemini and New API HTTP inference; model mapping is not supported.
- Allow group owners to view requests served by their groups, including calling usernames, while hiding other callers’ tokens, IP addresses, request content and debugging metadata. The user column is hidden by default in personal log views and can be enabled manually.

### Fixed

- Warn when a personal channel base URL ends in `/v1` or `/v1/`, using the administrator channel warning and an inline reminder to avoid duplicate version paths.
- Protect model discovery and personal inference with public-network validation; prevent saved credentials from being reused at changed destinations and prevent draft publication through ordinary channel editing.

### Compatibility

- Existing billing and settlement remain in use; revenue sharing remains outside the application. New group/channel revision tables and ownership columns require startup migrations. See [personal groups](docs/personal-groups.md).
- SQLite regression tests and local multi-account calls verified approval, billing, caller visibility and isolation. MySQL/PostgreSQL live migration validation has not been performed. The local test database encountered an existing SQLite DDL parser error on repeat startup migration and currently runs with migration skipped (`NODE_TYPE=slave`); investigate this limitation before upgrading an existing deployment.

## [custom-v1.0.22] - 2026-10-25

### Added

- Support direct delivery to WeCom robot webhook URLs from group-ratio settings. Automatically send Markdown notifications with the event time, changed groups, and old/new ratios; no signing secret is required. Added setup guidance in all seven interface languages.
- Keep notifications within WeCom's 4096-byte limit by preserving complete change lines and summarizing omitted groups. Full events remain available in delivery records, and group names are escaped to prevent unintended Markdown or mentions.

### Fixed

- Check WeCom's `errcode` as well as HTTP status before marking a delivery successful. Rejected or malformed responses use the existing automatic and manual retry flow, with credential-free error summaries.

### Compatibility

- Existing generic JSON webhooks and optional HMAC signatures retain their behavior. No database migration is required; queued events targeting WeCom are formatted when delivered.
- Relevant backend and frontend regression tests, TypeScript, lint, formatting, and frontend/backend builds passed. Two sample Markdown notifications were accepted by a real WeCom robot without modifying group ratios. See [group-ratio webhooks](docs/webhooks/group-ratio.md).

## [custom-v1.0.21] - 2026-10-25

### Added

- Added root-managed, one-time group-ratio changes in the group-ratio settings page. Select an existing group, a non-negative target ratio, and a Beijing date/time (UTC+8), with pending-plan cancellation and execution history. Changes remain in effect until changed again; recurring schedules and automatic restoration are not implied. See [scheduled group-ratio changes](docs/group-ratio-schedules.md).
- Persist schedules across restarts and apply overdue changes chronologically. Update only the target group's latest base ratio, preserving unrelated edits and existing group-specific overrides. Commit the ratio, configuration alias, webhook event, and completion record together; retry rolled-back database failures and mark deleted target groups as failed.
- Added English and Simplified Chinese interface text, nine frontend tests for time conversion and administrator interactions, and backend coverage for scheduling boundaries, cancellation, duplicate prevention, recovery, ordering, and atomic webhook delivery creation.

### Fixed

- Replaced reflection-based Responses request deep copies with typed cloning and bulk raw-JSON byte copies. Keep nested options and scalar pointers independent between upstream attempts, preserving explicit zero/false values and preventing model mapping or reasoning changes from contaminating retries.
- Skip conversation-body cloning on passthrough requests while preserving original request bytes and model-mapping metadata. Local Apple M4 benchmarks using the production request type reduced 1 MiB cloning from approximately 42 ms and 1.05 million allocations to 0.048 ms and three allocations; these are copy-operation measurements, not end-to-end latency guarantees.

### Compatibility

- Added `group_ratio_schedules` through both startup migration paths using GORM operations for SQLite, MySQL, and PostgreSQL. Persistence and recovery were tested with SQLite. No production schedules are created automatically.
- Primary nodes check for due plans every second; other instances retain the existing `SyncOptions` propagation interval. Existing base ratios, recharge ratios, special overrides, and retained request data are preserved on upgrade.
- Relevant backend and frontend tests, DTO race checks, TypeScript checks, lint, frontend/backend builds, and the independent `relaykit` build passed.

## [custom-v1.0.20] - 2026-10-21

### Added

- Added an XXSwitch import action to the API key menu, supporting Codex Responses, Codex Chat Completions, and Claude Anthropic providers. Users can edit the provider name and server address and optionally supply up to 100 comma-separated models.
- Reuse the authenticated complete-key endpoint before opening the import dialog, then launch `xxswitch://v1/import` synchronously on user submission. Import defaults to disabled, with final review and confirmation handled by XXSwitch.
- Normalize the `/v1` suffix for the selected application while preserving deployment path prefixes. Validate server URLs, provider-name length, API-key byte length, model count, and the 16 KiB encoded-link limit; links contain only supported protocol fields.
- Added translations for all seven locales and 32 regression tests covering URL encoding, application formats, validation boundaries, accessible errors, explicit submission, and cancellation.

### Compatibility

- This is a frontend integration using existing token APIs; no backend API or database migration is required. Existing CC Switch integration is preserved. XXSwitch must be installed with its protocol handler registered.
- Frontend tests, TypeScript checks, lint, formatting, production build, and the backend build passed. Verified the menu and import dialog on a local deployment; system-level protocol handoff was not exercised during automated validation.

## [custom-v1.0.19] - 2026-10-21

### Added

- Automatically publish a must-read timeline announcement for the first eligible historical Challenger (最强王者), including a one-time backfill at startup. Candidates who reach the tier on the same day are ordered by the leaderboard's rank value, total score, and entry ID. Publication respects participation, exclusion, account status, and public or anonymous display names.
- Manage automatically generated announcements in the existing announcement settings: edit content, change the must-read option, or delete the item. A durable event receipt prevents retries, restarts, or deletion from publishing the same milestone again; stale settings saves preserve announcements published after the editor was loaded.
- Added standalone Grandmaster and Challenger crest artwork and a staged promotion animation: the old crest dissolves, energy draws metal fragments inward, the new crest forms and unfolds its wings, then a light strike, recoil, and highlight finish the entrance. Gold and red confetti starts only after the entrance completes and repeats until the announcement is closed.

### Changed

- Refined the reminder layout with centered short announcements, a compact close button, and independently scrolling formatted content. Removed the visible generic must-read heading, publication timestamp, and dismissal explanation; an accessible dialog title remains available to screen readers.
- Respect reduced-motion preferences by showing the complete static crest without effects. A failed previous-rank image falls back to the static Challenger crest, and settings refreshes do not restart an active entrance animation.

### Compatibility

- Added the `automatic_announcements` table through both startup migration paths. Persistence uses GORM operations compatible with SQLite, MySQL, and PostgreSQL; database behavior was tested with SQLite. The publication worker runs on primary nodes and stops after the milestone has been published.
- Existing per-account dismissal behavior is preserved. Ordinary announcements do not receive the promotion effects. Rank scoring, promotion requirements, and user balances are unchanged.

## [custom-v1.0.18] - 2026-10-21

### Added

- Added a per-item must-read option for timeline announcements. Published announcements open automatically when authenticated users enter the console, with a check every minute for users already online.
- Users can close an announcement directly, including with Escape. Dismissals are persisted per account and announcement revision, so the same version stays dismissed across browsers while new or edited announcements appear again. Multiple pending announcements are shown one at a time.
- Added translations for all seven locales and regression coverage for administrator settings, account isolation, duplicate dismissals, edited or removed announcements, publication dates, keyboard dismissal, and save-failure retries.

### Compatibility

- Added the `announcement_reads` table through the standard and fast startup migration paths using GORM operations compatible with SQLite, MySQL, and PostgreSQL. Dismissal persistence was tested with SQLite.
- Existing timeline announcements remain optional unless marked must-read. Disabled announcements and announcements with a future publication date do not trigger reminders. The global single Notice is unchanged.
- Announcement backend and frontend tests, TypeScript checks, lint, and frontend and backend builds passed.

## [custom-v1.0.17] - 2026-10-18

### Changed

- Updated all nine leaderboard tier names to four-character Chinese titles: 坚韧黑铁, 英勇青铜, 不屈白银, 荣耀黄金, 华贵铂金, 璀璨钻石, 超凡大师, 傲世宗师, and 最强王者. Updated backend rank labels, Simplified and Traditional Chinese translations, and rank progression descriptions.

### Compatibility

- Continue recognizing legacy two-character tier labels when resolving badge artwork from cached responses or historical records. Tier keys, divisions, scoring, and promotion rules remain unchanged.
- Rank engine tests, frontend badge tests, TypeScript checks, and lint passed.

## [custom-v1.0.16] - 2026-09-30

### Added

- Added eight monthly honor titles and five achievement badges. Each complete recap awards one main title and up to two badges using recorded usage, with decisions and supporting metrics persisted in the snapshot. Value Connoisseur takes priority when the unrounded monthly multiplier is strictly below 0.15 against a 0.25 baseline.
- Added honor details to the recap and the main title to downloadable keepsake posters, with translations for all seven locales. See [monthly recap rules](docs/monthly-recap.md).

### Changed

- Aligned monthly recaps with the main application's page layout, typography, cards, and theme variables. Light and dark modes now follow the site theme, with compact desktop columns and a single-column mobile layout.

### Fixed

- Calculate the estimated 1.0-rate reference price directly from historical base unit prices and token usage, including cache reads/writes and recorded tool fees, instead of dividing charged quota by the group ratio. Zero-rate requests now contribute to the reference price when historical pricing is available.
- Use recorded expression tiers, legacy token-price ratios, or per-call prices without consulting current price settings. Group discounts and request speed multipliers are excluded from the base reference price. Ambiguous tiers, unavailable dynamic prices, and unsupported usage details remain explicitly unpriced.

### Compatibility

- Existing snapshots are preserved and display a legacy-pricing notice. Administrators must explicitly recalculate them to apply `pricing_version=2` and evaluate honors; rebuilding requires retained logs. No database schema change or balance adjustment is involved.
- Verified pricing boundaries, free usage, cache and tool charges, snapshot persistence, honor priorities, and frontend rendering/export behavior. Frontend type checks, lint, production build, and the backend build passed.

## [custom-v1.0.15] - 2026-09-30

### Changed

- Monthly recaps now open only after the Beijing calendar month ends and default to the previous month. Both the page and API reject current and future months.
- The first request calculates and persists a complete recap by user, month, and rule version. Later requests read the saved snapshot, shared by the user and administrators, rather than rescanning logs. Empty and incomplete recaps are also saved with their existing completeness indicators.

### Added

- Added administrator-only recap recalculation with a confirmation identifying the user and month. A successful rebuild replaces the snapshot; failed rebuilds preserve the previous result.
- Added database leases to coordinate first-time calculations across instances, recover interrupted builds, and prevent stale calculations from overwriting another worker's result.
- Added translations for all seven locales, snapshot lifecycle and access-control regression tests, and coverage for month selection and the rebuild confirmation flow. See [monthly recaps](docs/monthly-recap.md).

### Compatibility

- Added `monthly_recap_snapshots` through the standard and fast startup migration paths for SQLite, MySQL, and PostgreSQL. Snapshots are generated on demand; no automatic historical backfill is performed.
- First calculation and explicit recalculation depend on retained logs. Deleted logs cannot be recovered, and late-arriving records require an administrator rebuild to appear in an existing snapshot. Rebuilding after log cleanup can reduce the reported usage.
- Honor titles remain outside this release.

## [custom-v1.0.14] - 2026-09-30

### Added

- Added a personal monthly usage recap combining the `gpt-pro` and `gpt优惠` groups by Beijing calendar month. The story-style page includes model preferences, input/output and cache tokens, daily and hourly activity, active days, consecutive-day streaks, and recorded consumption.
- Added historical 1.0-rate cost estimates and an aggregate effective multiplier, with per-model details, CSV export, and a downloadable keepsake poster that excludes spending amounts.
- Added administrator user search and pagination for viewing individual users' monthly recaps. Ordinary users can access only their own recap.
- Added root-managed group-ratio webhooks with optional HMAC-SHA256 signing, persisted delivery records, automatic retries, and manual retry of failed deliveries. See [group-ratio webhooks](docs/webhooks/group-ratio.md).
- Added translations for all seven supported locales and regression coverage for recap calculations, access control, user selection, exports, and webhook behavior.

### Compatibility

- Recaps use retained request logs and their recorded group ratios; historical 1.0-rate amounts are site-price estimates, not independently verified provider list prices. Incomplete history or unpriced requests suppress the overall effective multiplier. The current month remains provisional, and deleted logs are not backfilled.
- Monthly recaps require no new database tables. Webhook delivery records use the existing additive migration paths for SQLite, MySQL, and PostgreSQL. Webhook receivers must handle duplicate and out-of-order events.
- Monthly honor titles, including the proposed below-0.15 multiplier award against a 0.25 baseline, are not included in this release.

## [custom-v1.0.13] - 2026-09-22

### Added

- Added administrator monthly accounting with immutable redemption receipts, monthly wallet-balance snapshots, and paginated per-user snapshot details. Reports distinguish consumption income from booked income and apply a one-time opening-balance reversal to October 2026 without changing user balances.
- Added per-user concurrent-request and rolling-window rate limits under System Settings → Security. Policies follow the user's group, with a default request pool and optional isolated Key-group pools; multiple Keys in the same pool share that user's limits.
- Added translations for all seven supported locales and regression coverage for monthly accounting, request-limit configuration and enforcement, and editing users with negative balances.

### Fixed

- Administrators can now save group and profile changes for users with negative wallet balances. The read-only balance no longer fails non-negative form validation, and profile updates do not submit or overwrite wallet balances.

### Compatibility

- Monthly accounting starts at midnight Beijing time on October 1, 2026; the November 1 snapshot completes the first October report. Upgrade all nodes and complete database migrations before the cutover, keep a primary node running, and disable delayed batch balance updates. New receipt, snapshot, and snapshot-detail tables use the existing migration paths; historical receipts and missed snapshots are not backfilled.
- Accounting assumes paid redemption codes are the source of wallet funding and one displayed balance unit represents CNY 1. Missing, late, or otherwise flagged snapshots require review; TOKENS display mode does not create financial snapshots. See [monthly accounting](docs/monthly-accounting.md) for the income formula and reconciliation requirements.
- Existing model rate limits remain active until the new request-limit policy is first saved. Saving the new policy replaces those legacy limits; saving an empty policy explicitly disables the new limits. Other API/IP limits remain independent.
- Request limits use local counters without Redis and require shared Redis across multiple instances. Exceeded limits return HTTP 429; an unavailable shared counter returns HTTP 503. Streaming requests retain concurrency slots until completion, while asynchronous tasks occupy slots only during HTTP handling. See [user request limits](docs/user-request-limits.md) for pool selection and deployment details.

## [custom-v1.0.12] - 2026-09-17

### Added

- Record the model reported by upstream Chat Completions and Responses APIs, including streaming, buffered streaming, and conversions between the two protocols.
- Show the upstream response model in request-log details for both administrators and users. When it differs from the requested model, show the returned model and a difference indicator directly in the log list.
- Added translations for all seven supported locales and regression coverage for model capture, omitted stream fields, channel retries, user-log visibility, and matching/mismatching model display.

### Changed

- Matching response models preserve the original model badge without an extra icon or popover. Existing channel-mapping indicators remain available.

### Compatibility

- The response model is stored separately in log metadata; request models, channel mappings, and billing behavior are unchanged. No database schema migration is required.
- Earlier logs and responses without a model remain supported without inferring a response model. Historical logs are not backfilled.

## [custom-v1.0.10] - 2026-09-16

### Added

- Added monthly wallet-consumption rebates with administrator calculation, review, and explicit issuance from subscription management. Eligible spending above $750 earns 5% of the whole month's wallet consumption; spending above $1,500 earns 10% instead. Approved rebates grant a one-year subscription without periodic quota resets.
- Added current-month wallet, subscription, and total consumption to the personal wallet, plus a searchable, paginated administrator view that includes users with no consumption.
- Added the ECLIPSE II game to the Game Center with its supplied artwork and an external launch link to https://d2r.xxcd.top in a new tab. Added translations for all seven supported locales.

### Changed

- Administrator quota grants now issue a one-year subscription instead of modifying wallet balance. The quota-grant action no longer accepts subtraction or balance overrides.
- Subscription views now distinguish monthly rebates, weekly lottery rewards, administrator grants, and purchased plans.

### Compatibility

- Monthly consumption uses net funding amounts from primary-database postpaid settlement records and Beijing calendar-month boundaries. Subscription spending and violation charges do not earn rebates; historical consumption without funding-split records is not backfilled.
- Rebate approval rechecks the reviewed bill revision and current consumption. Issuance is transactional and idempotent; later refunds or adjustments flag discrepancies for manual review rather than automatically issuing or reclaiming quota. Ambiguous legacy Midjourney refunds block issuance pending review.
- Background reconciliation does not issue rewards automatically. Existing issued rebate snapshots remain available for auditing.
- Added the monthly rebate table and settlement start-time index through the existing migration paths.
- ECLIPSE II remains independently hosted with its own accounts and saves; the new entry does not integrate game authentication or billing.

## [custom-v1.0.9] - 2026-09-14

### Changed

- Weekly leaderboard lottery claims now grant a standalone reward subscription that expires seven days after claiming, instead of increasing wallet balance.
- Weekly lottery pages show the subscription reward, expiry time, and a link to view reward subscriptions in the wallet.

### Added

- Draw records now link to the issued subscription and retain the reward amount, quota, completion time, and subscription expiry for auditing.
- Regression coverage for subscription spending and expiry, duplicate claims, failed-draw retries, transaction rollback, and legacy reward display.

### Compatibility

- Existing completed wallet rewards remain unchanged and are not converted or reissued. Pending opportunities grant subscriptions when claimed after the update.
- Subscription issuance and the completed draw are committed in one transaction; repeated claims do not issue another subscription or extend its expiry.
- The new draw columns use the existing additive GORM migration path for SQLite, MySQL, and PostgreSQL.

## [custom-v1.0.6] - 2026-08-31

### Added

- Added admin-only custom subscription grants that do not require or expose a public subscription plan.
- Added fixed entitlement start and end times, IANA time zones, and anchored hourly, daily, weekly, or monthly quota refresh intervals.
- Added negotiated USD price snapshots, internal admin notes, grant auditing, schedule previews, and per-subscription quota resets.

### Changed

- Custom subscription quota is entered in USD and converted with the same quota conversion used by existing subscription plans.
- Active subscription checks now require `start_time <= now < end_time`, preventing future subscriptions from funding requests early.
- Subscription pre-consume, postpaid settlement, background reset, self-service queries, and admin queries now support custom subscription instances.
- Self-service responses keep internal grant notes private, while admin subscription responses include grant metadata.

### Compatibility

- Existing public plans and plan-based subscriptions keep their existing API routes and behavior.
- Custom subscriptions use `plan_id: 0` and `source: admin_custom`; remaining quota is still `amount_total - amount_used`.
- Database migration is additive and runs through the existing GORM migration path for SQLite, MySQL, and PostgreSQL.
