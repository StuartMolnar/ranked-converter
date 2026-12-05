import { Decimal } from 'decimal.js';

export interface SourceDivision {
    tier: string;
    percentage: string;
}

export interface RankData {
    tier: string;
    rank_percentile: Decimal;
    cumulative_percentile: Decimal;
}

type SourceBlock = string | string[][];
interface SourceArticle { title: string; blocks: SourceBlock[] }

// Puppeteer executes this function in the page. Preserve the boundaries between
// cells, including empty cells at the bottom of a partially filled column.
export function readArticle(): SourceArticle {
    const article = document.querySelector('article');
    if (!article) throw new Error('Could not find the Esports Tales article.');
    const blocks = Array.from(article.querySelectorAll('h1,h2,table')).map(el => {
        if (!(el instanceof HTMLTableElement)) return el.textContent?.trim() || '';
        return Array.from(el.rows, row => Array.from(row.cells, cell => cell.textContent?.trim() || ''));
    });
    return {title: article.querySelector('h1')?.textContent?.trim() || '', blocks};
}

export function parseArticle({title, blocks}: SourceArticle): {period: string; divisions: SourceDivision[]} {
    const monthNames = 'January|February|March|April|May|June|July|August|September|October|November|December';
    const titlePattern = new RegExp('^Valorant Rank Distribution in ((?:' + monthNames + ') 20\\d{2})\\b', 'i');
    const period = titlePattern.exec(title)?.[1];
    if (!period) throw new Error('Could not identify the Valorant article and its measurement month.');
    const heading = blocks.indexOf(period);
    if (heading < 0 || blocks.lastIndexOf(period) !== heading) throw new Error('Expected one dated section for ' + period + '.');
    const tables: string[][][] = [];
    for (const block of blocks.slice(heading + 1)) {
        if (typeof block === 'string') break;
        const headers = block[0] || [];
        if (headers.length > 0 && headers.length % 2 === 0 &&
            headers.every((value, i) => value.toLowerCase() === (i % 2 ? 'percentage' : 'rank'))) {
            tables.push(block);
        }
    }
    if (tables.length !== 1) throw new Error('Expected one Rank/Percentage table for ' + period + '.');
    const [headers, ...rows] = tables[0];
    const columns: SourceDivision[][] = Array.from({length: headers.length / 2}, () => []);
    for (const cells of rows) {
        if (cells.length !== headers.length) throw new Error('Incomplete division row.');
        for (let i = 0; i < cells.length; i += 2) {
            const [tier, percentage] = [cells[i], cells[i + 1]];
            if (tier || percentage) columns[i / 2].push({tier, percentage});
        }
    }
    // The next pair of columns continues up the ladder.
    return {period, divisions: ([] as SourceDivision[]).concat(...columns).reverse()};
}

export function processDivisions(divisions: SourceDivision[]): RankData[] {
    const expected = ['Radiant'];
    for (const tier of ['Immortal', 'Ascendant', 'Diamond', 'Platinum', 'Gold', 'Silver', 'Bronze', 'Iron']) {
        for (const division of [3, 2, 1]) expected.push(tier + ' ' + division);
    }
    if (divisions.length !== expected.length || divisions.some((row, i) => row.tier !== expected[i])) {
        throw new Error('The table must contain the full Valorant ladder in strongest-to-weakest order.');
    }
    const shares = divisions.map(({tier, percentage}) => {
        const match = /^(\d+(?:\.\d+)?)\s*%$/.exec(percentage);
        if (!match) throw new Error('Invalid percentage for ' + tier + '.');
        const share = new Decimal(match[1]);
        if (share.lte(0) || share.gt(100)) throw new Error('Invalid percentage for ' + tier + '.');
        return share;
    });
    const total = Decimal.sum(...shares);
    if (total.minus(100).abs().gt('0.5')) throw new Error('Division shares must sum to approximately 100%.');
    let cumulative = new Decimal(0);
    return divisions.map(({tier}, i) => {
        cumulative = cumulative.plus(shares[i]);
        return {
            tier,
            rank_percentile: shares[i].times(100).div(total),
            cumulative_percentile: cumulative.times(100).div(total),
        };
    });
}
