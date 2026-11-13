import { z } from "../validation";
import { LocalTime } from "../ui/local-time";

export const procurementSchema = z.object({
  stage: z.string(),
  offer_id: z.string().optional(),
  selected_at: z.string().optional(),
  ceiling_usd: z.string().optional(),
  actual_usd: z.string().optional(),
  variance_usd: z.string().optional(),
});

export function supplierName(connection: string): string {
  if (connection === "fazercards-production") return "FazerCards · Production";
  if (connection === "nexus-production") return "Nexus · Production";
  if (connection === "nexus-sandbox") return "Nexus · Sandbox";
  if (connection === "vendoria-test") return "Vendoria · Test";
  return "Saved supplier";
}

export function ProcurementSummary({
  value,
  connection,
}: {
  value: z.infer<typeof procurementSchema>;
  connection: string;
}) {
  if (value.stage !== "selected")
    return (
      <section className="supplier-procurement" aria-label="Purchase source">
        <h4>Purchase source</h4>
        <p>
          {value.stage === "held"
            ? "Delivery availability needs staff review."
            : value.stage === "abandoned" || value.stage === "cancelled"
              ? "No supplier purchase was started."
              : "Checking delivery availability. A source will be selected after verified payment."}
        </p>
      </section>
    );
  const variance = value.variance_usd;
  const above =
    !!variance &&
    !variance.startsWith("-") &&
    variance !== "0" &&
    !/^0\.0+$/.test(variance);
  return (
    <section className="supplier-procurement" aria-label="Purchase source">
      <h4>Purchase source</h4>
      <dl>
        <div>
          <dt>Source</dt>
          <dd>{supplierName(connection)}</dd>
        </div>
        <div>
          <dt>Offer reference</dt>
          <dd>{value.offer_id ?? "Not recorded"}</dd>
        </div>
        <div>
          <dt>Selected at</dt>
          <dd>
            {value.selected_at ? (
              <time dateTime={value.selected_at}>
                <LocalTime value={value.selected_at} />
              </time>
            ) : (
              "Not recorded"
            )}
          </dd>
        </div>
        <div>
          <dt>Saved procurement ceiling</dt>
          <dd>
            {value.ceiling_usd ? `USD ${value.ceiling_usd}` : "Not recorded"}
          </dd>
        </div>
        <div>
          <dt>Actual supplier cost</dt>
          <dd>
            {value.actual_usd ? `USD ${value.actual_usd}` : "Not confirmed"}
          </dd>
        </div>
        <div>
          <dt>Cost variance</dt>
          <dd>
            {variance
              ? above
                ? `USD ${variance} above saved ceiling`
                : variance.startsWith("-")
                  ? `USD ${variance.slice(1)} below saved ceiling`
                  : "Matches saved ceiling"
              : "Not confirmed"}
          </dd>
        </div>
      </dl>
      {above && connection === "fazercards-production" && (
        <p>
          PLAYORA covers this difference. The accepted customer total is
          unchanged.
        </p>
      )}
      <p className="quiet">
        This source is fixed for this purchase. It receives one purchase request
        only; later checks are read-only and never switch source.
      </p>
    </section>
  );
}
