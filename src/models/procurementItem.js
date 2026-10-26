const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ProcurementItem = sequelize.define(
  "ProcurementItem",
  {
    item_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    delivery_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "pickup_deliveries", key: "delivery_id" },
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "products", key: "product_id" },
    },
    requested_quantity_kg: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
      comment: "Estimated quantity requested by farmer",
    },
    expected_price_per_kg: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: "Farmer's preferred/expected price per kg at request time",
    },
    grade: {
      type: DataTypes.STRING(20),
      allowNull: true,
      defaultValue: "A",
      comment: "Farmer's declared crop grade at request time",
    },
    collected_quantity_kg: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: "Actual quantity weighed & collected by delivery personnel",
    },
    wastage_quantity_kg: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
      comment: "Quantity rejected/damaged during admin inspection",
    },
    accepted_quantity_kg: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: "collected_quantity_kg minus wastage_quantity_kg",
    },
    grade_breakdown: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: "Array of [{ grade: 'A', quantity_kg: 20 }] - Strictly NO pricing or monetary fields",
    },
  },
  {
    tableName: "procurement_items",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
    indexes: [
      { name: "idx_proc_delivery", fields: ["delivery_id"] },
      { name: "idx_proc_product", fields: ["product_id"] },
    ],
  }
);

module.exports = ProcurementItem;
