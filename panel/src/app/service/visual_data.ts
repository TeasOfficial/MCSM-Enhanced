import { logger } from "./log";
import { systemInfo } from "mcsmanager-common";
import RemoteServiceSubsystem from "./remote_service";
import RemoteRequest from "./remote_command";

// Visual data subsystem: responsible for collecting system data and event data, and providing some methods to display them
class LineQueue<T> {
  private readonly arr = new Array<T>();

  /**
   * @param prefill Seed the queue with `defaultValue` so the chart has a full
   * time base from the first sample. Pass `false` when the values are only
   * meaningful once measured (e.g. latency), so the UI does not plot fake zeros.
   */
  constructor(public readonly maxSize: number, defaultValue: T, prefill = true) {
    if (!prefill) return;
    for (let index = 0; index < maxSize; index++) {
      this.arr.push(defaultValue);
    }
  }

  push(data: T) {
    if (this.arr.length < this.maxSize) {
      this.arr.push(data);
    } else {
      this.arr.shift();
      this.arr.push(data);
    }
  }

  getArray() {
    return this.arr;
  }
}

interface ISystemChartInfo {
  cpu: number;
  mem: number;
}

interface IWebChartInfo {
  value: number;
  totalInstance: number;
  runningInstance: number;
}

class VisualDataSubsystem {
  public readonly countMap: Map<string, number> = new Map<string, number>();

  // system information table
  public readonly systemChart = new LineQueue<ISystemChartInfo>(60, { cpu: 0, mem: 0 });
  // panel state table
  public readonly statusChart = new LineQueue<IWebChartInfo>(60, {
    value: 0,
    totalInstance: 0,
    runningInstance: 0
  });

  // Round-trip time (ms) between panel and each daemon, sampled by the
  // status task below. Keyed by daemon uuid.
  private readonly latencyMap = new Map<string, LineQueue<number>>();

  // request count counter
  private requestCount = 0;

  constructor() {
    // system information table
    setInterval(() => {
      const info = systemInfo();
      if (info) {
        this.systemChart.push({
          cpu: Number((info.cpuUsage * 100).toFixed(1)),
          mem: Number((info.memUsage * 100).toFixed(1))
        });
      } else {
        this.systemChart.push({
          cpu: 0,
          mem: 0
        });
      }
    }, 1000 * 10);

    // state table
    setInterval(async () => {
      // Calculate the total number of instances and the number of running instances
      const remoteInfoList = new Array();
      for (const [uuid, service] of RemoteServiceSubsystem.services.entries()) {
        const startedAt = Date.now();
        try {
          remoteInfoList.push(await new RemoteRequest(service).request("info/overview"));
          this.pushLatency(uuid, Date.now() - startedAt);
        } catch (err) {
          // A failed round-trip is not a latency sample; skipping it keeps the
          // sparkline honest instead of drawing a dip to zero.
        }
      }
      let totalInstance = 0;
      let runningInstance = 0;
      for (const iterator of remoteInfoList) {
        if (iterator.instance) {
          totalInstance += iterator.instance.total;
          runningInstance += iterator.instance.running;
        }
      }
      this.statusChart.push({
        value: this.requestCount,
        totalInstance,
        runningInstance
      });
      this.requestCount = 0;
    }, 1000 * 10);
  }

  addRequestCount() {
    this.requestCount++;
  }

  getSystemChartArray() {
    return this.systemChart.getArray();
  }

  getStatusChartArray() {
    return this.statusChart.getArray();
  }

  private latencyQueue(uuid: string) {
    let queue = this.latencyMap.get(uuid);
    if (!queue) {
      queue = new LineQueue<number>(60, 0, false);
      this.latencyMap.set(uuid, queue);
    }
    return queue;
  }

  pushLatency(uuid: string, latencyMs: number) {
    const value = Number(latencyMs);
    this.latencyQueue(uuid).push(Number.isFinite(value) && value >= 0 ? Math.round(value) : 0);
  }

  // Most recent round-trip time in ms; 0 when never sampled.
  getLatency(uuid: string) {
    const array = this.latencyMap.get(uuid)?.getArray();
    return array && array.length > 0 ? array[array.length - 1] : 0;
  }

  getLatencyChartArray(uuid: string) {
    return this.latencyMap.get(uuid)?.getArray() ?? [];
  }

  // Drop a daemon's latency history when it is removed, so the map only ever
  // holds currently configured daemons.
  removeLatency(uuid: string) {
    this.latencyMap.delete(uuid);
  }

  // Trigger counting event
  emitCountEvent(eventName: string) {
    const v = this.countMap.get(eventName);
    if (v) {
      this.countMap.set(eventName, v + 1);
    } else {
      this.countMap.set(eventName, 1);
    }
  }

  // Trigger counting event
  eventCount(eventName: string) {
    return this.countMap.get(eventName);
  }

  // Trigger log event
  emitLogEvent(eventName: string, source: any) {
    const time = new Date().toLocaleString();
    logger.info(`The object [${source}] triggered the [${eventName}] event at ${time}`);
  }
}

export default new VisualDataSubsystem();
