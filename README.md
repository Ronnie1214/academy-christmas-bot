# Academy Christmas Bot

A ready-to-deploy Discord bot with three slash commands:

- `/ping` — checks latency
- `/christmas` — sends a festive greeting
- `/help` — lists commands

## Local setup

1. Install Node.js 22+.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and add the bot token from the Discord Developer Portal.
4. Run `npm start`.

For fast command updates while testing, add your server ID as `GUILD_ID` in `.env`. Without it, commands register globally and Discord can take a while to show updates.

## Create and invite the Discord bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications), create an application, then open **Bot** and create/reset its token.
2. Keep the token secret. Put it only in `.env` locally or Render's `DISCORD_TOKEN` environment variable.
3. In **OAuth2 → URL Generator**, choose `bot` and `applications.commands`. Give the bot the permissions it needs (none are required for these slash-command replies), then open the generated URL to invite it.

## Free Render deployment

1. Put this project in a GitHub repository.
2. At [Render](https://dashboard.render.com/), select **New → Blueprint**, connect the repository, and deploy the `render.yaml` configuration.
3. Add a secret environment variable named `DISCORD_TOKEN` using the Render dashboard, then redeploy.

Render's Free web services offer 750 instance-hours each month and spin down after 15 minutes with no inbound HTTP/WebSocket traffic. Discord Gateway traffic should keep an active bot connected, but free hosting is suitable for a hobby bot—not guaranteed production uptime. See [Render's free-plan documentation](https://render.com/docs/free).
