const express = require("express");
const {
  Client,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
} = require("discord.js");

const token = process.env.DISCORD_TOKEN;
const port = Number(process.env.PORT || 3000);

if (!token) {
  throw new Error("DISCORD_TOKEN is required. Add it to .env locally or Render's environment variables.");
}

const commands = [
  new SlashCommandBuilder().setName("ping").setDescription("Check that the bot is awake."),
  new SlashCommandBuilder().setName("christmas").setDescription("Get a little festive cheer."),
  new SlashCommandBuilder().setName("help").setDescription("See the available Academy Christmas Bot commands."),
].map((command) => command.toJSON());

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const app = express();

app.get("/", (_request, response) => {
  response.status(200).send("Academy Christmas Bot is online. 🎄");
});

app.get("/health", (_request, response) => {
  response.status(client.isReady() ? 200 : 503).json({
    status: client.isReady() ? "ready" : "starting",
    bot: client.user?.tag ?? null,
  });
});

app.listen(port, () => console.log(`Health server listening on port ${port}`));

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);

  const rest = new REST({ version: "10" }).setToken(token);
  const route = process.env.GUILD_ID
    ? Routes.applicationGuildCommands(readyClient.user.id, process.env.GUILD_ID)
    : Routes.applicationCommands(readyClient.user.id);

  await rest.put(route, { body: commands });
  console.log(`Registered ${commands.length} slash commands${process.env.GUILD_ID ? " in the test server" : " globally"}.`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "ping") {
    await interaction.reply(`Pong! Gateway latency: ${client.ws.ping}ms.`);
    return;
  }

  if (interaction.commandName === "christmas") {
    const messages = [
      "🎄 Merry Christmas from Academy Christmas Bot!",
      "☃️ Snow much fun to see you!",
      "🎁 Wishing you a cozy, cheerful day!",
    ];
    await interaction.reply(messages[Math.floor(Math.random() * messages.length)]);
    return;
  }

  if (interaction.commandName === "help") {
    await interaction.reply("Try `/ping`, `/christmas`, or `/help`.");
  }
});

client.login(token).catch((error) => {
  console.error("Discord login failed:", error);
  process.exitCode = 1;
});
