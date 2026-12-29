import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface LineChartPoint { xLabel: string; value: number | null; temporalProvenance?: string; }
interface PlotPoint { time: number; value: number; label: string; }

/** Require an explicit zone: legacy naive timestamps cannot safely be assumed UTC. */
export function chartTimestamp(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return null;
  const parts = /^(\d{4})-(\d{2})-(\d{2})T/.exec(value)!;
  const year = Number(parts[1]), month = Number(parts[2]), day = Number(parts[3]);
  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (year < 100 || calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

/** Validate and order an unzoned calendar reference without assigning it a timezone. */
export function legacyReferenceKey(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?$/.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 100 || month < 1 || month > 12 || day < 1 || day > days[month - 1] || hour > 23 || minute > 59 || second > 59) return null;
  return `${match.slice(1, 7).join('')}.${(match[7] ?? '').padEnd(9, '0')}`;
}

@Component({ selector: 'app-line-chart', standalone: true, imports: [CommonModule],
  templateUrl: './line-chart.component.html', styleUrl: './line-chart.component.scss' })
export class LineChartComponent implements OnChanges {
  @Input() title = 'Chart';
  @Input() height = 260;
  @Input() width = 900;
  @Input() seriesAName = 'Serie A';
  @Input() seriesBName = 'Serie B';
  @Input() seriesA: LineChartPoint[] = [];
  @Input() seriesB: LineChartPoint[] = [];
  @Input() intervalMs: number | null = null;
  @Input() allowUnverifiedSequence = false;
  @Input() requireVerifiedProvenance = false;
  unverifiedSequence = false;
  @Input() timeDomain: {start: number; end: number} | null = null;
  private readonly left = 64; private readonly right = 24; private readonly top = 20; private readonly bottom = 34;
  pointsA: PlotPoint[] = []; pointsB: PlotPoint[] = [];
  segmentsA: PlotPoint[][] = []; segmentsB: PlotPoint[][] = [];
  minTime = 0; maxTime = 1; minValue = 0; maxValue = 1;
  hasData = false; rejected = 0; hasGap = false; disjoint = false;

  ngOnChanges(): void {
    this.rejected = 0; this.hasGap = false;
    this.unverifiedSequence = this.allowUnverifiedSequence && !this.seriesB.length &&
      !this.seriesA.some(point => this.verifiedTime(point) !== null) &&
      this.seriesA.some(point => legacyReferenceKey(point.xLabel) !== null);
    this.pointsA = this.prepare(this.seriesA); this.pointsB = this.prepare(this.seriesB);
    const points = [...this.pointsA, ...this.pointsB];
    this.hasData = points.length > 0;
    if (!this.hasData) { this.segmentsA = []; this.segmentsB = []; this.disjoint = false; return; }
    const localMin = Math.min(...points.map(p => p.time)), localMax = Math.max(...points.map(p => p.time));
    const domain = this.unverifiedSequence ? null : this.timeDomain;
    const validDomain = domain && Number.isFinite(domain.start) && Number.isFinite(domain.end) && domain.start <= localMin && domain.end >= localMax;
    this.minTime = validDomain ? domain.start : localMin; this.maxTime = validDomain ? domain.end : localMax;
    const values = points.map(p => p.value), lo = Math.min(...values), hi = Math.max(...values);
    const pad = lo === hi ? Math.max(Math.abs(lo) * 0.01, Number.EPSILON) : (hi - lo) * 0.08;
    this.minValue = lo - pad; this.maxValue = hi + pad;
    this.segmentsA = this.segment(this.pointsA); this.segmentsB = this.segment(this.pointsB);
    this.disjoint = !!(this.pointsA.length && this.pointsB.length &&
      (this.pointsA[this.pointsA.length - 1].time < this.pointsB[0].time || this.pointsB[this.pointsB.length - 1].time < this.pointsA[0].time));
  }
  private verifiedTime(point: LineChartPoint): number | null {
    return this.requireVerifiedProvenance && point.temporalProvenance !== 'VERIFIED' ? null : chartTimestamp(point.xLabel);
  }
  private prepare(input: LineChartPoint[]): PlotPoint[] {
    if (this.unverifiedSequence) {
      const candidates = input.map(p => ({key: legacyReferenceKey(p.xLabel), value: p.value, label: p.xLabel}));
      const counts = new Map<string, number>();
      candidates.forEach(p => { if (p.key !== null) counts.set(p.key, (counts.get(p.key) ?? 0) + 1); });
      const valid = candidates.filter(p => p.key !== null && typeof p.value === 'number' && Number.isFinite(p.value) && counts.get(p.key) === 1);
      this.rejected += candidates.length - valid.length;
      return valid.sort((a, b) => a.key!.localeCompare(b.key!)).map((p, index) => ({time: index, value: p.value as number, label: p.label}));
    }
    const candidates = input.map(p => ({ time: this.verifiedTime(p), value: p.value, label: p.xLabel }));
    const counts = new Map<number, number>();
    candidates.forEach(p => { if (p.time !== null) counts.set(p.time, (counts.get(p.time) ?? 0) + 1); });
    return candidates.filter((p): p is PlotPoint => {
      const valid = p.time !== null && typeof p.value === 'number' && Number.isFinite(p.value) && counts.get(p.time) === 1;
      if (!valid) this.rejected++;
      return valid;
    }).sort((a, b) => a.time - b.time);
  }
  private segment(points: PlotPoint[]): PlotPoint[][] {
    if (this.unverifiedSequence) return points.map(point => [point]);
    const result: PlotPoint[][] = [];
    for (const point of points) {
      const last = result.at(-1), previous = last?.at(-1);
      // Without a verified interval do not connect points: no implied continuity.
      if (!last || !previous || !this.intervalMs || point.time - previous.time > this.intervalMs * 1.5) {
        if (previous) this.hasGap = true;
        result.push([point]);
      } else last.push(point);
    }
    return result;
  }
  x(time: number): number { return this.minTime === this.maxTime ? (this.chartLeft() + this.chartRight()) / 2 : this.chartLeft() + (time - this.minTime) / (this.maxTime - this.minTime) * (this.chartRight() - this.chartLeft()); }
  y(value: number): number { return this.chartBottom() - (value - this.minValue) / (this.maxValue - this.minValue) * (this.chartBottom() - this.chartTop()); }
  polyline(points: PlotPoint[]): string { return points.map(p => `${this.x(p.time)},${this.y(p.value)}`).join(' '); }
  chartLeft(): number { return this.left; } chartRight(): number { return this.width - this.right; }
  chartTop(): number { return this.top; } chartBottom(): number { return this.height - this.bottom; }
  yTicks(): number[] { return Array.from({length: 5}, (_, i) => this.minValue + (this.maxValue - this.minValue) * i / 4); }
  xTicks(): {time: number; label: string}[] {
    if (this.unverifiedSequence) {
      const points = this.pointsA;
      return points.length === 1 ? [{time: points[0].time, label: points[0].label}] :
        [points[0], points[points.length - 1]].map(p => ({time: p.time, label: p.label}));
    }
    const times = this.minTime === this.maxTime ? [this.minTime] : [this.minTime, (this.minTime + this.maxTime) / 2, this.maxTime];
    return times.map(time => ({time, label: new Date(time).toISOString().replace('T', ' ').slice(0, 16) + ' UTC'}));
  }
  formatTick(value: number): string { return value.toLocaleString('es-CL', {maximumSignificantDigits: 8}); }
}
