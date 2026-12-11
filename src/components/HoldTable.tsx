import { pct, int } from "@/lib/format";
import { MIN_BASED_ON, type HoldTableRow } from "@/lib/hold";
import { LAUNCHPADS } from "@/lib/launchpads";

const name = (id: string) => LAUNCHPADS.find((l) => l.id === id)?.name ?? id;
const ageLabel = (h: number) => (h < 24 ? `${h}h` : `${h / 24}d`);

/** Of tokens still trading at each age, the share still trading a day later. */
export function HoldTable({ rows }: { rows: HoldTableRow[] }) {
  if (!rows.length) return null;
  const ages = rows[0].cells.map((c) => c.hours);
  return (
    <div className="mt-6">
      <p className="text-sm text-[var(--ink-2)]">
        Still trading a day later, by how long a token had already traded. The longer one lasts, the better its odds.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-sm tabular-nums">
          <caption className="sr-only">Share of tokens still trading 24 hours later, by launchpad and hours traded so far</caption>
          <thead>
            <tr className="text-left text-[var(--ink-2)]">
              <th scope="col" className="py-2 pr-3 font-normal">Traded for</th>
              {ages.map((h) => (
                <th key={h} scope="col" className="py-2 pr-3 text-right font-normal">
                  {ageLabel(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.launchpad} className="border-t border-[var(--hairline)]">
                <th scope="row" className="py-2 pr-3 text-left font-normal text-[var(--ink-1)]">
                  {name(r.launchpad)}
                </th>
                {r.cells.map(({ hours, odds }) => (
                  <td
                    key={hours}
                    className={`py-2 pr-3 text-right ${odds.status === "ok" ? "text-[var(--ink-1)]" : "text-[var(--ink-3)]"}`}
                    title={odds.probability === null ? "Not followed long enough yet" : `${int(odds.basedOn)} sampled tokens`}
                  >
                    {odds.probability === null ? "·" : pct(odds.probability)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-[var(--ink-3)]">
        Grey: fewer than {MIN_BASED_ON} sampled tokens behind the number. Weighted by launches per hour, from CoinGecko hourly pool data.
      </p>
    </div>
  );
}
