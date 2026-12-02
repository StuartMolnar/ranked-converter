# Original collection jobs

The original converter used two Dockerized TypeScript/Puppeteer jobs to scrape rank tables and upsert rows into Supabase. Rank Atlas ships a dated baseline and can import distributions directly into Sanity. The [current importer](rank-workflow.md) runs independently of the original jobs. The original configuration is preserved in [the baseline README](https://github.com/StuartMolnar/ranked-converter/blob/6fe26a06790c83bd5517a6390225810afe57d149/README.md), including the Azure CLI commands used to describe the schedule.

| Collector | Configured source | Supabase table | Docker image in original instructions |
| --- | --- | --- | --- |
| [League](../league_data/app_conf.yml) | League of Graphs, North America | `League_Ranks` | `stuartmolnar/league-rank-converter:latest` |
| [Valorant](../valorant_data/app_conf.yml) | Esports Tales rank distribution | `Valorant_Ranks` | `stuartmolnar/valorant-rank-converter:latest` |

The documented setup used Azure resource group `ranked-converter-rg` in `eastus`, Container Apps environment `ranked-converter-env`, and jobs `league-job` and `valorant-job`. Both had cron schedule `0 0 * * 3`, a 200-second replica timeout, one retry, one replica completion, parallelism of one, 0.25 CPU and 0.5 GiB memory.

The collector processes read `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` from their runtime environment. The code expects `tier` as the upsert conflict key and writes `rank_percentile`, `cumulative_percentile` and `updated_at`. The update timestamp records the collection run, which can differ from the source's measurement period. A service-role key belongs in the collector's secret configuration, outside frontend and Studio environments.

To check the standalone Valorant collector locally, run `npm ci`, `npm run build`, then `npm start -- --check` in `valorant_data/`. This reads the latest dated Esports Tales table using Puppeteer and logs the division count without connecting to Supabase. The Sanity worker separately reads VStats for current regional counts and Esports Tales for historical global snapshots.

The repository documents the intended infrastructure. Azure job state, deployed image contents and the operational database schema have not been verified. The legacy League collector's North America population also differs from the rebuild's all-region snapshot.
