import puppeteer from 'puppeteer';
import {createClient} from '@supabase/supabase-js';
import fs from 'fs';
import yaml from 'js-yaml';
import logger from './log_conf';
import {parseArticle, processDivisions, readArticle} from './process_data';

interface Config {
    URL: string;
    TABLE_NAME: string;
}

async function main() {
    const config = yaml.load(fs.readFileSync('app_conf.yml', 'utf8')) as Config;
    const args = process.argv.slice(2);
    if (args.length && !(args.length === 1 && args[0] === '--check')) throw new Error('Supported argument: --check');
    const check = args[0] === '--check';
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_KEY;
    if (!check && (!url || !key)) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_KEY are required.');
    const browser = await puppeteer.launch({headless: 'new', args: ['--no-sandbox']});
    try {
        const page = await browser.newPage();
        await page.setJavaScriptEnabled(false);
        const response = await page.goto(config.URL, {waitUntil: 'domcontentloaded', timeout: 30000});
        if (!response?.ok()) throw new Error('Could not read the Esports Tales article (HTTP ' + response?.status() + ').');
        const {period, divisions} = parseArticle(await page.evaluate(readArticle));
        const data = processDivisions(divisions);
        logger.info(`Esports Tales, ${period}: ${data.length} divisions; ${data[0].tier} top ${data[0].cumulative_percentile}%, ${data[data.length - 1].tier} top 100%.`);
        if (check) return;
        const updated_at = new Date();
        const {error} = await createClient(url!, key!).from(config.TABLE_NAME)
            .upsert(data.map(row => ({...row, updated_at})), {onConflict: 'tier'});
        if (error) throw error;
        logger.info(`Updated ${data.length} divisions in ${config.TABLE_NAME}.`);
    } finally {
        await browser.close();
    }
}

main().catch(error => {
    logger.error(error?.message || String(error));
    process.exitCode = 1;
});
