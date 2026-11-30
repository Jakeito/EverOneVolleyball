const { SlashCommandBuilder } = require('discord.js');
const config = require('../config');
const { isAdmin } = require('../services/permissions');
const { getCurrentOpenCycle, getMostRecentCycle } = require('../services/pollCycle');
const { buildRoster, formatRosterMessage } = require('../services/rosterBuilder');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('previewlist')
    .setDescription('Privately previews the current RSVP list without closing the poll or posting anything.'),

  async execute(interaction) {
    if (interaction.channelId !== config.channelId) {
      await interaction.reply({
        content: `This command can only be used in <#${config.channelId}>.`,
        ephemeral: true,
      });
      return;
    }

    if (!isAdmin(interaction.member)) {
      await interaction.reply({ content: 'Only admins can preview the list.', ephemeral: true });
      return;
    }

    const cycle = getCurrentOpenCycle(interaction.guildId) || getMostRecentCycle(interaction.guildId);
    if (!cycle) {
      await interaction.reply({ content: 'No poll has been started yet.', ephemeral: true });
      return;
    }

    const roster = buildRoster(cycle.id, cycle.roster_cap);
    const note = cycle.status === 'open' ? 'preview, poll still open' : 'poll already closed';
    await interaction.reply({
      content: `**${cycle.question} — RSVP List** _(${note})_\n${formatRosterMessage(roster)}`,
      ephemeral: true,
    });
  },
};
