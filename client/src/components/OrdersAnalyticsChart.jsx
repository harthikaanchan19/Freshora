import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Calendar, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { Button, Card, EmptyState, InlineAlert } from './UI';

const RANGE_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '12m', label: 'Last 12 Months' },
  { id: 'custom', label: 'Custom' },
];

function formatCurrency(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function OrdersAnalyticsChart() {
  const { isDark } = useTheme();
  const [range, setRange] = useState('7d');
  const [metric, setMetric] = useState('orders'); // 'orders' | 'sales'
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [appliedCustom, setAppliedCustom] = useState({ fromDate: '', toDate: '' });

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hoveredIdx, setHoveredIdx] = useState(null);

  async function fetchAnalytics(targetRange = range, customDates = appliedCustom) {
    if (targetRange === 'custom' && (!customDates.fromDate || !customDates.toDate)) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ range: targetRange });
      if (targetRange === 'custom') {
        qs.set('fromDate', customDates.fromDate);
        qs.set('toDate', customDates.toDate);
      }
      const res = await api.get(`/dashboard/orders-analytics?${qs.toString()}`);
      setAnalytics(res);
    } catch (err) {
      setError(err.message || 'Failed to load orders analytics');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (range !== 'custom') {
      fetchAnalytics(range);
    }
  }, [range]);

  function handleCustomApply(e) {
    e.preventDefault();
    if (!fromDate || !toDate) {
      setError('Please select both From Date and To Date.');
      return;
    }
    if (fromDate > toDate) {
      setError('From Date cannot be later than To Date.');
      return;
    }
    const next = { fromDate, toDate };
    setAppliedCustom(next);
    fetchAnalytics('custom', next);
  }

  const buckets = analytics?.buckets || [];
  const totals = analytics?.totals || {
    total_orders: 0,
    total_sales: 0,
    successful_payments: 0,
    pending_orders: 0,
  };

  const maxVal = useMemo(() => {
    if (buckets.length === 0) return 1;
    const rawMax = Math.max(
      ...buckets.map((b) => (metric === 'sales' ? b.total_sales : b.total_orders)),
      0
    );
    if (rawMax <= 0) return 1;
    if (metric === 'orders') {
      return Math.max(4, Math.ceil(rawMax * 1.15));
    }
    return rawMax * 1.15;
  }, [buckets, metric]);

  const yTicks = useMemo(() => {
    return [1, 0.75, 0.5, 0.25, 0].map((ratio) => {
      const val = maxVal * ratio;
      return metric === 'sales'
        ? `₹${Math.round(val).toLocaleString('en-IN')}`
        : String(Math.round(val));
    });
  }, [maxVal, metric]);

  const hasAnyData = buckets.some(
    (b) => b.total_orders > 0 || b.total_sales > 0 || b.pending_orders > 0
  );

  // Label thinning for 30-day view so X-axis labels never collide
  const labelStep = buckets.length > 16 ? 5 : buckets.length > 10 ? 2 : 1;

  return (
    <Card className="flex flex-col justify-between">
      {/* Header & Controls */}
      <div className="space-y-3 border-b border-soft-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-heading-ink">Orders Analytics</h2>
            <p className="text-xs text-muted-text">
              {analytics?.granularity === 'month' ? 'Monthly' : 'Daily'} breakdown • Paid sales only
            </p>
          </div>

          {/* Metric Toggle: Total Orders vs Total Sales */}
          <div className="inline-flex rounded-xl border border-soft-border bg-warm-cream p-1">
            <button
              type="button"
              onClick={() => setMetric('orders')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                metric === 'orders'
                  ? 'bg-forest-green text-white shadow-xs dark:bg-leaf-green'
                  : 'text-muted-text hover:text-charcoal'
              }`}
            >
              Total Orders
            </button>
            <button
              type="button"
              onClick={() => setMetric('sales')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                metric === 'sales'
                  ? 'bg-forest-green text-white shadow-xs dark:bg-leaf-green'
                  : 'text-muted-text hover:text-charcoal'
              }`}
            >
              Total Sales
            </button>
          </div>
        </div>

        {/* Date Range Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setHoveredIdx(null);
                  setRange(opt.id);
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-pale-sage font-semibold text-forest-green ring-1 ring-leaf-green/40 dark:text-fresh-lime'
                    : 'border border-soft-border bg-soft-white text-muted-text hover:bg-pale-sage/50 hover:text-charcoal'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Custom Date Range Inputs */}
        {range === 'custom' && (
          <form onSubmit={handleCustomApply} className="flex flex-wrap items-end gap-2 pt-1">
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-muted-text">
                <Calendar className="h-3 w-3" /> From
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 rounded-lg border border-soft-border bg-soft-white px-2.5 text-xs text-charcoal focus:border-forest-green focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-muted-text">
                <Calendar className="h-3 w-3" /> To
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 rounded-lg border border-soft-border bg-soft-white px-2.5 text-xs text-charcoal focus:border-forest-green focus:outline-none"
              />
            </div>
            <Button type="submit" size="sm">
              Apply
            </Button>
          </form>
        )}
      </div>

      {/* Period Summary Strip & Legend */}
      <div className="my-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-charcoal">
            <span
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: isDark ? '#B8D66B' : '#254C2B' }}
            />
            {metric === 'orders' ? 'Orders' : 'Paid Sales (₹)'}
          </span>
          <span className="text-muted-text">
            Orders: <strong className="text-charcoal tabular-nums">{totals.total_orders}</strong>
          </span>
          <span className="text-muted-text">
            Paid Sales:{' '}
            <strong className="text-forest-green dark:text-fresh-lime tabular-nums">
              {formatCurrency(totals.total_sales)}
            </strong>
          </span>
        </div>
        <span className="text-[11px] text-muted-text">
          Paid: <strong className="text-charcoal">{totals.successful_payments}</strong> • Pending:{' '}
          <strong className="text-amber-700 dark:text-amber-300">{totals.pending_orders}</strong>
        </span>
      </div>

      {/* Chart Area */}
      {error ? (
        <div className="py-4">
          <InlineAlert type="error" message={error} />
          <div className="mt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => fetchAnalytics()}>
              Retry
            </Button>
          </div>
        </div>
      ) : loading ? (
        <div className="flex h-64 items-center justify-center gap-2 text-xs text-muted-text">
          <Loader2 className="h-4 w-4 animate-spin text-forest-green dark:text-fresh-lime" />
          Loading analytics...
        </div>
      ) : !hasAnyData ? (
        <EmptyState
          icon={BarChart3}
          title="No orders in selected period"
          description="Try choosing a wider date range such as Last 30 Days or Last 12 Months."
        />
      ) : (
        <div className="relative pt-2">
          {/* Y-Axis Label */}
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-text">
            {metric === 'sales' ? 'Sales (INR)' : 'Orders Count'}
          </div>

          <div className="flex gap-2">
            {/* Y-Axis Ticks */}
            <div className="flex h-52 flex-col justify-between pb-6 text-right text-[10px] text-muted-text tabular-nums">
              {yTicks.map((tick, i) => (
                <span key={i} className="leading-none">
                  {tick}
                </span>
              ))}
            </div>

            {/* Bars + Gridlines */}
            <div className="relative flex-1">
              {/* Horizontal Gridlines */}
              <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
                {[0, 1, 2, 3, 4].map((line) => (
                  <div key={line} className="w-full border-t border-dashed border-soft-border" />
                ))}
              </div>

              {/* Bars */}
              <div className="relative z-10 flex h-52 items-end gap-1 pb-6 sm:gap-1.5">
                {buckets.map((bucket, idx) => {
                  const val = metric === 'sales' ? bucket.total_sales : bucket.total_orders;
                  const heightPct = maxVal > 0 ? Math.max(val > 0 ? 4 : 0, (val / maxVal) * 100) : 0;
                  const isHovered = hoveredIdx === idx;
                  const showLabel = idx % labelStep === 0 || idx === buckets.length - 1;

                  return (
                    <div
                      key={bucket.key}
                      className="group relative flex h-full flex-1 flex-col items-center justify-end"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onFocus={() => setHoveredIdx(idx)}
                      onBlur={() => setHoveredIdx(null)}
                      tabIndex={0}
                    >
                      {/* Hover Tooltip */}
                      {isHovered && (
                        <div
                          role="tooltip"
                          className={`pointer-events-none absolute bottom-full z-30 mb-2 w-48 rounded-xl border border-soft-border p-3 text-xs shadow-lg ${
                            idx > buckets.length - 3
                              ? 'right-0'
                              : idx < 2
                                ? 'left-0'
                                : 'left-1/2 -translate-x-1/2'
                          } ${isDark ? 'bg-[#111D15] text-[#EEF2EE]' : 'bg-white text-[#292D27]'}`}
                        >
                          <p className="border-b border-soft-border pb-1.5 font-semibold text-heading-ink">
                            {bucket.fullLabel}
                          </p>
                          <div className="mt-1.5 space-y-1 tabular-nums">
                            <div className="flex justify-between">
                              <span className="text-muted-text">Total orders:</span>
                              <span className="font-semibold">{bucket.total_orders}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-text">Total sales:</span>
                              <span className="font-semibold text-forest-green dark:text-fresh-lime">
                                {formatCurrency(bucket.total_sales)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-text">Paid orders:</span>
                              <span className="font-semibold">{bucket.successful_payments}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-text">Pending orders:</span>
                              <span className="font-semibold text-amber-700 dark:text-amber-300">
                                {bucket.pending_orders}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Value above bar when hovering or small bucket count */}
                      {val > 0 && (buckets.length <= 12 || isHovered) && (
                        <span className="mb-1 text-[10px] font-semibold text-charcoal tabular-nums">
                          {metric === 'sales' ? `₹${Math.round(val)}` : val}
                        </span>
                      )}

                      {/* Vertical Bar */}
                      <div
                        className="w-full max-w-[34px] rounded-t-md transition-all duration-300"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: isHovered
                            ? isDark
                              ? '#B8D66B'
                              : '#6F963C'
                            : isDark
                              ? '#7EA846'
                              : '#254C2B',
                        }}
                      />

                      {/* X-Axis Label */}
                      <span
                        className={`absolute -bottom-5 whitespace-nowrap text-[10px] text-muted-text ${
                          showLabel ? 'opacity-100' : 'opacity-0'
                        }`}
                      >
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* X-Axis Title */}
          <div className="mt-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-text">
            {analytics?.granularity === 'month' ? 'Month' : 'Date'}
          </div>
        </div>
      )}
    </Card>
  );
}
