module.exports = (sequelize, DataTypes) => {
  const LeaveRequest = sequelize.define('LeaveRequest', {
    type: {
      type: DataTypes.STRING,
      allowNull: false
    },
    startDate: {
      type: DataTypes.DATE,
      allowNull: false
    },
    endDate: {
      type: DataTypes.DATE,
      allowNull: false
    },
    reason: {
      type: DataTypes.TEXT 
    },
    status: {
      type: DataTypes.STRING,
      defaultValue: 'pending' 
      // Logic Note: This will now hold 'pending', 'approved', 'rejected', or 'withdrawn'
    },
    rejectionReason: {
      type: DataTypes.TEXT, // This is the MANAGER'S comment/feedback
      allowNull: true
    },
    UserId: {  
      type: DataTypes.INTEGER,
      allowNull: false,  
      references: {
        model: 'Users',  
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    }
  });

  return LeaveRequest;
};