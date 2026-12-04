// The still screens captured from the real HighScore app. Add a screen by adding an entry here.
//   id      file name and manifest key
//   role    who is signed in (owner | producer | service)
//   title   human title for the manifest / Demo Studio
//   go      async (page, h) => {}   navigates; h = helpers from lib/harness.mjs
//   banners true keeps the announcement banner and the new-sale strip (hidden otherwise, as if dismissed)
//   top     optional CSS selector scrolled to the top of the viewport before the shot
//   rects   named CSS selectors whose viewport rectangles are stored for highlight animations.
//           `sel[[n]]` picks the n-th visible match.
const tab = (label) => async (page, h) => { await h.clickText(page, label, { scope: 'main, body' }); await h.settle(page); };
const arena = (...labels) => async (page, h) => {
  await h.nav(page, 'Arena');
  await page.locator('.rt-arena-sec, .rt-arena-sections button, main button').getByText(/^\s*Arena\s*$/i).locator('visible=true').first().click().catch(() => {});
  await h.settle(page, 500);
  for (const l of labels) { await h.clickText(page, l, { scope: '.rt-arena, main' }); await h.settle(page, 900); }
};
const owners = (...labels) => async (page, h) => {
  await h.nav(page, "Owner's Dashboard");
  const back = page.getByText(/Back to Owner.s Dashboard/).locator('visible=true').first();
  if (await back.count()) { await back.click(); await h.settle(page); }
  for (const l of labels) { await h.clickText(page, l, { scope: 'main' }); await h.settle(page, 900); }
};
const many = (name, sel, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}${i + 1}`, `${sel}[[${i}]]`]));
const DASH = { tiles: '.rt-bd-tiles', kpiPremium: '.rt-bd-tile-premium', kpiPolicies: '.rt-bd-tile-policies', kpiItems: '.rt-bd-tile-items', kpiPoints: '.rt-bd-tile-points', tabs: '.rt-lb-tabs', range: '.rt-range', reportTabs: '.rt-bd-tabs', chart: '.rt-bd-card', ...many('bar', '.rt-bd-bar', 7), ...many('who', '.rt-bd-who', 7) };
const ARENA = { sections: '.rt-arena-sections', body: '.rt-arena-body' };
const CHROME = { topbar: 'body > header', announcement: '.rt-announce-team', newSale: '.rt-announce-win', sidebar: '#nav', logo: 'header .rt-hs, .rt-hs-top', navActive: '#nav button.on, #nav button[aria-current], #nav button.active' };

export const SHOTS = [
  { id: 'command-center', role: 'owner', banners: true, title: 'Command Center: agency dashboard',
    go: async (page, h) => { await h.nav(page, 'Dashboard'); },
    rects: { ...CHROME, ...DASH, } },
  { id: 'dashboard-leaderboard', role: 'owner', title: 'Leaderboard: premium by producer',
    go: async (page, h) => { await h.nav(page, 'Dashboard'); }, top: '.rt-bd-tabs', rects: { ...CHROME, ...DASH } },
  { id: 'sales-by-policy-type', role: 'owner', title: 'Sales by policy type',
    go: async (page, h) => { await h.nav(page, 'Dashboard'); await h.clickText(page, 'by Policy Type'); await h.settle(page); }, top: '.rt-bd-tabs', rects: { ...CHROME, chart: '.rt-bd-card', reportTabs: '.rt-bd-tabs' } },
  { id: 'sales-by-source', role: 'owner', title: 'Sales by lead source',
    go: async (page, h) => { await h.nav(page, 'Dashboard'); await h.clickText(page, 'by Source'); await h.settle(page); }, top: '.rt-bd-tabs', rects: { ...CHROME, chart: '.rt-bd-card', reportTabs: '.rt-bd-tabs' } },
  { id: 'quoted-leads', role: 'owner', title: 'Quoted leads and close rates',
    go: async (page, h) => { await h.nav(page, 'Dashboard'); await h.clickText(page, 'Quoted Leads'); await h.settle(page); }, rects: { ...CHROME, ...many('kpi', '.tiles .tile', 4), closeRates: '.rt-cr', rankings: '.rt-cr ~ *' } },
  { id: 'goals', role: 'owner', title: 'Goals',
    go: async (page, h) => { await h.nav(page, 'Goals'); const sel = page.locator('main select').locator('visible=true').first(); await sel.selectOption({ label: 'Pete Lawson' }).catch(() => {}); await h.settle(page, 800); }, rects: { ...CHROME, kpis: '.rt-kpis', ...many('kpi', '.rt-kpi', 3), minimum: '.rt-pg-min-card', ...many('minTile', '.rt-pg-min-tile', 3), goals: '.rt-pg-goals' } },
  { id: 'goals-progress', role: 'owner', title: 'Goals: a producer against their goals',
    go: async (page, h) => { await h.nav(page, 'Goals'); const sel = page.locator('main select').locator('visible=true').first(); await sel.selectOption({ label: 'Pete Lawson' }).catch(() => {}); await h.settle(page, 800); }, top: '.rt-pg-min', rects: { ...CHROME, minimum: '.rt-pg-min-card', ...many('minTile', '.rt-pg-min-tile', 3), goals: '.rt-pg-goals' } },
  { id: 'accountability', role: 'owner', title: 'Daily Accountability',
    go: async (page, h) => { await h.nav(page, 'Daily Accountability'); }, rects: { ...CHROME, stats: '.rt-acc-stats', ...many('stat', '.rt-acc-stat', 3), table: '.rt-acc-table', ...many('row', '.rt-acc-row', 6), toggle: '.rt-acc-toggle' } },
  { id: 'cs-leaderboard', role: 'owner', title: 'Customer Service leaderboard',
    go: async (page, h) => { await h.nav(page, 'Customer Service'); }, rects: { ...CHROME, ...many('kpi', '.rt-kpi', 5), table: '.rt-table' } },
  { id: 'cs-workitems', role: 'service', title: 'Customer Service work items',
    go: async (page, h) => { await h.nav(page, 'Customer Service'); await h.clickText(page, 'Work items'); await h.settle(page); }, rects: { ...CHROME } },
  { id: 'arena-overview', role: 'owner', title: 'Arena: boss battle and podium', go: arena(), rects: { ...CHROME, ...ARENA, boss: '.rt-arena-boss', bossBar: '.rt-arena-bar', podium: '.rt-arena-podium', ...many('step', '.rt-arena-step', 3), ranking: '.rt-arena-rank' } },
  { id: 'arena-challenges', role: 'producer', title: 'Arena: competitions', go: arena('Challenges'), rects: { ...CHROME, ...ARENA, ...many('card', '.rt-arena-body .rt-card', 4) } },
  { id: 'arena-live', role: 'producer', title: 'HighScore Live', go: arena('Live'), rects: { ...CHROME, ...ARENA, list: '.rt-live-list', ...many('item', '.rt-live-item', 7), ...many('reacts', '.rt-live-reacts', 7) } },
  { id: 'arena-vault', role: 'producer', title: 'Reward Vault', go: arena('Rewards'), rects: { ...CHROME, ...ARENA, wallet: '.rt-tw-tiles', tileSpendable: '.rt-tw-tile[[0]]', tileWaiting: '.rt-tw-tile[[1]]', tileOnHold: '.rt-tw-tile[[2]]', tileSpent: '.rt-tw-tile[[3]]', rewards: '.rt-rv-depts', ...many('dept', '.rt-rv-dept', 4), ...many('reward', '.rt-rv-row', 10) } },
  { id: 'arena-vault-rewards', role: 'producer', title: 'Reward Vault: rewards by department', go: arena('Rewards'), top: '.rt-rv-depts', rects: { ...CHROME, rewards: '.rt-rv-depts', ...many('dept', '.rt-rv-dept', 4), ...many('reward', '.rt-rv-row', 10), ...many('ask', '.rt-rv-ask', 10), pools: '.rt-rv-pools' } },
  { id: 'arena-trophies', role: 'owner', title: 'Arena: achievements', go: arena('Trophies'), rects: { ...CHROME, ...ARENA, ...many('card', '.rt-arena-body .rt-card', 2) } },
  { id: 'arena-monthly', role: 'producer', title: 'Arena: monthly game', go: async (page, h) => { await arena('Monthly Game')(page, h); await h.settle(page, 2500); }, rects: { ...CHROME, game: '.ehg-root' } },
  { id: 'owner-dashboard', role: 'owner', title: "Owner's Dashboard (Studio)", go: owners(), rects: { ...CHROME, ...many('group', '.rt-own-group', 6), ...many('tile', '.rt-own-tile', 33) } },
  { id: 'game-master', role: 'owner', title: 'Game Master', go: owners('Game Master'), top: 'AUTO:GAME MASTER#last', rects: { ...CHROME } },
  { id: 'game-library', role: 'owner', title: 'Game Master: game library', go: owners('Game Master', 'Game library'), top: 'AUTO:GAME MASTER#last', rects: { ...CHROME } },
  { id: 'celebration-studio', role: 'owner', title: 'Celebration Studio', go: owners('Game Master'), rects: { ...CHROME } },
  { id: 'incentive-manager', role: 'owner', title: 'Incentive Manager', go: owners('Incentive Manager'), rects: { ...CHROME } },
  { id: 'vault-admin', role: 'owner', title: 'Reward Vault admin', go: owners('Reward Vault'), rects: { ...CHROME } },
  { id: 'academy-callscoring', role: 'owner', title: 'Academy: call scoring', go: async (page, h) => { await h.nav(page, 'Academy'); }, rects: { ...CHROME } },
  { id: 'message-board', role: 'producer', banners: true, title: 'Message Board', go: async (page, h) => { await page.evaluate(() => document.querySelector('#nav button[data-v="chat"]').click()); await h.settle(page, 900); }, rects: { ...CHROME } },
  { id: 'team-calendar', role: 'owner', title: 'TeamHR calendar', go: async (page, h) => { await h.nav(page, 'TeamHR'); await h.clickText(page, 'Calendar', { scope: 'main' }); await h.settle(page); }, rects: { ...CHROME } },
  { id: 'sale-form', role: 'producer', title: 'Add a sale', go: async (page, h) => { await h.fillSale(page); }, top: '#rt-add-sale-panel', rects: { ...CHROME, form: '#addForm', save: '#addForm button.pri', customer: '#addForm [name=customer_first]', premium: '#addForm [name=premium]', policyType: '#addForm [name=policy_type]' } },
  // Before and after the invented sale below is saved: Pete Lawson's bar grows and he moves up a place.
  // leaderboard-after changes the data, so these two stay last among the producer screens.
  { id: 'leaderboard-before', role: 'producer', title: 'Leaderboard before the new sale',
    go: async (page, h) => { await h.nav(page, 'Dashboard'); await h.clickText(page, 'Leaderboard', { scope: '.rt-lb-tabs' }); await h.settle(page); }, top: '.rt-lb-tabs', rects: { ...CHROME, ...DASH } },
  { id: 'leaderboard-after', role: 'producer', title: 'Leaderboard after the new sale',
    go: async (page, h) => {
      await h.fillSale(page);
      await page.evaluate(() => document.querySelector('#addForm button.pri').click());
      await page.waitForTimeout(9000); // the celebration plays out
      await page.keyboard.press('Escape').catch(() => {});
      await h.nav(page, 'Dashboard'); await h.clickText(page, 'Leaderboard', { scope: '.rt-lb-tabs' }); await h.settle(page, 1200);
    }, top: '.rt-lb-tabs', rects: { ...CHROME, ...DASH } },
];

// The invented sale typed into "Add a sale" for the sale-form still and the celebration clip.
export const DEMO_SALE = { customer_first: 'Jordan', customer_last: 'Avery', state: 'TX', zip: '75001', policy_number: 'HS-204815', policy_type: 'Home', items: '2', premium: '3150', points: '52', source_text: 'Customer Referral', reason: 'New household', bundle_choice: 'bundled', onboarding_note: 'Bundled home and auto. Welcome call Friday morning.' };
