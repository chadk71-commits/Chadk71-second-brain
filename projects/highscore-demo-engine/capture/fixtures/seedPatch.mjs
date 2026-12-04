// Extra synthetic rows added to the platform's own dev seed before the app starts (runs in the page as
// `function (seed, team) { ... }`). Keeps thin dev tables from looking empty in marketing captures.
export const SEED_PATCH = String.raw`
  // More quoted leads, spread over producers, sources and outcomes (the dev seed has eight for one producer).
  (function () {
    var base = seed.leads && seed.leads[0];
    if (!base) return;
    var producers = [];
    (seed.sales || []).forEach(function (s) { if (s.producer_name && !producers.some(function (p) { return p.name === s.producer_name; })) producers.push({ name: s.producer_name, id: s.producer_id || null }); });
    producers = producers.slice(0, 6);
    if (!producers.length) return;
    var first = ['Alex', 'Bailey', 'Cameron', 'Dana', 'Elliot', 'Frankie', 'Gray', 'Hayden', 'Indigo', 'Jamie', 'Kai', 'Lane', 'Marley', 'Noel', 'Oakley', 'Peyton'];
    var last = ['Abbott', 'Brennan', 'Castillo', 'Dawson', 'Engel', 'Foster', 'Garrison', 'Hollis', 'Ibarra', 'Jensen', 'Keller', 'Lindqvist'];
    var sources = ['Website', 'Referral', 'Live Transfer', 'Google', 'Walk-in', 'Referral', 'Website'];
    var types = ['Auto-Standard', 'Home', 'Auto-Standard', 'Renters', 'Home', 'Umbrella'];
    var statuses = ['Sold', 'Quoted', 'Quoted', 'Attempted', 'Quoted', 'Sold', 'Uncontacted', 'Quoted', 'Sold', 'Quoted'];
    var month = String(base.received_date).slice(0, 8);
    var today = Number(String(new Date().toISOString()).slice(8, 10)) || 28;
    for (var i = 0; i < 54; i += 1) {
      var p = producers[i % producers.length];
      var day = 1 + (i * 7) % Math.max(1, Math.min(28, today));
      seed.leads.push(Object.assign({}, base, {
        id: '5eed1ead-0000-4000-8000-' + String(1000 + i).padStart(12, '0'),
        received_date: month + String(day).padStart(2, '0'),
        customer: first[i % first.length] + ' ' + last[(i * 5) % last.length],
        phone: '512-555-01' + String(10 + i).padStart(2, '0'), email: null,
        policy_type: types[i % types.length], items: 1 + (i % 3 === 0 ? 1 : 0), premium: 780 + ((i * 137) % 2400),
        source_text: sources[i % sources.length], status: statuses[(i * 3 + (i % producers.length)) % statuses.length],
        producer_id: p.id, producer_name: p.name,
      }));
    }
  })();
`;
