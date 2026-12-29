import { LineChartComponent, chartTimestamp } from './line-chart.component';

describe('LineChart temporal fidelity', () => {
  const point = (xLabel: string, value: number | null) => ({xLabel, value});
  it('uses a shared time domain and sorts instead of aligning array positions', () => {
    const chart = new LineChartComponent(); chart.intervalMs = 60000;
    chart.seriesA = [point('2026-01-01T00:03:00Z', 3), point('2026-01-01T00:00:00Z', 1)];
    chart.seriesB = [point('2026-01-01T00:01:00Z', 2), point('2026-01-01T00:02:00Z', 2.5)];
    chart.ngOnChanges();
    expect(chart.pointsA.map(p => p.value)).toEqual([1, 3]);
    expect(chart.x(chart.pointsB[0].time) - chart.x(chart.pointsA[0].time)).toBeCloseTo((chart.x(chart.pointsA[1].time) - chart.x(chart.pointsA[0].time)) / 3, 5);
    expect(chart.segmentsA.length).toBe(2); expect(chart.segmentsB.length).toBe(1);
    expect(chart.hasGap).toBeTrue();
  });
  it('rejects invalid, duplicate, null and timezone-free observations', () => {
    const chart = new LineChartComponent();
    chart.seriesA = [point('2026-02-30T00:00:00Z', 1), point('2026-01-01T00:00:00', 1), point('2026-01-01T00:00:00Z', 1), point('2026-01-01T00:00:00Z', 2), point('2026-01-01T00:01:00Z', null)];
    chart.ngOnChanges();
    expect(chart.rejected).toBe(5); expect(chart.hasData).toBeFalse();
    expect(chartTimestamp('2026-01-01T01:00:00+01:00')).toBe(chartTimestamp('2026-01-01T00:00:00Z'));
  });
  it('renders an isolated point, handles empty series and reports disjoint periods', () => {
    const chart = new LineChartComponent(); chart.ngOnChanges(); expect(chart.hasData).toBeFalse();
    chart.seriesA = [point('2026-01-01T00:00:00Z', 10)]; chart.ngOnChanges();
    expect(chart.hasData).toBeTrue(); expect(chart.pointsA.length).toBe(1); expect(Number.isFinite(chart.x(chart.pointsA[0].time))).toBeTrue();
    chart.seriesB = [point('2026-02-01T00:00:00Z', 11)]; chart.ngOnChanges(); expect(chart.disjoint).toBeTrue();
  });
  it('coordinates independent panels with the same time domain without sharing their value scales', () => {
    const first = new LineChartComponent(), second = new LineChartComponent();
    const start = chartTimestamp('2026-01-01T00:00:00Z')!, end = chartTimestamp('2026-01-01T00:10:00Z')!;
    first.timeDomain = second.timeDomain = {start, end};
    first.seriesA = [point('2026-01-01T00:02:00Z', 50), point('2026-01-01T00:05:00Z', 60)];
    second.seriesA = [point('2026-01-01T00:05:00Z', 0.1), point('2026-01-01T00:08:00Z', 0.2)];
    first.ngOnChanges(); second.ngOnChanges();
    expect(first.x(first.pointsA[1].time)).toBe(second.x(second.pointsA[0].time));
    expect(first.minValue).toBeGreaterThan(second.maxValue);
  });

  it('preserves instants across offsets and never connects across missing observations', () => {
    const chart = new LineChartComponent(); chart.intervalMs = 60000;
    chart.seriesA = [point('2026-01-01T09:00:00+09:00', 1), point('2025-12-31T21:02:00-03:00', 2)];
    chart.ngOnChanges();
    expect(chart.pointsA.map(p => p.time)).toEqual([Date.UTC(2026, 0, 1, 0, 0), Date.UTC(2026, 0, 1, 0, 2)]);
    expect(chart.segmentsA.map(segment => segment.length)).toEqual([1, 1]);
    expect(chart.hasGap).toBeTrue();
    expect(chartTimestamp('2026-01-01T00:00:00')).toBeNull();
  });

  it('plots unzoned references as ordered isolated positions without interpreting a timezone', () => {
    const chart = new LineChartComponent(); chart.allowUnverifiedSequence = true; chart.intervalMs = 60000;
    chart.seriesA = [point('2026-01-01T00:03:00', 3), point('2026-01-01T00:00:00', 1),
      point('2026-02-30T00:00:00', 9), point('2026-01-01T00:01:00', 2), point('2026-01-01T00:01:00.000', 4)];
    chart.ngOnChanges();
    expect(chart.unverifiedSequence).toBeTrue();
    expect(chart.pointsA.map(p => p.value)).toEqual([1, 3]);
    expect(chart.segmentsA.map(segment => segment.length)).toEqual([1, 1]);
    expect(chart.rejected).toBe(3);
    expect(chart.xTicks().map(tick => tick.label)).toEqual(['2026-01-01T00:00:00', '2026-01-01T00:03:00']);
  });
  it('never mixes zoned and unzoned references or combines unverified series', () => {
    const chart = new LineChartComponent(); chart.allowUnverifiedSequence = true;
    chart.seriesA = [point('2026-01-01T00:00:00', 1), point('2026-01-01T00:01:00Z', 2)];
    chart.ngOnChanges();
    expect(chart.unverifiedSequence).toBeFalse(); expect(chart.pointsA.map(p => p.value)).toEqual([2]);
    chart.seriesA = [point('2026-01-01T00:00:00', 1)]; chart.seriesB = [point('2026-01-01T00:01:00', 2)];
    chart.ngOnChanges(); expect(chart.hasData).toBeFalse();
  });

  it('requires an accredited provenance state when configured for historical series', () => {
    const chart = new LineChartComponent(); chart.requireVerifiedProvenance = true;
    chart.seriesA = [{xLabel: '2026-01-01T00:00:00Z', value: 1, temporalProvenance: 'UNKNOWN'},
      {xLabel: '2026-01-01T00:01:00Z', value: 2, temporalProvenance: 'VERIFIED'}];
    chart.ngOnChanges(); expect(chart.pointsA.map(point => point.value)).toEqual([2]);
  });

});
