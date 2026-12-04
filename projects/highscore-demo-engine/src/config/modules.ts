/**
 * HighScore modules that may be featured in the "operations" scene and in module demos.
 *
 * `status` is the honesty gate: only modules marked "live" in the HighScore source
 * (docs/hs2/GAP-MATRIX.md, "Done") are allowed on screen. "planned" modules stay in
 * this list so they can be switched on the day they ship, but the engine refuses to
 * render them (see operations scene + tests/config.test.ts).
 */
export type ModuleDef = {
  id: string;
  label: string;
  blurb: string;
  /** Capture id from public/captures/manifest.json. */
  screen: string;
  pillar: string;
  status: 'live' | 'planned';
};

export const MODULES: ModuleDef[] = [
  { id: 'studio', label: 'Studio Controls', blurb: 'Game Master, celebrations and rules', screen: 'owner-dashboard', pillar: 'Operational Excellence', status: 'live' },
  { id: 'incentives', label: 'Incentive Manager', blurb: 'Owner-set rules, caps and budget', screen: 'incentive-manager', pillar: 'Reward What Drives Results', status: 'live' },
  { id: 'service', label: 'Customer Service', blurb: 'Work items and service wins', screen: 'cs-workitems', pillar: 'Operational Excellence', status: 'live' },
  { id: 'academy', label: 'Academy', blurb: 'Call scoring and coaching', screen: 'academy-callscoring', pillar: 'One Connected Team', status: 'live' },
  { id: 'messaging', label: 'Message Board', blurb: 'Team messaging and announcements', screen: 'message-board', pillar: 'One Connected Team', status: 'live' },
  { id: 'live', label: 'HighScore Live', blurb: 'Every win, as it happens', screen: 'arena-live', pillar: 'One Connected Team', status: 'live' },
  { id: 'game-master', label: 'Game Master', blurb: 'Monthly games and seasons', screen: 'game-master', pillar: 'Gamify the Grind', status: 'live' },
  { id: 'accountability', label: 'Daily Accountability', blurb: 'Standards met, every day', screen: 'accountability', pillar: 'Measure What Matters', status: 'live' },
  { id: 'celebration-studio', label: 'Celebration Studio', blurb: 'Pick how the team celebrates', screen: 'celebration-studio', pillar: 'Gamify the Grind', status: 'live' },
  { id: 'vault-admin', label: 'Reward Vault Admin', blurb: 'Approve and fulfil rewards', screen: 'vault-admin', pillar: 'Reward What Drives Results', status: 'live' },
  // Not built in HighScore yet (GAP-MATRIX §9 "Later"). Never rendered until status is "live".
  { id: 'ai-plugins', label: 'AI Workflow Plugins', blurb: 'Coming soon', screen: '', pillar: 'Operational Excellence', status: 'planned' },
  { id: 'bi', label: 'BI Dashboards', blurb: 'Coming soon', screen: '', pillar: 'Measure What Matters', status: 'planned' },
];

export const moduleById = (id: string) => MODULES.find((m) => m.id === id);
export const liveModules = (ids: string[]) => ids.map(moduleById).filter((m): m is ModuleDef => !!m && m.status === 'live');
