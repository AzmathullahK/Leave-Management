const bcrypt = require('bcryptjs');

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    username: {
      type: DataTypes.STRING,
      unique: true,
      allowValue: false
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false
    },
    role: {
      type: DataTypes.STRING,
      defaultValue: 'employee'
    },
    // Manager ID for hierarchy
    managerId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'Users',
        key: 'id'
      }
    },
    annualBalance: { type: DataTypes.INTEGER, defaultValue: 12 },
    sickBalance: { type: DataTypes.INTEGER, defaultValue: 12 },
    casualBalance: { type: DataTypes.INTEGER, defaultValue: 12 },
    resetToken: { type: DataTypes.STRING, allowNull: true },
    resetTokenExpiry: { type: DataTypes.DATE, allowNull: true }
  });

  return User;
};