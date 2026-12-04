// Synthetic HighScore Token data for the capture (Reward Vault, Incentive Manager). Shapes follow migrations
// 032/034 as exercised by platform/tests/rewardVault.test.js and incentives.test.js. Prices are the directive's
// example prices; none of it is a real agency's rate.
const T0 = '2026-12-01T14:00:00Z';
export const IDS = { owner: '11111111-1111-4111-8111-111111111111', producer: '22222222-2222-4222-8222-222222222222', service: '33333333-3333-4333-8333-333333333333', service2: '44444444-4444-4444-8444-444444444444' };
export const WALLETS = {
  [IDS.owner]: { pending: 0, available: 0, reserved: 0, redeemed: 0, earned_month: 0, earned_total: 0 },
  [IDS.producer]: { pending: 85, available: 1240, reserved: 150, redeemed: 600, earned_month: 412, earned_total: 2075 },
  [IDS.service]: { pending: 0, available: 380, reserved: 0, redeemed: 100, earned_month: 95, earned_total: 480 },
  [IDS.service2]: { pending: 10, available: 515, reserved: 0, redeemed: 250, earned_month: 120, earned_total: 775 },
};
const item = (item_key, label, kind, department, price, inventory = null) => ({ item_key, label, kind, department, price, inventory, active: true, updated_at: T0 });
const rule = (rule_key, label, description, category, source, amount, monthly_cap, sort, role_scope = 'all') => ({ rule_key, label, description, category, role_scope, source, amount, proposed_amount: amount, monthly_cap, active: true, effective_from: '2026-12-01', version: 2, sort, updated_at: T0 });
const line = (id, bucket, delta, entry, category, occurred_on, reason) => ({ id, recipient_id: IDS.producer, bucket, delta, entry, category, occurred_on, reason, created_at: `${occurred_on}T15:0${id % 10}:00Z` });
export const SEED = {
  token_config: [{ id: 1, launch_date: '2026-10-01', sale_rate: 1, planning_cost: 0.1, gifting_enabled: true, gift_daily_max: 25, auto_term_months: 6, other_term_months: 12, redemptions_enabled: true, version: 3, updated_at: T0 }],
  token_catalog: [
    item('gift-card-10', '$10 gift card', 'gift_card', 'cash_cards', 100),
    item('gift-card-25', '$25 gift card', 'gift_card', 'cash_cards', 250),
    item('cash-50', '$50 bonus', 'cash', 'cash_cards', 500),
    item('cash-100', '$100 bonus', 'cash', 'cash_cards', 1000),
    item('early-hour', 'Leave one hour early', 'early_departure', 'time_freedom', 150),
    item('half-day-pto', 'Half-day PTO', 'pto', 'time_freedom', 1000),
    item('team-lunch-pick', 'Pick the team lunch spot', 'meal', 'experiences', 200),
    item('mystery-box', 'Mystery box', 'other', 'experiences', 100, 6),
    item('character-skin', 'Arcade character skin', 'cosmetic', 'arcade', 50),
    item('victory-theme', 'Custom celebration theme', 'cosmetic', 'arcade', 120),
  ],
  token_ledger: [
    line(1, 'available', 38, 'earn', 'sale', '2026-11-18', 'Sale verified: Auto-Standard'),
    line(2, 'available', 52, 'earn', 'sale', '2026-11-21', 'Sale verified: Home'),
    line(3, 'available', 20, 'earn', 'bonus', '2026-11-24', 'Winback bonus'),
    line(4, 'reserved', 150, 'reserve', 'redemption', '2026-11-28', 'Asked for: Leave one hour early'),
    line(5, 'available', 44, 'earn', 'sale', '2026-12-01', 'Sale verified: Auto-Standard'),
    line(6, 'available', 15, 'earn', 'bonus', '2026-12-02', 'Referral bonus'),
    line(7, 'available', 5, 'earn', 'bonus', '2026-12-02', 'Training completion'),
    line(8, 'pending', 61, 'earn', 'sale', '2026-12-03', 'Sale saved: Home + Umbrella (waiting for the report)'),
    line(9, 'pending', 24, 'earn', 'sale', '2026-12-04', 'Sale saved: Renters (waiting for the report)'),
  ],
  token_redemptions: [
    { id: '00000000-0000-4000-8000-000000000001', recipient_id: IDS.producer, item_key: 'early-hour', item_label: 'Leave one hour early', price: 150, status: 'reserved', requested_at: '2026-11-28T16:10:00Z', note: 'Friday the 11th, please' },
    { id: '00000000-0000-4000-8000-000000000002', recipient_id: IDS.producer, item_key: 'cash-50', item_label: '$50 bonus', price: 500, status: 'fulfilled', requested_at: '2026-11-10T15:00:00Z', decided_at: '2026-11-11T14:00:00Z', fulfilled_at: '2026-11-14T14:00:00Z', note: null },
    { id: '00000000-0000-4000-8000-000000000003', recipient_id: IDS.producer, item_key: 'gift-card-10', item_label: '$10 gift card', price: 100, status: 'fulfilled', requested_at: '2026-10-22T15:00:00Z', decided_at: '2026-10-22T18:00:00Z', fulfilled_at: '2026-10-24T14:00:00Z', note: null },
    { id: '00000000-0000-4000-8000-000000000004', recipient_id: IDS.service2, item_key: 'gift-card-25', item_label: '$25 gift card', price: 250, status: 'approved', requested_at: '2026-12-02T15:00:00Z', decided_at: '2026-12-02T18:00:00Z', note: null },
    { id: '00000000-0000-4000-8000-000000000005', recipient_id: IDS.service, item_key: 'gift-card-10', item_label: '$10 gift card', price: 100, status: 'reserved', requested_at: '2026-12-03T17:30:00Z', note: null },
  ],
  token_rules: [
    rule('winback', 'Winback', 'A customer who left comes back.', 'sales', 'sale_winback', 20, null, 10),
    rule('referral', 'Referral sale', 'A sale that came from a referral.', 'sales', 'sale_referral', 15, null, 20),
    rule('bundle', 'Household bundle', 'Home and auto together.', 'sales', 'sale_bundle', 10, null, 30),
    rule('cross_sell', 'Cross-sell opportunity', 'A cross-sell handed to a producer that closes.', 'service', 'manual', 5, 50, 40),
    rule('retention', 'Retention save', 'A customer who was leaving stays.', 'service', 'manual', 10, 100, 50),
    rule('review', 'Google review received', 'A customer leaves a review after your ask.', 'service', 'review', 10, 60, 60),
    rule('training', 'Training completion', 'Finish an Academy module.', 'growth', 'manual', 5, 15, 70),
    rule('goal', 'Monthly goal reached', 'Hit your personal goal for the month.', 'goals', 'manual', 50, 50, 80),
    rule('service_hero', 'Exceptional service', 'Named by a customer or the owner.', 'recognition', 'manual', 15, 45, 90),
    rule('helping', 'Helping a coworker', 'Covered for a teammate.', 'recognition', 'manual', 5, 25, 100),
  ],
  token_rule_log: [
    { id: 3, rule_key: 'referral', version: 2, before: { label: 'Referral sale', amount: 10, active: true }, after: { label: 'Referral sale', amount: 15, active: true }, reason: 'Q4 referral push', created_at: '2026-12-01T14:05:00Z' },
    { id: 2, rule_key: 'winback', version: 2, before: { label: 'Winback', amount: null, active: false }, after: { label: 'Winback', amount: 20, active: true }, reason: null, created_at: '2026-11-03T14:00:00Z' },
    { id: 1, rule_key: 'training', version: 2, before: { label: 'Training completion', amount: null, active: false }, after: { label: 'Training completion', amount: 5, active: true }, reason: null, created_at: '2026-10-01T14:00:00Z' },
  ],
  token_budget: [
    { budget_key: 'individual', label: 'Individual performance', monthly_usd: 400, sort: 10, updated_at: T0 },
    { budget_key: 'service', label: 'Service and retention', monthly_usd: 250, sort: 20, updated_at: T0 },
    { budget_key: 'team', label: 'Team rewards', monthly_usd: 200, sort: 30, updated_at: T0 },
    { budget_key: 'growth', label: 'Training and growth', monthly_usd: 150, sort: 40, updated_at: T0 },
  ],
  token_pools: [{ id: '9001a000-0000-4000-8000-000000000001', label: 'Team lunch', target: 300, status: 'open', note: 'Friday the 18th', created_at: T0, closed_at: null }],
};
export const POOL_TOTALS = [{ pool_id: '9001a000-0000-4000-8000-000000000001', pledged: 185, pledgers: 4 }];
export const BUDGET_REPORT = {
  month: '2026-12', cost_per_token: 0.1,
  lines: [
    { key: 'individual', tokens: 2140, planning_cost: 214, remaining: 186 },
    { key: 'service', tokens: 960, planning_cost: 96, remaining: 154 },
    { key: 'team', tokens: 185, planning_cost: 18.5, remaining: 181.5 },
    { key: 'growth', tokens: 240, planning_cost: 24, remaining: 126 },
  ],
  outstanding_tokens: 2135, outstanding_cost: 213.5, redeemed_tokens: 950, overspent_people: 0,
};
