export class TimeUtil {
  /** Helper to generate ISO date strings relative to today. */
  static getRelativeIso(daysAgo: number, timeStr: string): string {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}T${timeStr}`;
  }

  static toUTCNoMs(clock: Date): string {
    return clock.toISOString().replace(/\.\d{3}Z$/, "Z");
  }
}
