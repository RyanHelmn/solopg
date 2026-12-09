export type Cell = string | null;

export interface PgField {
  name: string;
  dataTypeID: number;
}

export interface PgResult {
  command: string;
  rowCount: number | null;
  fields: PgField[];
  rows: Cell[][];
  truncated: boolean;
}

interface RawResult {
  command: string | null;
  rowCount: number | null;
  fields: PgField[];
}

export class ResultCollector {
  private readonly buckets = new Map<object, { rows: Cell[][]; seen: number }>();

  constructor(private readonly cap: number) {}

  onRow(result: object, row: Cell[]): void {
    const bucket = this.buckets.get(result) ?? { rows: [], seen: 0 };
    this.buckets.set(result, bucket);
    bucket.seen += 1;
    if (bucket.rows.length < this.cap) bucket.rows.push(row);
  }

  finish(end: RawResult | RawResult[]): PgResult[] {
    const results = Array.isArray(end) ? end : [end];
    return results
      .filter((result) => result.command)
      .map((result) => {
        const bucket = this.buckets.get(result) ?? { rows: [], seen: 0 };
        return {
          command: result.command as string,
          rowCount: result.rowCount ?? (result.fields.length ? bucket.seen : null),
          fields: result.fields,
          rows: bucket.rows,
          truncated: bucket.seen > bucket.rows.length,
        };
      });
  }
}
