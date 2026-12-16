import { useMemo, useState } from "react";
import { useRows, type Row } from "@/lib/erp/db";
import { fmtDate, money, toNum, inRange } from "@/lib/erp/format";
import { DataList, NativeSelect, PeriodFilter, StatCard, StatGrid, Toolbar, usePeriod } from "./kit";

/**
 * Account statement with running balance for one entity (customer, supplier, worker, cash account).
 * Ledger rows carry `charge` (increases balance) and `payment` (decreases balance).
 */
export function Statement({
  entities,
  ledger,
  entityKey,
  entityLabel,
  chargeLabel,
  paymentLabel,
  balanceLabel,
  formatEntity,
  initialEntity = "",
}: {
  entities: string;
  ledger: string;
  entityKey: string;
  entityLabel: string;
  chargeLabel: string;
  paymentLabel: string;
  balanceLabel: string;
  formatEntity?: (r: Row) => string;
  initialEntity?: string;
}) {
  const ents = useRows(entities, { order: "name", ascending: true }).data ?? [];
  const led = useRows(ledger, { order: "date", ascending: true });
  const [entity, setEntity] = useState(initialEntity);
  const period = usePeriod("all");
  const ent = ents.find((e) => e.id === entity);

  const { rows, opening, totalCharge, totalPayment, closing } = useMemo(() => {
    const all = (led.data ?? [])
      .filter((r) => r[entityKey] === entity)
      .sort((a, b) => (a.date === b.date ? String(a.created_at).localeCompare(String(b.created_at)) : String(a.date).localeCompare(String(b.date))));
    let bal = toNum(ent?.opening_balance);
    const [from] = period.range;
    for (const r of all) if (from && String(r.date) < from) bal += toNum(r.charge) - toNum(r.payment);
    const opening = bal;
    const out: Row[] = [];
    let tc = 0;
    let tp = 0;
    for (const r of all) {
      if (!inRange(r.date, period.range)) continue;
      bal += toNum(r.charge) - toNum(r.payment);
      tc += toNum(r.charge);
      tp += toNum(r.payment);
      out.push({ ...r, id: `${r.source}-${r.source_id}-${out.length}`, running: bal });
    }
    return { rows: out, opening, totalCharge: tc, totalPayment: tp, closing: bal };
  }, [led.data, entity, entityKey, ent, period.range]);

  return (
    <div>
      <Toolbar>
        <NativeSelect
          className="w-auto min-w-[220px]"
          aria-label={entityLabel}
          value={entity}
          onChange={setEntity}
          placeholder={`اختر ${entityLabel}`}
          options={ents.map((e) => ({ value: e.id, label: formatEntity ? formatEntity(e) : e.name }))}
        />
        <PeriodFilter state={period.state} onChange={period.setState} />
      </Toolbar>
      {!entity ? (
        <p className="py-10 text-center text-sm text-muted-foreground">اختر {entityLabel} لعرض كشف الحساب</p>
      ) : (
        <>
          <StatGrid cols={4}>
            <StatCard label="رصيد أول المدة" value={money(opening)} />
            <StatCard label={chargeLabel} tone="danger" value={money(totalCharge)} />
            <StatCard label={paymentLabel} tone="success" value={money(totalPayment)} />
            <StatCard label={balanceLabel} tone="gold" value={money(closing)} />
          </StatGrid>
          <DataList
            loading={led.isLoading}
            rows={rows}
            exportName={`كشف حساب ${ent?.name ?? ""}`}
            empty="لا توجد حركات في هذه الفترة"
            columns={[
              { key: "description", label: "البيان", primary: true },
              { key: "date", label: "التاريخ", type: "date" },
              { key: "charge", label: chargeLabel, type: "money" },
              { key: "payment", label: paymentLabel, type: "money" },
              { key: "running", label: "الرصيد", type: "money", tone: (r) => (toNum(r.running) < 0 ? "danger" : undefined) },
            ]}
            footer={
              <span>
                الرصيد في {fmtDate(period.range[1] ?? new Date().toISOString())}: <b className="num">{money(closing)}</b>
              </span>
            }
          />
        </>
      )}
    </div>
  );
}
