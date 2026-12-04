// Synthetic display names. The platform's dev seed uses joke names ("Olive Owner", "Parker Fakeley");
// the capture renames them to ordinary invented names. Nobody here is a real person.
export const RENAME = {
  'Olive Owner': 'Olivia Grant',
  'Pete Producer': 'Pete Lawson',
  'Sam Service': 'Sam Rivera',
  'Paige Sellers': 'Paige Sullivan',
  'Quinn Quoter': 'Quinn Porter',
  'Remy Rater': 'Remy Carter',
  'Sage Seller': 'Sage Miller',
  'Tobin Closer': 'Tobin Clarke',
  'Test Customer': 'Jordan Blake',
};
// The dev seed builds customers from joke last names ("Riley Placeholder"). After one of the seed's first names
// (or alone in a last-name field) they become ordinary invented last names.
export const SEED_FIRST = ['Avery', 'Blake', 'Casey', 'Devon', 'Emery', 'Finley', 'Harper', 'Jordan', 'Kendall', 'Logan', 'Morgan', 'Parker', 'Quinn', 'Riley', 'Skyler', 'Taylor'];
export const LAST_NAMES = { Sample: 'Sanders', Example: 'Ellison', Testwood: 'Westwood', Fakeley: 'Farley', Demo: 'Denton', Mockford: 'Medford', Placeholder: 'Palmer', Synthetic: 'Sinclair' };
// Visible-text clean-up applied to the page while capturing: [regex source, flags, replacement].
export const TEXT_FIXES = [
  ['\\s*\\((synthetic|example|test data only)\\)', 'gi', ''],
  ['Chad Kish:? Allstate (Insurance|Agency)', 'g', 'Summit Ridge Insurance'],
  ['Chad Kish Agency', 'g', 'Summit Ridge Insurance'],
  ['Kish Agency', 'g', 'Summit Ridge Insurance'],
  ['Chad Kish', 'g', 'Summit Ridge'],
  ['Easley, SC', 'g', 'Lakeview, TX'],
  ['Allstate', 'g', 'Carrier'],
  ['([\\w.+-]+)@example\\.test', 'g', '$1@summitridge.demo'],
  ['EasyHub', 'g', 'HighScore'],
  ['864-555', 'g', '512-555'],
];
export const AGENCY = { line1: 'Summit Ridge', line2: 'Insurance' };
