require('dotenv').config();
const app = require('./src/app');
const http = require('http');
const db = require('./src/models/index');
const { startExpiryCron } = require("./src/cron-jobs/expirePendingPayments");

const PORT = 5000;

// Create HTTP server ONLY
const server = http.createServer(app);

// db.sequelize.sync({ alter: true })
db.sequelize.sync()
  .then(async () => {
    console.log('✅ Database connected successfully');

    // Ensure holding_status and payment_status allow full workflow enum states
    try {
      await db.sequelize.query(`
        ALTER TABLE pickup_deliveries 
        MODIFY COLUMN holding_status ENUM('not_holding', 'holding', 'released') NOT NULL DEFAULT 'not_holding'
      `);
    } catch (e) {
      // Ignore if table/column does not exist yet or already altered
    }

    try {
      await db.sequelize.query(`
        ALTER TABLE pickup_deliveries 
        MODIFY COLUMN payment_status ENUM('unpaid', 'paid', 'fully_paid') NOT NULL DEFAULT 'unpaid'
      `);
    } catch (e) {
      // Ignore if table/column does not exist yet or already altered
    }

    try {
      await db.sequelize.query(`
        ALTER TABLE procurement_items 
        ADD COLUMN expected_price_per_kg DECIMAL(10, 2) NULL
      `);
    } catch (e) {
      // Ignore if column already exists
    }

    try {
      await db.sequelize.query(`
        ALTER TABLE procurement_items 
        ADD COLUMN grade VARCHAR(20) NULL DEFAULT 'A'
      `);
    } catch (e) {
      // Ignore if column already exists
    }

    try {
      // Ensure subscription_plans allows multiple inactive plans for the same plan_type and duration
      const [indexes] = await db.sequelize.query(`SHOW INDEX FROM subscription_plans`);
      const uniqueIndexes = indexes.filter(
        (idx) =>
          idx.Key_name !== "PRIMARY" &&
          (idx.Non_unique === 0 || idx.Non_unique === "0") &&
          (idx.Column_name === "plan_type" || idx.Column_name === "duration")
      );
      const uniqueKeyNames = [...new Set(uniqueIndexes.map((idx) => idx.Key_name))];
      for (const keyName of uniqueKeyNames) {
        await db.sequelize.query(`ALTER TABLE subscription_plans DROP INDEX \`${keyName}\``);
      }
    } catch (e) {
      // Ignore if table does not exist yet or index already dropped
    }

    server.listen(PORT, () => {
      console.log(`🚀 Server running at http://localhost:${PORT}`);
      console.log(`🚀 Swagger docs at http://localhost:${PORT}/api-docs`);
    });

    startExpiryCron();
  })
  .catch((err) => {
    console.error('❌ Unable to connect to the database:', err);
  });
