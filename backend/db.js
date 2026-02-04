const Sequelize = require('sequelize');
const config = require('./config');

const sequelize = new Sequelize(
  config.db.database,
  config.db.username,
  config.db.password,
  {
    host: config.db.host,
    dialect: config.db.dialect,
    logging: false
  }
);

const User = require('./models/User')(sequelize, Sequelize.DataTypes);
const LeaveRequest = require('./models/LeaveRequest')(sequelize, Sequelize.DataTypes);

// --- RELATIONSHIPS ---

// Leave Relationships
User.hasMany(LeaveRequest, { foreignKey: 'UserId' });
LeaveRequest.belongsTo(User, { foreignKey: 'UserId' });

// Hierarchy Relationships (Self-Reference)
// This allows you to include "Manager" info when fetching users
User.belongsTo(User, { as: 'Manager', foreignKey: 'managerId' });
User.hasMany(User, { as: 'Reports', foreignKey: 'managerId' });

module.exports = {
  sequelize,
  User,
  LeaveRequest
};