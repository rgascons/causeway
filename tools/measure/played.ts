/** Reads the logs of runs that a person played with `npm start`. */
import fs from 'node:fs';
import path from 'node:path';
import type { RunRecord } from '../../src/types/index.ts';
import type { Measurement } from './measurement.ts';
import { addTallies, average, describeTally, formatTable } from '../report.ts';

const RUNS_FOLDER = path.resolve(process.env.SAVES ?? 'saves', 'runs');

function readRuns() {
  if (!fs.existsSync(RUNS_FOLDER)) {
    return [];
  }
  return fs
    .readdirSync(RUNS_FOLDER)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const stored = JSON.parse(fs.readFileSync(path.join(RUNS_FOLDER, file), 'utf8'));
      return JSON.parse((stored as { log: string }).log) as RunRecord;
    })
    .filter(({ maps }) => maps?.length > 0);
}

function describeRun({ startedAt, startedFrom, act, classId, result, maps }: RunRecord) {
  return {
    date: startedAt ? new Date(startedAt).toISOString().slice(0, 10) : '',
    from: startedFrom,
    // the first versions had one act and one class
    act: act ?? 1,
    class: classId ?? 'lamplighter',
    result: result ?? 'left',
    maps: maps.length,
    minutes: (maps.reduce((total, { seconds }) => total + seconds, 0) / 60).toFixed(1),
    'kills/s': average(maps.map(({ pace }) => pace.killsPerSecond)).toFixed(1),
    'quiet %': Math.round(average(maps.map(({ pace }) => pace.quietPercent))),
    'hurt by': describeTally(addTallies(maps.map(({ damageTaken }) => damageTaken)), 3),
  };
}

export const played: Measurement = {
  description: 'The runs you played yourself with `npm start`, from saves/runs',
  measure: () => formatTable(readRuns().map(describeRun)),
};
