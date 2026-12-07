/** Fixed categorical slot per launchpad: color follows the entity, never its rank. */
const SLOT: Record<string, number> = {
  "pump-fun": 1,
  "meteora-dbc": 2,
  "raydium-launchlab": 3,
  "bags-fm": 4,
  "letsbonk-fun": 5,
};

export const seriesVar = (launchpad: string) => `var(--series-${SLOT[launchpad] ?? 6})`;
