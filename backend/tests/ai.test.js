const ai = require('../ai');

const issues = [
  { id: '1', title: 'Huge pothole on Main Street', description: 'dangerous pothole near 5th Avenue', location: 'Main Street', category: 'Road', status: 'Pending', voteCount: 3 },
  { id: '2', title: 'Street light not working', description: 'street light broken for 2 weeks', location: 'Block C', category: 'Electricity', status: 'Pending', voteCount: 3 },
  { id: '3', title: 'Garbage not collected', description: 'bins overflowing', location: 'Sector 19', category: 'Sanitation', status: 'Resolved', voteCount: 3 },
];

describe('duplicate detection', () => {
  test('matches synonyms and word forms', () => {
    expect(ai.findDuplicates({ title: 'streetlight broken', description: 'the lamp is dead' }, issues)[0].id).toBe('2');
    expect(ai.findDuplicates({ title: 'potholes on main street', description: 'big hole' }, issues)[0].id).toBe('1');
  });
  test('ignores unrelated reports and resolved issues', () => {
    expect(ai.findDuplicates({ title: 'Stray dogs in colony', description: 'many dogs barking at night' }, issues)).toEqual([]);
    expect(ai.findDuplicates({ title: 'Garbage not collected', description: 'bins overflowing' }, issues)).toEqual([]); // #3 is Resolved
  });
  test('nearby GPS raises the score', () => {
    const near = [{ ...issues[0], latitude: 30.7333, longitude: 76.7794 }];
    const draft = { title: 'road damage', description: 'pothole', latitude: 30.7334, longitude: 76.7795 };
    const withGeo = ai.findDuplicates(draft, near, { threshold: 0 })[0];
    const noGeo = ai.findDuplicates({ ...draft, latitude: null, longitude: null }, near, { threshold: 0 })[0];
    expect(withGeo.similarity).toBeGreaterThan(noGeo.similarity);
    expect(withGeo.distanceMeters).toBeLessThan(50);
  });
});

describe('triage heuristics', () => {
  test('safety-critical wording is Critical', () => {
    const r = ai.heuristicAnalyze({ title: 'Live wire', description: 'Exposed live wire sparking near school, children at risk' });
    expect(r.category).toBe('Electricity');
    expect(r.priority).toBe('Critical');
  });
  test('cosmetic issues are Low', () => {
    expect(ai.heuristicAnalyze({ title: 'Faded paint', description: 'minor cosmetic paint fading on the wall' }).priority).toBe('Low');
  });
  test('gibberish and very short reports produce warnings', () => {
    expect(ai.heuristicAnalyze({ title: 'asdfghjk', description: 'zzzzzzzzz' }).warnings.length).toBeGreaterThan(0);
    expect(ai.heuristicAnalyze({ title: 'Garbage not collected', description: 'Garbage has not been collected on our street for a week and bins are overflowing', location: 'Sector 19' }).warnings).toEqual([]);
  });
});

describe('priority score', () => {
  const base = { urgencyScore: 70, voteCount: 10, status: 'Pending', createdAt: new Date().toISOString() };
  test('resolved issues score zero', () => expect(ai.priorityScore({ ...base, status: 'Resolved' })).toBe(0));
  test('more votes rank higher; disputes rank lower', () => {
    expect(ai.priorityScore({ ...base, voteCount: 30 })).toBeGreaterThan(ai.priorityScore(base));
    expect(ai.priorityScore({ ...base, disputeCount: 8 })).toBeLessThan(ai.priorityScore(base));
  });
  test('a fresh report with moderate AI urgency is Medium, not Low; weak urgency stays Low', () => {
    expect(ai.priorityLabel(ai.priorityScore({ ...base, urgencyScore: 55, voteCount: 0 }))).toBe('Medium');
    expect(ai.priorityLabel(ai.priorityScore({ ...base, urgencyScore: 20, voteCount: 0 }))).toBe('Low');
    expect(ai.priorityLabel(ai.priorityScore({ ...base, urgencyScore: 90, voteCount: 0 }))).toBe('Critical');
  });
  test('under-review threshold needs 3+ disputes and at least half the supports', () => {
    expect(ai.isUnderReview({ voteCount: 10, disputeCount: 4 })).toBe(false);
    expect(ai.isUnderReview({ voteCount: 6, disputeCount: 3 })).toBe(true);
    expect(ai.isUnderReview({ voteCount: 0, disputeCount: 2 })).toBe(false);
  });
});
