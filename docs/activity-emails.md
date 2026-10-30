# Activity email designs

Implemented on `design/notification-emails` and deployed as Liara `v19` on 30 October 2026. See the [deployment record](liara-deployment.md). No test message was sent to an inbox.

The existing five non-login emails now have Persian RTL HTML and matching plain text:

| Email | Main action | Unsubscribe category |
| --- | --- | --- |
| Place added | Open list | Added places |
| Place removed | Open list | Removed places |
| Moved to visited | Open list | Status changes |
| Returned to unvisited | Open list | Status changes |
| Weekly reminder | Open a suggested place's list, or all lists | Weekly reminder |

`src/lib/core/activity-email.ts` follows the OTP's white background, tea-glass icon, black type, generous spacing and support footer. Layout uses presentation tables and inline styles, with no scripts, web fonts or essential images. Buttons and suggestion links lead to existing list pages. There are no new email triggers, database changes or notification preferences.

Status copy describes the resulting state because editing or removing an existing visit can also change a place's status. Removal copy derives its recovery window from `config.restoreDays` and explains that restoring requires permission to delete places. Weekly suggestions retain the existing ranking and three-place limit; the email makes no personalized recommendation claim.

## Review locally

Run `node scripts/preview-activity-emails.mjs`, then open `output/activity-emails/index.html`. Select any of the five templates and desktop or mobile width. Individual HTML and text files are generated alongside the gallery. All sample data is fictional. The gallery disables email links; its unsubscribe URLs are unsigned preview placeholders. No mail transport, environment credentials, database or app server is loaded. Generated output is ignored by Git and deployment packaging.

Only the local previews embed the icon. Actual emails load the same public icon as OTP, and remain readable with images disabled. Gallery scripts and iframes are review controls only and are absent from email HTML.

Automated checks cover escaping, URL safety, matching text/HTML destinations, recovery copy, suggestion ordering, existing notification preferences and reminder cadence. Desktop and phone browser previews establish layout only; inbox delivery and rendering in Gmail, Outlook and other email clients remain unverified for these templates. Live application smoke checks passed after deployment; sending test messages requires a subsequent instruction.
