/** What every measurement in this folder is. */
export interface Measurement {
  /** Shown in the list of measurements. */
  description: string;
  /** Lets bots play for about this long, and returns what to print. */
  measure: (seconds: number) => string | Promise<string>;
}
