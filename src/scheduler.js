const cron = require('node-cron');
const config = require('./config');
const { postRoster } = require('./commands/generatelist');
const { getCurrentOpenCycle } = require('./services/pollCycle');

function start(client) {
  cron.schedule(
    config.generateListCron,
    async () => {
      try {
        // Only close out a live poll. Without this, a week with no new poll would
        // re-post the previous roster via postRoster's most-recent fallback.
        if (!getCurrentOpenCycle(config.guildId)) return;

        const channel = await client.channels.fetch(config.channelId);
        await postRoster(channel, config.guildId);
      } catch (err) {
        console.error('Scheduled roster generation failed:', err);
      }
    },
    { timezone: config.timezone }
  );
}

module.exports = { start };
