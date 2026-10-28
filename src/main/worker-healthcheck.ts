import { HEARTBEAT_PATH, isHeartbeatFresh, readHeartbeat } from './worker-heartbeat.js';

const lastBeatAt = await readHeartbeat(HEARTBEAT_PATH);
process.exit(isHeartbeatFresh(lastBeatAt, Date.now()) ? 0 : 1);
