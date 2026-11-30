const { PermissionFlagsBits } = require('discord.js');
const config = require('../config');

/**
 * With ADMIN_ROLE_ID set, only members holding that role qualify. Without it,
 * falls back to the Manage Messages permission so nobody is locked out.
 */
function isAdmin(member) {
  if (!member) return false;
  if (config.adminRoleId) return member.roles.cache.has(config.adminRoleId);
  return member.permissions.has(PermissionFlagsBits.ManageMessages);
}

module.exports = { isAdmin };
