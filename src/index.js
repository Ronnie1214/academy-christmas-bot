const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const { ActionRowBuilder, ActivityType, ButtonBuilder, ButtonStyle, Client, ContainerBuilder, Events, GatewayIntentBits, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags, PermissionFlagsBits, REST, Routes, SlashCommandBuilder, TextDisplayBuilder } = require("discord.js");
const token = process.env.DISCORD_TOKEN;
const port = Number(process.env.PORT || 3000);
const countdownChannelId = process.env.COUNTDOWN_CHANNEL_ID;
const imageName = process.env.COUNTDOWN_IMAGE_NAME || "christmas-countdown.webp";
const imagePath = path.join(process.cwd(), imageName);
const TUI_CAREERS_BOT_ID = "1336420935565185065";
if (!token) throw new Error("DISCORD_TOKEN is required.");
const commands = [
new SlashCommandBuilder().setName("ping").setDescription("Check that the bot is awake."),
new SlashCommandBuilder().setName("christmas").setDescription("Get a little festive cheer."),
new SlashCommandBuilder().setName("countdown").setDescription("Check how many days are left until Christmas."),
new SlashCommandBuilder()
.setName("cracker")
.setDescription("Pull a Christmas cracker on your own or with someone else!")
.addUserOption((option) => option.setName("user").setDescription("Someone to pull the cracker with").setRequired(false)),
new SlashCommandBuilder().setName("countdown-refresh").setDescription("Refresh the Christmas countdown now.").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
new SlashCommandBuilder().setName("countdown-reset").setDescription("Delete and repost the countdown message at the bottom of the channel.").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
].map((command) => command.toJSON());
const client = new Client({
intents: [
GatewayIntentBits.Guilds,
GatewayIntentBits.GuildMessages,
GatewayIntentBits.MessageContent,
],
});
const app = express();
const jokes = [
"Why was the Christmas tree so bad at knitting? It kept dropping its needles.",
"What do snowmen eat for breakfast? Frosted flakes.",
"Why did Santa go to music school? To improve his wrapping skills.",
"What do you call an elf wearing earmuffs? Anything you want — they cannot hear you!",
"Why did the turkey join a band? Because it had the drumsticks.",
"What falls at the North Pole and never gets hurt? Snow!",
"How does Good King Wenceslas like his pizzas? Deep pan, crisp and even.",
"What do you get if you cross a snowman and a vampire? Frostbite.",
"Why are Christmas trees so fond of the past? Because the present's beneath them.",
"What do elves learn in school? The elf-abet.",
"Who hides in the bakery at Christmas? A mince spy!",
"What do you call a snowman with a six-pack? An abdominal snowman.",
"Why didn't the skeleton go to the Christmas party? He had no body to go with.",
"What does Santa suffer from if he gets stuck in a chimney? Claustrophobia!",
"What do reindeer hang on their Christmas trees? Horn-aments.",
"Why did the gingerbread man go to the doctor? Because he was feeling crummy.",
"What is a sheep's favorite Christmas song? Fleece Navidad.",
"How do you know when Santa's around? You can always sense his presents.",
"What do you call a scared snowman? A puddle.",
"Why does Santa have three gardens? So he can 'ho ho ho'!",
"What kind of motorbike does Santa ride? A Holly Davidson.",
"What do you call a bankrupt Santa? Saint Nickel-less.",
"Why is it always cold at Christmas? Because it's in Decembrrrrr!",
"What do you get when you cross a bell with a skunk? Jingle smells.",
"What does Santa's cat like to read? Claw-s and effect!"
];
function details() {
const values = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
const today = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day));
let christmasYear = Number(values.year);
let christmas = Date.UTC(christmasYear, 11, 25);
if (today > christmas) christmas = Date.UTC(++christmasYear, 11, 25);
const rawDays = Math.round((christmas - today) / 86400000);
const days = rawDays > 0 ? rawDays - 1 : 0;
return {
rawDays,
days,
date: values.day + "/" + values.month + "/" + values.year,
christmasYear,
christmasUnix: Math.floor(christmas / 1000),
};
}
function getCountdownText() {
const { rawDays, days, date, christmasYear, christmasUnix } = details();
const arrow = "<:TUIarrowbutton:1426304012168204331>";
let heading;
let intro;
let secondLine;
if (rawDays === 0) {
heading = "## 🎄 MERRY CHRISTMAS! 🎄";
intro = "Merry Christmas! Today is Christmas Day.";
secondLine = "> " + arrow + " DAYS UNTIL CHRISTMAS: 0 (Today! 🎉)";
} else if (rawDays === 1) {
heading = "## 🎅 CHRISTMAS EVE! 🎅";
intro = "It's Christmas Eve! Christmas Day is almost here.";
secondLine = "> " + arrow + " COUNTDOWN TO CHRISTMAS: <t:" + christmasUnix + ":R>";
} else {
heading = "## 🎄 " + days + " SLEEPS UNTIL CHRISTMAS! 🎄";
intro = "Merry Christmas! There are currently " + days + " days until Christmas Day.";
secondLine = "> " + arrow + " DAYS UNTIL CHRISTMAS: " + days;
}
return heading + "\n\n" + intro + "\n\n> " + arrow + " TODAY: " + date + "\n" + secondLine + "\n\nChristmas Cracker\n" + jokes[rawDays % jokes.length] + "\n\n-# Counting down to 25/12/" + christmasYear;
}
function components() {
const crackerRow = new ActionRowBuilder().addComponents(
new ButtonBuilder()
.setCustomId("pull_cracker")
.setLabel("Pull Christmas Cracker")
.setEmoji("🧨")
.setStyle(ButtonStyle.Secondary)
);
return [
new ContainerBuilder().addMediaGalleryComponents(
new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL("attachment://" + imageName))
),
new ContainerBuilder()
.addTextDisplayComponents(new TextDisplayBuilder().setContent(getCountdownText()))
.addActionRowComponents(crackerRow),
];
}
function textOnlyComponents() {
return [
new ContainerBuilder().addTextDisplayComponents(
new TextDisplayBuilder().setContent(getCountdownText())
),
];
}
function updatePresence() {
if (!client.user) return;
const { rawDays, days } = details();
let statusText;
if (rawDays === 0) {
statusText = "Christmas Day! 🎄";
} else if (rawDays === 1) {
statusText = "Christmas Eve! 🎅";
} else {
statusText = days + " sleeps until Christmas! 🎄";
}
client.user.setActivity(statusText, { type: ActivityType.Watching });
}
async function updateCountdown(forceRepost = false) {
updatePresence();
if (!countdownChannelId) return console.log("COUNTDOWN_CHANNEL_ID is not set; countdown is disabled.");
const channel = await client.channels.fetch(countdownChannelId);
if (!channel?.isTextBased() || !channel.messages) throw new Error("COUNTDOWN_CHANNEL_ID must be a text channel the bot can access.");
if (!fs.existsSync(imagePath)) {
throw new Error("Countdown image not found: " + imageName + ". Upload it beside package.json.");
}
const existing = (await channel.messages.fetch({ limit: 100 })).find((message) => message.author.id === client.user.id && message.components.length > 0);
if (existing) {
if (forceRepost) {
await existing.delete().catch(() => null);
} else {
await existing.edit({
components: components(),
files: [{ attachment: imagePath, name: imageName }],
flags: MessageFlags.IsComponentsV2,
});
return console.log("Updated countdown message " + existing.id + ".");
}
}
const message = await channel.send({
components: components(),
files: [{ attachment: imagePath, name: imageName }],
flags: MessageFlags.IsComponentsV2,
});
console.log("Created countdown message " + message.id + ".");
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
app.listen(port, () => console.log("Health server listening on port " + port));
client.once(Events.ClientReady, async (readyClient) => {
console.log("Logged in as " + readyClient.user.tag);
const rest = new REST({ version: "10" }).setToken(token);
const route = process.env.GUILD_ID ? Routes.applicationGuildCommands(readyClient.user.id, process.env.GUILD_ID) : Routes.applicationCommands(readyClient.user.id);
await rest.put(route, { body: commands });
try { await updateCountdown(); } catch (error) { console.error("Initial countdown update failed:", error); }
scheduleUpdate();
});
const christmasTriggerRegex = /\b(?:how\s+(?:many|long|soon|close)\s+(?:days|sleeps|time)?\s*(?:left\s+)?(?:until|till|til|to|is)\s+(?:christmas|xmas)|(?:days|sleeps|mdays)\s+(?:left\s+)?(?:until|till|til|to)\s+(?:christmas|xmas)|(?:christmas|xmas)\s+(?:countdown|days|mdays|sleeps)|when(?:'s|\s+is)\s+(?:christmas|xmas)|is\s+it\s+(?:christmas|xmas)(?:\s+yet)?)\b/i;
client.on(Events.MessageCreate, async (message) => {
if (message.author.id === client.user.id) return;
if (message.author.id === TUI_CAREERS_BOT_ID) {
const embedText = message.embeds
.map((embed) => (embed.title || "") + " " + (embed.description || "") + " " + (embed.footer?.text || ""))
.join(" ")
.toLowerCase();
if (embedText.includes("until christmas") || embedText.includes("days remaining")) {
try {
await message.delete();
await message.channel.send({
components: textOnlyComponents(),
flags: MessageFlags.IsComponentsV2,
});
} catch (error) {
console.error("Failed to replace TUI Careers countdown message:", error);
}
}
return;
}
if (message.author.bot) return;
if (christmasTriggerRegex.test(message.content)) {
try {
await message.reply({
components: textOnlyComponents(),
flags: MessageFlags.IsComponentsV2,
});
} catch (error) {
console.error("Failed to reply with Christmas countdown:", error);
}
}
});
client.on(Events.InteractionCreate, async (interaction) => {
if (interaction.isButton() && interaction.customId === "pull_cracker") {
const randomJoke = jokes[Math.floor(Math.random() * jokes.length)];
return interaction.reply({
content: "🧨 POP! You pulled a Christmas Cracker!\n\n> " + randomJoke,
flags: MessageFlags.Ephemeral,
});
}
if (!interaction.isChatInputCommand()) return;
if (interaction.commandName === "ping") {
return interaction.reply("Pong! Gateway latency: " + client.ws.ping + "ms.");
}
if (interaction.commandName === "christmas") {
return interaction.reply("🎄 Merry Christmas from Academy Christmas Bot!");
}
if (interaction.commandName === "countdown") {
return interaction.reply({
components: textOnlyComponents(),
flags: MessageFlags.IsComponentsV2,
});
}
if (interaction.commandName === "cracker") {
const target = interaction.options.getUser("user");
const randomJoke = jokes[Math.floor(Math.random() * jokes.length)];
if (target && target.id !== interaction.user.id) {
const winner = Math.random() < 0.5 ? interaction.user : target;
return interaction.reply("🧨 POP! " + interaction.user + " and " + target + " pulled a Christmas cracker!\n👑 " + winner + " won the paper crown!\n\n> " + randomJoke);
}
return interaction.reply("🧨 POP! " + interaction.user + " pulled a Christmas cracker!\n\n> " + randomJoke);
}
if (interaction.commandName === "countdown-refresh") {
await interaction.deferReply({ flags: MessageFlags.Ephemeral });
try {
await updateCountdown(false);
await interaction.editReply("The countdown has been refreshed.");
} catch (error) {
console.error(error);
await interaction.editReply("I could not update the countdown. Check the Render logs.");
}
}
if (interaction.commandName === "countdown-reset") {
await interaction.deferReply({ flags: MessageFlags.Ephemeral });
try {
await updateCountdown(true);
await interaction.editReply("The old countdown was removed and reposted fresh at the bottom of the channel.");
} catch (error) {
console.error(error);
await interaction.editReply("I could not reset the countdown. Check the Render logs.");
}
}
});
client.login(token).catch((error) => { console.error("Discord login failed:", error); process.exitCode = 1; });
