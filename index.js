const {
  Client,
  GatewayIntentBits,
  Events,
  ActivityType,
  MessageFlags,
  PermissionFlagsBits,
  ChannelType,
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  SeparatorBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

const config = require('./config.json');
const { saveBackup, restoreBackup, listBackups } = require('./backup.js');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.maintenanceChannelId = null;
client.maintenanceTimer = null;

function buildNoticeContainer(title, message, mentionEveryone = false) {
  return new ContainerBuilder()
    .setAccentColor(0xfee75c)
    .addTextDisplayComponents((td) =>
      td.setContent(mentionEveryone ? `@everyone\n# ${title}` : `# ${title}`),
    )
    .addSeparatorComponents((separator) => separator.setDivider(true))
    .addSectionComponents((section) =>
      section
        .addTextDisplayComponents((td) => td.setContent(message))
        .setButtonAccessory((btn) =>
          btn.setCustomId('notice_ok').setLabel('Got it').setStyle(ButtonStyle.Primary),
        ),
    )
    .addSeparatorComponents((separator) => separator.setDivider(true))
    .addTextDisplayComponents((td) => td.setContent('> Dev By wx4y | maintenance environment'));
}

const commandsData = [
  new SlashCommandBuilder()
    .setName('maintenance')
    .setDescription('Deletes all channels, categories and roles and creates the maintenance channel.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((o) =>
      o
        .setName('reason')
        .setDescription('Maintenance reason (defines the notice sent)')
        .setRequired(true)
        .addChoices(
          { name: 'Inactivity / Occupied Staff', value: 'inactivity' },
          { name: 'Internal maintenance', value: 'internal' },
          { name: 'Security issues', value: 'security' },
          { name: 'General restructuring', value: 'restructuring' },
        ),
    ),
  new SlashCommandBuilder()
    .setName('backup')
    .setDescription('Saves the server structure (channels, categories and roles) to a file.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName('restore')
    .setDescription('Recreates channels, categories and roles from the latest backup.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((o) =>
      o
        .setName('file')
        .setDescription('Backup file name (optional; defaults to the most recent one)')
        .setRequired(false),
    ),
];

async function registerCommands() {
  if (config.guildId && config.guildId !== 'OPTIONAL_FOR_INSTANT_TESTING') {
    const guild = client.guilds.cache.get(config.guildId);
    if (guild) {
      await guild.commands.set(commandsData);
      return;
    }
  }
  await client.application.commands.set(commandsData);
}

let statusIndex = 0;

function rotateStatus() {
  const statuses = [
    { name: 'Support Servers', url: config.supportServerUrl || config.twitchUrl },
    { name: `${client.guilds.cache.size} Servers`, url: config.twitchUrl },
    { name: 'Dev By wx4y', url: config.twitchUrl },
  ];

  const status = statuses[statusIndex % statuses.length];
  statusIndex += 1;

  client.user.setActivity({
    name: status.name,
    type: ActivityType.Streaming,
    url: status.url,
  });
}

client.once(Events.ClientReady, async (c) => {
  console.log(`[BOT] Logged in as ${c.user.tag}`);

  try {
    await registerCommands();
    console.log('[BOT] Commands registered.');
  } catch (error) {
    console.error('[BOT] Failed to register commands:', error);
  }

  rotateStatus();
  setInterval(rotateStatus, 10_000);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isButton()) {
      if (interaction.customId === 'notice_ok') {
        await interaction.reply({
          content: 'Notice acknowledged! ✅',
          ephemeral: true,
        });
      }
      return;
    }

    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'maintenance') {
      await interaction.deferReply({ ephemeral: true });
      const guild = interaction.guild;

      if (client.maintenanceTimer) {
        clearInterval(client.maintenanceTimer);
        client.maintenanceTimer = null;
      }

      let backupInfo = null;
      try {
        backupInfo = await saveBackup(guild);
      } catch (error) {
        console.error('[BOT] Failed to save automatic backup:', error);
      }

      for (const channel of [...guild.channels.cache.values()]) {
        try {
          await channel.delete();
        } catch (error) {
          console.error(`[BOT] Could not delete channel ${channel.name}:`, error.message);
        }
      }

      const botHighestRole = guild.members.me.roles.highest;
      const roles = (await guild.roles.fetch()).filter(
        (role) => role.id !== guild.id && !role.managed && botHighestRole.comparePositionTo(role) > 0,
      );

      for (const role of roles.values()) {
        try {
          await role.delete();
        } catch (error) {
          console.error(`[BOT] Could not delete role ${role.name}:`, error.message);
        }
      }

      const selected = interaction.options.getString('reason');
      const notice = (config.maintenanceNotices || {})[selected];
      const noticeTitle = notice?.title || '🔧 Maintenance in progress';
      const noticeMessage = notice?.message || 'We are currently performing server maintenance.';

      const channel = await guild.channels.create({
        name: 'maintenance',
        type: ChannelType.GuildText,
        permissionOverwrites: [
          {
            id: guild.id,
            allow: [PermissionFlagsBits.ViewChannel],
            deny: [PermissionFlagsBits.SendMessages],
          },
          {
            id: client.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
          },
        ],
      });

      client.maintenanceChannelId = channel.id;

      await channel.send({
        components: [buildNoticeContainer(noticeTitle, noticeMessage, true)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: ['everyone'] },
      });

      client.maintenanceTimer = setInterval(async () => {
        const existing = guild.channels.cache.get(client.maintenanceChannelId);
        if (!existing) {
          clearInterval(client.maintenanceTimer);
          client.maintenanceTimer = null;
          return;
        }
        try {
          await existing.send({
            components: [buildNoticeContainer(noticeTitle, noticeMessage, true)],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: ['everyone'] },
          });
        } catch (error) {
          console.error('[BOT] Failed to resend notice:', error);
        }
      }, 60 * 60 * 1000);

      try {
        await interaction.editReply({
          content: `✅ All clean! Channel #${channel.name} created (visible to all members).${
            backupInfo ? `\n📦 Backup saved: \`${backupInfo.fileName}\` (use /restore to rebuild the structure).` : ''
          }`,
        });
      } catch (error) {
        console.error('[BOT] Could not confirm the interaction (channel was deleted):', error.message);
      }
      return;
    }

    if (interaction.commandName === 'backup') {
      await interaction.deferReply({ ephemeral: true });
      const result = await saveBackup(interaction.guild);
      await interaction.editReply({
        content: `✅ Backup saved: \`${result.fileName}\`\n📊 ${result.stats.roles} roles · ${result.stats.channels} channels/categories.`,
      });
      return;
    }

    if (interaction.commandName === 'restore') {
      await interaction.deferReply({ ephemeral: true });
      const fileOption = interaction.options.getString('file');
      if (fileOption) {
        const available = listBackups();
        if (!available.includes(fileOption)) {
          await interaction.editReply({
            content: `❌ Backup \`${fileOption}\` not found.\nAvailable: \`${available.join('`, `') || 'none'}\`.`,
          });
          return;
        }
      }
      const result = await restoreBackup(interaction.guild, fileOption);
      await interaction.editReply({
        content: `✅ Structure restored from \`${result.fileName}\`\n📊 ${result.stats.roles} roles · ${result.stats.channels} channels/categories created.`,
      });
      return;
    }
  } catch (error) {
    console.error('[BOT] Error handling interaction:', error);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: '❌ An error occurred.', ephemeral: true });
    }
  }
});

client.login(config.token);