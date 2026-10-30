# Run reminders externally and monitor missing completions independently

For issue #3, use a daily GitHub Actions authenticated POST and an independent Healthchecks.io success heartbeat, so a disabled or missing workflow can still raise an alert. Liara's documented cron integration targets its Next.js platform while this app is deployed as Docker; the external workflow avoids relying on that unverified integration or changing the application image. Activation remains owner-gated because it starts production mail; see [the activation procedure](../reminder-scheduling.md).
