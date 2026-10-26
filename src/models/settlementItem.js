const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SettlementItem = sequelize.define(
  "SettlementItem",
  {
    settlement_item_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    delivery_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "pickup_deliveries", key: "delivery_id" },
    },
    procurement_item_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "procurement_items", key: "item_id" },
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "products", key: "product_id" },
    },
    grade: {
      type: DataTypes.ENUM("A", "B", "C"),
      allowNull: false,
    },
    settled_quantity_kg: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      comment: "Exact quantity bound to finalized procurement grade",
    },
    price_per_kg: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    total_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      comment: "settled_quantity_kg * price_per_kg",
    },
  },
  {
    tableName: "settlement_items",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
    indexes: [
      { name: "idx_settle_delivery", fields: ["delivery_id"] },
      { name: "idx_settle_proc_item", fields: ["procurement_item_id"] },
      { name: "idx_settle_product", fields: ["product_id"] },
    ],
  }
);

module.exports = SettlementItem;
