// Synthetic HighScore Live feed (migration 033 shape, see platform/tests/livePane.test.js). `minutesAgo` becomes `at`.
const ev = (id, name, minutesAgo, over = {}) => ({ type: 'event', id, name, kind: 'sale', policyType: 'Auto-Standard', bundle: false, umbrella: false, winback: false, referral: false, firstCall: false, minutesAgo, reactions: {}, mine: [], ...over });
export const FEED = [
  ev(112, 'Imogen Finch', 4, { policyType: 'Home', bundle: true, reactions: { '🔥': 4, '👏': 3, '🏆': 1 }, mine: ['🔥'] }),
  ev(111, 'Pete Lawson', 19, { policyType: 'Auto-Standard', firstCall: true, reactions: { '👏': 5, '🎉': 2 } }),
  { type: 'achievement', id: 41, name: 'Tessa Brooks', kind: 'achievement', title: 'Double Digits', icon: '🔟', minutesAgo: 34, reactions: { '🏆': 6, '👏': 2 }, mine: ['🏆'] },
  ev(110, 'Sam Rivera', 52, { kind: 'service_win', policyType: null, reactions: { '💪': 3, '👏': 4 } }),
  ev(109, 'Calvin Roe', 75, { policyType: 'Umbrella', umbrella: true, reactions: { '🔥': 2 } }),
  ev(108, 'Kim Lane', 96, { kind: 'review_received', policyType: null, reactions: { '🎉': 5, '👏': 1 } }),
  ev(107, 'Tessa Brooks', 131, { policyType: 'Home', referral: true, reactions: { '👏': 3 } }),
  ev(106, 'Dev Marlowe', 164, { policyType: 'Renters', winback: true, reactions: { '💪': 2, '🔥': 1 } }),
  { type: 'achievement', id: 40, name: 'Imogen Finch', kind: 'achievement', title: 'Quarter Century', icon: '🎯', minutesAgo: 200, reactions: { '🏆': 4 }, mine: [] },
  ev(105, 'Sam Rivera', 245, { kind: 'review_request', policyType: null, reactions: { '👏': 1 } }),
  ev(104, 'Paige Sellers', 290, { policyType: 'Auto-Standard', bundle: true, reactions: { '🎉': 2 } }),
  ev(103, 'Imogen Finch', 1500, { policyType: 'Life', reactions: { '🔥': 3, '👏': 2 } }),
  ev(102, 'Calvin Roe', 1560, { policyType: 'Auto-Standard', reactions: { '👏': 2 } }),
  ev(101, 'Kim Lane', 1630, { kind: 'service_win', policyType: null, reactions: { '💪': 1 } }),
];
