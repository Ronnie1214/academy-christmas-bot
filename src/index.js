const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const { ActionRowBuilder, ActivityType, ButtonBuilder, ButtonStyle, Client, ContainerBuilder, Events, GatewayIntentBits, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags, PermissionFlagsBits, REST, Routes, SlashCommandBuilder, TextDisplayBuilder } = require("discord.js");const token = process.env.DISCORD_TOKEN;
const port = Number(process.env.PORT || 3000);
const firstChannelId = process.env.COUNTDOWN_CHANNEL_ID;
const secondChannelId = "1394344919426138162";
const countdownChannelIds = [firstChannelId, secondChannelId].filter(Boolean);
const imageName = process.env.COUNTDOWN_IMAGE_NAME || "christmas-countdown.webp";
const imagePath = path.join(process.cwd(), imageName);
const TUI_CAREERS_BOT_ID = "1336420935565185065";if (!token) throw new Error("DISCORD_TOKEN is required.");let autoReplyEnabled = true;
let nextScheduledRun = null;const commands = [
new SlashCommandBuilder().setName("ping").setDescription("Check that the bot is awake."),
new SlashCommandBuilder().setName("christmas").setDescription("Get a little festive cheer."),
new SlashCommandBuilder().setName("countdown").setDescription("Check how many days are left until Christmas."),
new SlashCommandBuilder().setName("help").setDescription("See all available commands and features."),
new SlashCommandBuilder()
.setName("cracker")
.setDescription("Pull a Christmas cracker on your own or with someone else!")
.addUserOption((option) => option.setName("user").setDescription("Someone to pull the cracker with").setRequired(false)),
new SlashCommandBuilder()
.setName("staff-note")
.setDescription("Post a custom V2 note to the staff countdown channel.")
.addStringOption((option) => option.setName("message").setDescription("The message to post (use \n for new lines)").setRequired(true))
.setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
new SlashCommandBuilder()
.setName("general-note")
.setDescription("Post a custom V2 note to the general countdown channel.")
.addStringOption((option) => option.setName("message").setDescription("The message to post (use \n for new lines)").setRequired(true))
.setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
new SlashCommandBuilder().setName("countdown-refresh").setDescription("Refresh the Christmas countdown now.").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
new SlashCommandBuilder().setName("countdown-reset").setDescription("Delete and repost the countdown message at the bottom of the channels.").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
new SlashCommandBuilder().setName("countdown-toggle").setDescription("Turn automatic chat trigger replies ON or OFF.").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
new SlashCommandBuilder().setName("countdown-status").setDescription("Check bot uptime, permissions, image status, and next update time.").setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
].map((command) => command.toJSON());const client = new Client({
intents: [
GatewayIntentBits.Guilds,
GatewayIntentBits.GuildMessages,
GatewayIntentBits.MessageContent,
],
});
const app = express();const jokes = [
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
];function getLondonToday() {
const values = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
return {
year: Number(values.year),
month: Number(values.month),
day: Number(values.day),
formatted: values.day + "/" + values.month + "/" + values.year,
utcMs: Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)),
};
}function details() {
const today = getLondonToday();
let christmasYear = today.year;
let christmas = Date.UTC(christmasYear, 11, 25);
if (today.utcMs > christmas) christmas = Date.UTC(++christmasYear, 11, 25);const rawDays = Math.round((christmas - today.utcMs) / 86400000);
const days = rawDays > 0 ? rawDays - 1 : 0;return {
rawDays,
days,
date: today.formatted,
christmasYear,
christmasUnix: Math.floor(christmas / 1000),
};
}function getCountdownText() {
const { rawDays, days, date, christmasYear, christmasUnix } = details();
const arrow = "<:TUIarrowbutton:1426304012168204331>";let heading;
let intro;
let secondLine;if (rawDays === 0) {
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
}return heading + "\n\n" + intro + "\n\n> " + arrow + " TODAY: " + date + "\n" + secondLine + "\n\nChristmas Cracker\n" + jokes[rawDays % jokes.length] + "\n\n-# Counting down to 25/12/" + christmasYear;
}function components() {
const crackerRow = new ActionRowBuilder().addComponents(
new ButtonBuilder()
.setCustomId("pull_cracker")
.setLabel("Pull Christmas Cracker")
.setEmoji("🧨")
.setStyle(ButtonStyle.Secondary)
);return [
new ContainerBuilder().addMediaGalleryComponents(
new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL("attachment://" + imageName))
),
new ContainerBuilder()
.addTextDisplayComponents(new TextDisplayBuilder().setContent(getCountdownText()))
.addActionRowComponents(crackerRow),
];
}function textOnlyComponents(customText = null) {
return [
new ContainerBuilder().addTextDisplayComponents(
new TextDisplayBuilder().setContent(customText || getCountdownText())
),
];
}function updatePresence() {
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
}async function updateCountdown(forceRepost = false) {
updatePresence();
const uniqueChannels = [...new Set(countdownChannelIds)];
if (uniqueChannels.length === 0) return console.log("No countdown channels set; countdown is disabled.");if (!fs.existsSync(imagePath)) {
throw new Error("Countdown image not found: " + imageName + ". Upload it beside package.json.");
}
for (const channelId of uniqueChannels) {
try {
const channel = await client.channels.fetch(channelId);
if (!channel?.isTextBased() || !channel.messages) {
console.error("Channel " + channelId + " must be a text channel the bot can access.");
continue;
}
const existing = (await channel.messages.fetch({ limit: 100 })).find((message) => message.author.id === client.user.id && message.components.length > 1);
if (existing) {
if (forceRepost) {
await existing.delete().catch(() => null);
} else {
await existing.edit({
components: components(),
files: [{ attachment: imagePath, name: imageName }],
flags: MessageFlags.IsComponentsV2,
});
console.log("Updated countdown message " + existing.id + " in channel " + channelId + ".");
continue;
}
}
const message = await channel.send({
components: components(),
files: [{ attachment: imagePath, name: imageName }],
flags: MessageFlags.IsComponentsV2,
});
console.log("Created countdown message " + message.id + " in channel " + channelId + ".");
} catch (err) {
console.error("Failed to update countdown in channel " + channelId + ":", err);
}
}
}
function scheduleUpdate() {
const now = new Date();
const next = new Date(now);
next.setUTCHours(0, 5, 0, 0);
if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
nextScheduledRun = Math.floor(next.getTime() / 1000);
setTimeout(async () => { try { await updateCountdown(); } catch (error) { console.error("Scheduled countdown update failed:", error); } scheduleUpdate(); }, next - now);
}
function formatUptime(seconds) {
const d = Math.floor(seconds / 86400);
const h = Math.floor((seconds % 86400) / 3600);
const m = Math.floor((seconds % 3600) / 60);
return d + "d " + h + "h " + m + "m";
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
if (message.author.bot || !autoReplyEnabled) return;
if (christmasTriggerRegex.test(message.content)) {
try {
await message.reply({
components: textOnlyComponents(),
flags: MessageFlags.IsComponentsV2,
allowedMentions: { repliedUser: false },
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
if (interaction.commandName === "help") {
const helpText = [
"## 🎄 Academy Christmas Bot Commands",
"> /countdown — View the live Christmas countdown anywhere.",
"> /cracker [user] — Pull a Christmas cracker on your own or with someone else.",
"> /christmas — Get a quick festive message.",
"> /ping — Check the bot's connection speed.",
"",
"Chat Triggers: Ask things like 'how many days till christmas' or 'when is xmas' in chat and I'll reply with the countdown!",
].join("\n");
return interaction.reply({
components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(helpText))],
flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
});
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
const userLabel = "<@" + interaction.user.id + ">";
if (target && target.id !== interaction.user.id) {
const targetLabel = "<@" + target.id + ">";
const winnerLabel = Math.random() < 0.5 ? userLabel : targetLabel;
return interaction.reply({
content: "🧨 POP! " + userLabel + " and " + targetLabel + " pulled a Christmas cracker!\n👑 " + winnerLabel + " won the paper crown!\n\n> " + randomJoke,
allowedMentions: { parse: [] },
});
}
return interaction.reply({
content: "🧨 POP! " + userLabel + " pulled a Christmas cracker!\n\n> " + randomJoke,
allowedMentions: { parse: [] },
});
}
if (interaction.commandName === "staff-note" || interaction.commandName === "general-note") {
await interaction.deferReply({ flags: MessageFlags.Ephemeral });
const targetChannelId = interaction.commandName === "staff-note" ? firstChannelId : secondChannelId;
const label = interaction.commandName === "staff-note" ? "staff" : "general";
if (!targetChannelId) {
return interaction.editReply("The " + label + " channel ID is not configured.");
}
const rawMessage = interaction.options.getString("message").replace(/\n/g, "\n");
try {
const targetChannel = await client.channels.fetch(targetChannelId);
if (!targetChannel?.isTextBased()) {
return interaction.editReply("Could not access the " + label + " channel.");
}
await targetChannel.send({
components: textOnlyComponents(rawMessage),
flags: MessageFlags.IsComponentsV2,
});
return interaction.editReply("Posted your note to <#" + targetChannelId + "> ✅");
} catch (error) {
console.error("Failed to send " + interaction.commandName + ":", error);
return interaction.editReply("Failed to send note to <#" + targetChannelId + ">. Check bot permissions.");
}
}
if (interaction.commandName === "countdown-toggle") {
autoReplyEnabled = !autoReplyEnabled;
return interaction.reply({
content: "Automatic chat trigger replies are now " + (autoReplyEnabled ? "ON ✅" : "OFF ⏸️") + ".",
flags: MessageFlags.Ephemeral,
});
}
if (interaction.commandName === "countdown-status") {
await interaction.deferReply({ flags: MessageFlags.Ephemeral });
const uniqueChannels = [...new Set(countdownChannelIds)];
const imageExists = fs.existsSync(imagePath);
const channelStatuses = [];
for (const id of uniqueChannels) {
try {
const ch = await client.channels.fetch(id);
const perms = ch?.permissionsFor(client.user);
const canSend = perms?.has(PermissionFlagsBits.SendMessages) && perms?.has(PermissionFlagsBits.AttachFiles);
channelStatuses.push("• <#" + id + "> (" + id + "): " + (canSend ? "Ready ✅" : "Missing Send/Attach permissions ⚠️"));
} catch {
channelStatuses.push("• " + id + ": Not accessible ❌");
}
}
const statusReport = [
"## 🛠️ Countdown Bot Status",
"Uptime: " + formatUptime(process.uptime()),
"Ping: " + client.ws.ping + "ms",
"Banner Image (" + imageName + "): " + (imageExists ? "Found ✅" : "Missing ❌"),
"Chat Auto-Replies: " + (autoReplyEnabled ? "ON ✅" : "OFF ⏸️"),
"Next Scheduled Update: " + (nextScheduledRun ? "<t:" + nextScheduledRun + ":R>" : "Not scheduled"),
"",
"Configured Channels:",
channelStatuses.length > 0 ? channelStatuses.join("\n") : "• None set",
].join("\n");
return interaction.editReply({
content: statusReport,
allowedMentions: { parse: [] },
});
}
if (interaction.commandName === "countdown-refresh") {
await interaction.deferReply({ flags: MessageFlags.Ephemeral });
try {
await updateCountdown(false);
await interaction.editReply("The countdown has been refreshed in all countdown channels.");
} catch (error) {
console.error(error);
await interaction.editReply("I could not update the countdown. Check the Render logs.");
}
}
if (interaction.commandName === "countdown-reset") {
await interaction.deferReply({ flags: MessageFlags.Ephemeral });
try {
await updateCountdown(true);
await interaction.editReply("The old countdown was removed and reposted fresh in all countdown channels.");
} catch (error) {
console.error(error);
await interaction.editReply("I could not reset the countdown. Check the Render logs.");
}
}
});
client.login(token).catch((error) => { console.error("Discord login failed:", error); process.exitCode = 1; });
