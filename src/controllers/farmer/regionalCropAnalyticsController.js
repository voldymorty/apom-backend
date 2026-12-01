const db = require('../../models');
const { getLiveSubscriptionStatus } = require('../../utils/subscriptionHelper');

const toAcres = (value, unit) => {
  const area = Number(value || 0);
  switch ((unit || 'acres').toLowerCase()) {
    case 'hectares': return area * 2.47105;
    case 'cent': return area * 0.01;
    case 'acres':
    default: return area;
  }
};

exports.getRegionalCropAnalytics = async (req, res) => {
  try {
    const { state_id, district_id, city_id } = req.query;
    const parseId = (value, key) => {
      if (value === undefined || value === '') return null;
      const n = Number(value);
      if (!Number.isInteger(n) || n <= 0) throw new Error(`Invalid ${key}`);
      return n;
    };
    const stateId = parseId(state_id, 'state_id');
    const districtId = parseId(district_id, 'district_id');
    const cityId = parseId(city_id, 'city_id');
    if ((districtId || cityId) && !stateId) {
      return res.status(400).json({ success: false, message: 'state_id is required when district_id or city_id is supplied' });
    }
    if (cityId && !districtId) {
      return res.status(400).json({ success: false, message: 'district_id is required when city_id is supplied' });
    }

    // Verify current subscription and premium entitlement server-side.
    const farmer = await db.Farmer.findOne({ where: { user_id: req.user.user_id } });
    if (!farmer) return res.status(404).json({ success: false, message: 'Farmer profile not found' });
    const status = await getLiveSubscriptionStatus(farmer.farmer_id);
    if (!status.hasAccess) {
      return res.status(402).json({ success: false, message: 'An active subscription is required.', data: { reason: status.reason } });
    }
    if (status.subscription?.plan_type !== 'premium') {
      return res.status(403).json({ success: false, feature_locked: true, message: 'Regional Crop Analytics is available on Premium plans only.' });
    }

    const where = { status: ['active', 'harvested'] };
    const farmerWhere = {};
    if (stateId) farmerWhere.state_id = stateId;
    if (districtId) farmerWhere.district_id = districtId;
    if (cityId) farmerWhere.city_id = cityId;

    const segments = await db.LandSegment.findAll({
      where,
      attributes: ['crop_name', 'area_value', 'area_unit', 'product_id'],
      include: [
        { model: db.Farmer, as: 'farmer', required: true, where: farmerWhere, attributes: ['farmer_id'] },
        { model: db.Product, as: 'product', required: false, attributes: ['product_id', 'product_name'] },
      ],
    });

    const totals = new Map();
    for (const segment of segments) {
      const cropName = segment.product?.product_name || segment.crop_name || 'Unknown crop';
      const key = cropName.trim().toLowerCase();
      const area = toAcres(segment.area_value, segment.area_unit);
      const existing = totals.get(key) || { crop_name: cropName, product_id: segment.product_id || null, area_acres: 0 };
      existing.area_acres += area;
      totals.set(key, existing);
    }

    const ranked = [...totals.values()].sort((a, b) => b.area_acres - a.area_acres).slice(0, 5);
    const totalArea = ranked.reduce((sum, item) => sum + item.area_acres, 0);
    const data = ranked.map(item => ({
      product_id: item.product_id,
      crop_name: item.crop_name,
      area_acres: Number(item.area_acres.toFixed(3)),
      percentage: totalArea > 0 ? Number((item.area_acres / totalArea * 100).toFixed(2)) : 0,
    }));

    return res.json({ success: true, filters: { state_id: stateId, district_id: districtId, city_id: cityId }, metric: 'planted_area_acres', total_area_acres: Number(totalArea.toFixed(3)), data });
  } catch (error) {
    if (error.message?.startsWith('Invalid ')) return res.status(400).json({ success: false, message: error.message });
    console.error('Regional crop analytics error:', error);
    return res.status(500).json({ success: false, message: 'Unable to load regional crop analytics' });
  }
};
