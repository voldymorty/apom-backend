const { Op } = require("sequelize");
const db = require("../../models");
const { SubscriptionPlan } = db;

const PLAN_TYPES = ["basic", "premium"];
const DURATIONS = ["monthly", "quarterly", "annual"];

// ─────────────────────────────────────────────
// GET /admin/subscription-plans
// All plans (active + inactive) — admin needs to see everything to manage pricing.
// ─────────────────────────────────────────────
exports.listPlans = async (req, res) => {
  try {
    const plans = await SubscriptionPlan.findAll({
      order: [
        ["plan_type", "ASC"],
        ["duration_days", "ASC"],
        ["is_active", "DESC"],
        ["created_at", "DESC"],
      ],
    });
    return res.json({ success: true, message: "Plans fetched successfully", data: plans });
  } catch (err) {
    console.error("listPlans error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────
// POST /admin/subscription-plans
// Create a new plan+duration price point.
// Inactive plans do not block creating a new plan with the same plan_type and duration.
// Only an existing ACTIVE plan will block duplicate creation.
// ─────────────────────────────────────────────
exports.createPlan = async (req, res) => {
  try {
    const { plan_type, duration, price, duration_days, is_active } = req.body;

    if (!plan_type || !duration || price === undefined || duration_days === undefined) {
      return res.status(400).json({
        success: false,
        message: "plan_type, duration, price, and duration_days are required",
      });
    }
    if (!PLAN_TYPES.includes(plan_type)) {
      return res.status(400).json({ success: false, message: `plan_type must be one of ${PLAN_TYPES.join(", ")}` });
    }
    if (!DURATIONS.includes(duration)) {
      return res.status(400).json({ success: false, message: `duration must be one of ${DURATIONS.join(", ")}` });
    }
    if (parseFloat(price) <= 0) {
      return res.status(400).json({ success: false, message: "price must be greater than 0" });
    }
    if (parseInt(duration_days) <= 0) {
      return res.status(400).json({ success: false, message: "duration_days must be greater than 0" });
    }

    const planActive = is_active === undefined ? true : !!is_active;

    // Inactive plans do not block creating a new plan.
    // If the new plan is to be active, ensure there isn't already an active plan for this combination.
    if (planActive) {
      const existingActive = await SubscriptionPlan.findOne({
        where: { plan_type, duration, is_active: true },
      });
      if (existingActive) {
        return res.status(409).json({
          success: false,
          message: `An active plan for ${plan_type} / ${duration} already exists (plan_id ${existingActive.plan_id}). Deactivate it before creating a new one.`,
        });
      }
    }

    const plan = await SubscriptionPlan.create({
      plan_type,
      duration,
      price,
      duration_days,
      is_active: planActive,
    });

    return res.status(201).json({ success: true, message: "Plan created successfully", data: plan });
  } catch (err) {
    console.error("createPlan error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────
// PATCH /admin/subscription-plans/:plan_id
// Update price / duration_days / is_active. plan_type & duration are the identity
// of the row (unique together when active), so they're intentionally not editable here — create
// a new plan instead if you need a different plan_type/duration combination.
// ─────────────────────────────────────────────
exports.updatePlan = async (req, res) => {
  try {
    const { plan_id } = req.params;
    const { price, duration_days, is_active } = req.body;

    const plan = await SubscriptionPlan.findOne({ where: { plan_id } });
    if (!plan) {
      return res.status(404).json({ success: false, message: "Plan not found" });
    }

    const updates = {};
    if (price !== undefined) {
      if (parseFloat(price) <= 0) {
        return res.status(400).json({ success: false, message: "price must be greater than 0" });
      }
      updates.price = price;
    }
    if (duration_days !== undefined) {
      if (parseInt(duration_days) <= 0) {
        return res.status(400).json({ success: false, message: "duration_days must be greater than 0" });
      }
      updates.duration_days = duration_days;
    }
    if (is_active !== undefined) {
      const willBeActive = !!is_active;
      // If activating an inactive plan, ensure there is no other active plan for the same combination
      if (willBeActive && !plan.is_active) {
        const existingActive = await SubscriptionPlan.findOne({
          where: {
            plan_type: plan.plan_type,
            duration: plan.duration,
            is_active: true,
            plan_id: { [Op.ne]: plan_id },
          },
        });
        if (existingActive) {
          return res.status(409).json({
            success: false,
            message: `An active plan for ${plan.plan_type} / ${plan.duration} already exists (plan_id ${existingActive.plan_id}). Deactivate it before activating this one.`,
          });
        }
      }
      updates.is_active = willBeActive;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: "No valid fields provided" });
    }

    await plan.update(updates);

    return res.json({ success: true, message: "Plan updated successfully", data: plan });
  } catch (err) {
    console.error("updatePlan error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─────────────────────────────────────────────
// PATCH /admin/subscription-plans/:plan_id/deactivate
// Soft-disable only — plans are referenced by existing FarmerSubscription rows
// (plan_id FK), so hard delete is intentionally not exposed. Deactivating just
// hides it from the farmer app's plan picker; past/active subscriptions on it
// keep working untouched.
// ─────────────────────────────────────────────
exports.deactivatePlan = async (req, res) => {
  try {
    const { plan_id } = req.params;

    const plan = await SubscriptionPlan.findOne({ where: { plan_id } });
    if (!plan) {
      return res.status(404).json({ success: false, message: "Plan not found" });
    }

    await plan.update({ is_active: false });

    return res.json({ success: true, message: "Plan deactivated", data: plan });
  } catch (err) {
    console.error("deactivatePlan error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};