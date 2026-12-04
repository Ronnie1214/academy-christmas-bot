const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const { Client, ContainerBuilder, Events, GatewayIntentBits, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags, PermissionFlagsBits, REST, Routes, SlashCommandBuilder, TextDisplayBuilder } = require("discord.js");

const token = process.env.DISCORD_TOKEN;
const port = Number(process.env.PORT || 3000);
const countdownChannelId = process.env.COUNTDOWN_CHANNEL_ID;
const imageName = process.env.COUNTDOWN_IMAGE_NAME || "christmas-countdown.webp";
const imagePath = path.join(process.cwd(), imageName);
if (!token) throw new Error("DISCORD_TOKEN is required.");

const commands = [
  new SlashCommandBuilder().setName("ping").setDescription("Check that the bot is awake."),
  new SlashCommandBuilder().setName("christmas").setDescription("Get a little festive cheer."),
  new SlashCommandBuilder().setName("countdown-refresh").setDescription("Refresh the Christmas countdown now.").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
].map((command) => command.toJSON());

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const app = express();

function details() {
  const values = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  const today = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day));
  let christmasYear = Number(values.year);
  let christmas = Date.UTC(christmasYear, 11, 25);
  if (today > christmas) christmas = Date.UTC(++christmasYear, 11, 25);
  return { days: Math.round((christmas - today) / 86400000), date: `${values.day}/${values.month}/${values.year}`, christmasYear };
}

function components() {
  const { days, date, christmasYear } = details();
  const jokes = ["Why was the Christmas tree so bad at knitting? It kept dropping its needles.", "What do snowmen eat for breakfast? Frosted flakes.", "Why did Santa go to music school? To improve his wrapping skills.", "What do you call an elf wearing earmuffs? Anything you want — they cannot hear you!", "Why did the turkey join a band? Because it had the drumsticks."];
  const heading = days === 0 ? "🎄 MERRY CHRISTMAS! 🎄" : `🎄 ${days} SLEEPS UNTIL CHRISTMAS! 🎄`;
  const intro = days === 0 ? "Merry Christmas everyone! Today is Christmas Day." : `Merry Christmas everyone! There are currently **${days}** days until Christmas Day.`;
  return [
    new ContainerBuilder().addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(`attachment://${imageName}`))),
    new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`${heading}\n\n${intro}\n\n> **➜ TODAY:** ${date}\n> **➜ DAYS UNTIL CHRISTMAS:** ${days}\n> **➜ SLEEPS UNTIL CHRISTMAS:** ${days}\n\n**Christmas Cracker**\n${jokes[days % jokes.length]}\n\n*Counting down to 25/12/${christmasYear}*`)),
  ];
}

async function updateCountdown() {
  if (!countdownChannelId) return console.log("COUNTDOWN_CHANNEL_ID is not set; countdown is disabled.");
  const channel = await client.channels.fetch(countdownChannelId);
  if (!channel?.isTextBased() || !channel.messages) throw new Error("COUNTDOWN_CHANNEL_ID must be a text channel the bot can access.");

  if (!fs.existsSync(imagePath)) {
    throw new Error(`Countdown image not found: ${imageName}. Upload it beside package.json.`);
  }

  const existing = (await channel.messages.fetch({ limit: 100 })).find((message) => message.author.id === client.user.id && message.components.length > 0);
  if (existing) {
    await existing.edit({
      components: components(),
      files: [{ attachment: imagePath, name: imageName }],
      flags: MessageFlags.IsComponentsV2,
    });
    return console.log(`Updated countdown message ${existing.id}.`);
  }

  const message = await channel.send({
    components: components(),
    files: [{ attachment: imagePath, name: imageName }],
    flags: MessageFlags.IsComponentsV2,
  });
  console.log(`Created countdown message ${message.id}.`);
}

function scheduleUpdate() {
  const now = new Date();
  const next = new Date(now);
  next.setUTCHours(0, 5, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  setTimeout(async () => { try { await updateCountdown(); } catch (error) { console.error("Scheduled countdown update failed:", error); } scheduleUpdate(); }, next - now);
}

app.get("/", (_request, response) => response.status(200).send("Academy Christmas Bot is online. 🎄"));
app.get("/health", (_request, response) => response.status(client.isReady() ? 200 : 503).json({ status: client.isReady() ? "ready" : "starting", bot: client.user?.tag ?? null }));
app.listen(port, () => console.log(`Health server listening on port ${port}`));

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
  const rest = new REST({ version: "10" }).setToken(token);
  const route = process.env.GUILD_ID ? Routes.applicationGuildCommands(readyClient.user.id, process.env.GUILD_ID) : Routes.applicationCommands(readyClient.user.id);
  await rest.put(route, { body: commands });
  try { await updateCountdown(); } catch (error) { console.error("Initial countdown update failed:", error); }
  scheduleUpdate();
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName === "ping") return interaction.reply(`Pong! Gateway latency: ${client.ws.ping}ms.`);
  if (interaction.commandName === "christmas") return interaction.reply("🎄 Merry Christmas from Academy Christmas Bot!");
  if (interaction.commandName === "countdown-refresh") {
    await interaction.deferReply({ ephemeral: true });
    try { await updateCountdown(); await interaction.editReply("The countdown has been refreshed."); } catch (error) { console.error(error); await interaction.editReply("I could not update the countdown. Check the Render logs."); }
  }
});

client.login(token).catch((error) => { console.error("Discord login failed:", error); process.exitCode = 1; });
