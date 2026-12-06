const assert = require('assert').strict;
const {parseArticle, processDivisions} = require('./dist/process_data');

const ascending = [];
for (const tier of ['Iron','Bronze','Silver','Gold','Platinum','Diamond','Ascendant','Immortal']) {
    for (const n of [1, 2, 3]) ascending.push(tier + ' ' + n);
}
ascending.push('Radiant');
const table = [['Rank', 'Percentage', 'Rank', 'Percentage']];
for (let i = 0; i < 13; i++) {
    const left = i < 12 ? ascending[i] : '';
    const right = ascending[i + 12];
    const shares = {'Radiant': '0.99%', 'Immortal 1': '1%'};
    table.push([left, left ? '4%' : '', right, shares[right] || '4%']);
}
table[1][1] = '10%';
const period = 'September 2023';
const archive = {title: 'Valorant Rank Distribution in ' + period + ' (Act 2)', blocks: [
    'Other table', [['Rank', 'Percentage'], ['Wrong', '100%']],
    period, [['Rank', 'Top%'], ['Radiant', '0.99%']], table,
    'August 2023', [['Rank', 'Percentage'], ['Old', '100%']],
]};
const parsed = parseArticle(archive);
assert.equal(parsed.period, period);
const rows = processDivisions(parsed.divisions);
assert.equal(rows.length, 25);
assert.deepEqual(rows.map(row => row.tier), [...ascending].reverse());
assert.equal(rows[0].cumulative_percentile.toString(), rows[0].rank_percentile.toString());
assert.equal(rows[24].cumulative_percentile.toString(), '100');
assert.ok(rows[0].cumulative_percentile.gt('0.99'));
assert.throws(() => parseArticle({...archive, blocks: [period, table, table]}), /Expected one Rank\/Percentage table/);
assert.throws(() => parseArticle({...archive, blocks: ['August 2023', table]}), /dated section/);
assert.throws(() => processDivisions(parsed.divisions.slice(0, 24)), /full Valorant ladder/);
assert.throws(() => processDivisions(parsed.divisions.map((row, i) => i ? row : {...row, percentage:'10x2%'})), /Invalid percentage/);
assert.throws(() => processDivisions(parsed.divisions.map(row => ({...row, percentage:'1%'}))), /sum/);
console.log('Passed Valorant dated-table, complete-ladder and cumulative percentage checks.');
