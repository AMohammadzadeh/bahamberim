# Server logs

Application server logs are one JSON object per stdout line in production and development. Each has `level`, `time` (UTC ISO timestamp), `message`, `requestId`, and `route`; optional diagnostics live under `fields`. Background work outside a request uses `null` for the two request fields. Framework startup/build output is separate from application logs.

Proxy generates a fresh UUID, replaces incoming `x-request-id` and `x-log-route`, and returns `x-request-id` on the response. It forwards the ID and a route template into Next request headers. `logger.info|warn|error(message, fields?)` reads a Node AsyncLocalStorage scope established once by the Next adapter at `safe()` and route-handler boundaries. Awaited domain work inherits it, and Next binds all active async scopes when registering `after()` callbacks. No process-global request ID or context arguments through domain signatures are needed. Proxy records `request received`; successful actions record `action completed`; health checks record their result. Static assets are excluded except trailing-slash redirects.

Routes are allowlisted templates: list/place IDs and invite tokens are replaced, query strings are never logged, and unknown paths become `/[unmatched]`. Add a template in `src/lib/log-context.ts` when introducing a route that needs a more specific label.

The logger shares the error-reporting scrubber: nested sensitive fields, diagnostic strings, error messages, causes and stacks are scrubbed before serialization. Do not pass request bodies, raw service responses, credentials, cookies, headers, or user-entered content as diagnostics. Prefer service/status/error codes. An arbitrary unlabelled secret cannot be identified reliably from text. Logger serialization/output failures are swallowed; they must not change the request result. The mock email console dump is development-only, even if mock mail is selected in production.

To follow a request locally, read its `x-request-id` response header and search stdout for that exact `requestId`. `e2e/logging.spec.ts` does this against a production build for concurrent health requests and a real sign-in action. After deployment, the same check in Liara is tracked in [#171](https://github.com/AMohammadzadeh/bahamberim/issues/171). External log storage and shipping are outside #26.

## Mail outcomes

`mail outcome` records contain only kind, outcome (`smtp_accepted` or `failed`), elapsedMs (bounded to one day), and category. Acceptance means the SMTP server accepted the message, not inbox delivery. Configuration construction failures use kind `configuration` because no message exists yet. These count failed mailer constructions, not lost emails: `withUser` constructs a mailer for every authenticated action, including actions that send no mail. Keep this kind separate from message-send counts. `elapsedMs` measures end-to-end send time, including the budget database transaction and the SMTP call; it is not isolated provider latency. Mock outbox sends are excluded. Budget refusals have category `quota`; malformed budget settings use `configuration`. Unknown database failures remain `unknown`. No provider exception or recipient identifier is passed to logs or reporting.

To aggregate retained raw stdout exported from Liara, use an inclusive UTC start and exclusive UTC end. Supply full UTC ISO timestamps with milliseconds, matching the application log format. This command skips framework banners, malformed lines and JSON values that are not objects; it filters the time range before grouping:

```sh
jq -R -s --arg start '2026-11-08T00:00:00.000Z' --arg end '2026-11-09T00:00:00.000Z' '
  [split("\n")[] | fromjson? | objects
   | select(.message == "mail outcome")
   | select(.time | type == "string")
   | select(.time >= $start and .time < $end)]
  | group_by([.fields.kind,.fields.outcome,.fields.category])
  | map({kind:.[0].fields.kind,outcome:.[0].fields.outcome,category:.[0].fields.category,
         count:length,meanMs:(map(.fields.elapsedMs)|add/length),maxMs:(map(.fields.elapsedMs)|max)})
' recent-server.jsonl
```

The existing error integration receives a newly constructed constant error after five failures of any category within a process-local fixed five-minute window, at most once in that window. This is not a sliding window: four failures just before a reset and four just after it can leave eight failures within five minutes unsignalled. Success does not reset the count. Windows reset lazily on the next outcome; restarts reset state, replicas each have their own allowance, and low-volume failures may never reach the threshold. This is an aggregate failure signal, not per-recipient alerting. Error integration configuration, SDK sampling and log retention determine coverage; there is no durable counter or delivery tracking. Export logs before the hosting retention expires; missing logs cannot be reconstructed. Live paging belongs to #23 and is not configured here. Dedicated real SMTP staging verification remains tracked in #230.
