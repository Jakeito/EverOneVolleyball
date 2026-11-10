const { SlashCommandBuilder } = require('discord.js');
const config = require('../config');
const { getCurrentOpenCycle } = require('../services/pollCycle');
const { isAdmin } = require('../services/permissions');
const pollVotesService = require('../services/pollVotes');
const guestInvites = require('../services/guestInvites');

/** Everyone who could appear on the list for a cycle, each with a stable autocomplete value. */
function listCandidates(cycleId) {
  const members = pollVotesService.getVotesForCycle(cycleId, 'Yes').map((v) => ({
    value: `m:${v.id}`,
    name: v.username,
    label: `${v.username} (member)`,
  }));
  const watching = pollVotesService.getVotesForCycle(cycleId, 'Yes, but watching').map((v) => ({
    value: `m:${v.id}`,
    name: v.username,
    label: `${v.username} (watching)`,
  }));
  const guests = guestInvites.getApprovedGuestsForCycle(cycleId).map((g) => ({
    value: `g:${g.id}`,
    name: g.guest_name,
    label: `${g.guest_name} (guest of ${g.inviter_name})`,
  }));
  return [...members, ...guests, ...watching];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('removefromlist')
    .setDescription('Admin: removes a member or guest from the current poll\'s RSVP list.')
    .addStringOption((o) =>
      o
        .setName('name')
        .setDescription('Name to remove (pick from the suggestions, or type part of a name)')
        .setAutocomplete(true)
        .setRequired(true)
    ),

  async autocomplete(interaction) {
    if (!isAdmin(interaction.member)) {
      await interaction.respond([]);
      return;
    }
    const cycle = getCurrentOpenCycle(interaction.guildId);
    if (!cycle) {
      await interaction.respond([]);
      return;
    }
    const typed = interaction.options.getFocused().toLowerCase();
    const choices = listCandidates(cycle.id)
      .filter((c) => c.name.toLowerCase().includes(typed))
      .slice(0, 25)
      .map((c) => ({ name: c.label.slice(0, 100), value: c.value }));
    await interaction.respond(choices);
  },

  async execute(interaction) {
    if (interaction.channelId !== config.channelId) {
      await interaction.reply({
        content: `This command can only be used in <#${config.channelId}>.`,
        ephemeral: true,
      });
      return;
    }

    if (!isAdmin(interaction.member)) {
      await interaction.reply({
        content: 'Only admins (Manage Messages permission or the configured admin role) can remove people from the list.',
        ephemeral: true,
      });
      return;
    }

    const cycle = getCurrentOpenCycle(interaction.guildId);
    if (!cycle) {
      await interaction.reply({ content: 'There is no open poll to edit.', ephemeral: true });
      return;
    }

    const input = interaction.options.getString('name').trim();
    const candidates = listCandidates(cycle.id);

    // Autocomplete values are exact; anything else is treated as a name search.
    let target = candidates.find((c) => c.value === input);
    if (!target) {
      const needle = input.toLowerCase();
      const exact = candidates.filter((c) => c.name.toLowerCase() === needle);
      const matches = exact.length > 0 ? exact : candidates.filter((c) => c.name.toLowerCase().includes(needle));
      if (matches.length === 0) {
        await interaction.reply({ content: `No one on the list matches "${input}".`, ephemeral: true });
        return;
      }
      if (matches.length > 1) {
        await interaction.reply({
          content: `"${input}" matches more than one entry — be more specific or pick from the suggestions:\n${matches
            .map((m) => `• ${m.label}`)
            .join('\n')}`,
          ephemeral: true,
        });
        return;
      }
      target = matches[0];
    }

    const [kind, idStr] = target.value.split(':');
    const id = parseInt(idStr, 10);
    if (kind === 'm') {
      pollVotesService.deleteVoteById(id);
    } else {
      guestInvites.removeGuestById(id, interaction.user.id);
    }

    await interaction.reply({
      content: `Removed **${target.name}** from the list.${
        kind === 'm' ? ' (Their Discord poll vote is unchanged; if they vote again they\'ll be re-added.)' : ''
      }`,
      ephemeral: true,
    });
  },
};
