const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ProcurementInventoryRelease = sequelize.define(
  "ProcurementInventoryRelease",
  {
    release_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    delivery_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "pickup_deliveries", key: "delivery_id" },
    },
    inventory_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "inventory", key: "inventory_id" },
    },
    released_quantity_kg: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    released_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    released_by: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "user_id" },
    },
  },
  {
    tableName: "procurement_inventory_releases",
    timestamps: false,
    indexes: [
      {
        unique: true,
        name: "uq_delivery_inventory",
        fields: ["delivery_id", "inventory_id"],
      },
    ],
  }
);

module.exports = ProcurementInventoryRelease;
