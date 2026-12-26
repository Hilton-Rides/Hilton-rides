/**
 * Monitoring Service
 *
 * Tracks API performance, error rates, and system health.
 * Requirements: 56.4, 56.5, 56.6
 */

import { ErrorLoggingService } from "./error-logging.service";

/**
 * Performance metric
 */
export interface PerformanceMetric {
  endpoint: string;
  method: string;
  duration: number;
  statusCode: number;
  timestamp: Date;
}

/**
 * Alert configuration
 */
export interface AlertConfig {
  errorThreshold: number; // Number of errors before alerting
  responseTimeThreshold: number; // Response time in ms before alerting
  timeWindow: number; // Time window in minutes
}

/**
 * Default alert configuration
 */
const DEFAULT_ALERT_CONFIG: AlertConfig = {
  errorThreshold: 10, // 10 errors in time window
  responseTimeThreshold: 5000, // 5 seconds
  timeWindow: 5, // 5 minutes
};

/**
 * In-memory metrics storage (in production, use Redis or similar)
 */
class MetricsStore {
  private metrics: PerformanceMetric[] = [];
  private errors: Array<{ timestamp: Date; error: Error }> = [];
  private readonly maxSize = 1000;

  addMetric(metric: PerformanceMetric): void {
    this.metrics.push(metric);
    if (this.metrics.length > this.maxSize) {
      this.metrics.shift();
    }
  }

  addError(error: Error): void {
    this.errors.push({ timestamp: new Date(), error });
    if (this.errors.length > this.maxSize) {
      this.errors.shift();
    }
  }

  getRecentMetrics(minutes: number): PerformanceMetric[] {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    return this.metrics.filter((m) => m.timestamp >= cutoff);
  }

  getRecentErrors(minutes: number): Array<{ timestamp: Date; error: Error }> {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    return this.errors.filter((e) => e.timestamp >= cutoff);
  }

  clear(): void {
    this.metrics = [];
    this.errors = [];
  }
}

const metricsStore = new MetricsStore();

/**
 * Monitoring Service
 */
export class MonitoringService {
  private static alertConfig: AlertConfig = DEFAULT_ALERT_CONFIG;

  /**
   * Configure alert thresholds
   */
  static configure(config: Partial<AlertConfig>): void {
    this.alertConfig = { ...this.alertConfig, ...config };
  }

  /**
   * Track API request performance
   */
  static async trackRequest(
    endpoint: string,
    method: string,
    fn: () => Promise<Response>,
  ): Promise<Response> {
    const startTime = Date.now();
    let statusCode = 500;

    try {
      const response = await fn();
      statusCode = response.status;
      return response;
    } catch (error) {
      metricsStore.addError(
        error instanceof Error ? error : new Error(String(error)),
      );
      throw error;
    } finally {
      const duration = Date.now() - startTime;

      const metric: PerformanceMetric = {
        endpoint,
        method,
        duration,
        statusCode,
        timestamp: new Date(),
      };

      metricsStore.addMetric(metric);

      // Log slow requests or errors
      await ErrorLoggingService.logApiPerformance(
        endpoint,
        method,
        duration,
        statusCode,
      );

      // Check for alert conditions
      await this.checkAlertConditions();
    }
  }

  /**
   * Track Server Action performance
   */
  static async trackServerAction<T>(
    actionName: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    const startTime = Date.now();

    try {
      const result = await fn();
      const duration = Date.now() - startTime;

      // Log slow actions
      if (duration > this.alertConfig.responseTimeThreshold) {
        await ErrorLoggingService.logError({
          level: "warn",
          message: `Slow Server Action: ${actionName}`,
          context: {
            actionName,
            duration,
          },
          timestamp: new Date(),
        });
      }

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;

      metricsStore.addError(
        error instanceof Error ? error : new Error(String(error)),
      );

      await ErrorLoggingService.logServerActionError(
        actionName,
        error instanceof Error ? error : new Error(String(error)),
        undefined,
        { duration },
      );

      // Check for alert conditions
      await this.checkAlertConditions();

      throw error;
    }
  }

  /**
   * Get performance statistics
   */
  static getPerformanceStats(minutes: number = 5): {
    totalRequests: number;
    averageResponseTime: number;
    errorRate: number;
    slowRequests: number;
  } {
    const metrics = metricsStore.getRecentMetrics(minutes);
    const errors = metricsStore.getRecentErrors(minutes);

    const totalRequests = metrics.length;
    const averageResponseTime =
      totalRequests > 0
        ? metrics.reduce((sum, m) => sum + m.duration, 0) / totalRequests
        : 0;

    const errorRate = totalRequests > 0 ? errors.length / totalRequests : 0;

    const slowRequests = metrics.filter(
      (m) => m.duration > this.alertConfig.responseTimeThreshold,
    ).length;

    return {
      totalRequests,
      averageResponseTime,
      errorRate,
      slowRequests,
    };
  }

  /**
   * Check if alert conditions are met
   */
  private static async checkAlertConditions(): Promise<void> {
    const stats = this.getPerformanceStats(this.alertConfig.timeWindow);
    const errors = metricsStore.getRecentErrors(this.alertConfig.timeWindow);

    // Check error threshold
    if (errors.length >= this.alertConfig.errorThreshold) {
      await this.sendAlert(
        "High Error Rate",
        `${errors.length} errors in the last ${this.alertConfig.timeWindow} minutes`,
        { errors: errors.length, threshold: this.alertConfig.errorThreshold },
      );
    }

    // Check response time threshold
    if (stats.slowRequests > 5) {
      await this.sendAlert(
        "Slow Response Times",
        `${stats.slowRequests} slow requests detected`,
        {
          slowRequests: stats.slowRequests,
          averageResponseTime: stats.averageResponseTime,
        },
      );
    }
  }

  /**
   * Send alert for critical conditions
   */
  private static async sendAlert(
    title: string,
    message: string,
    context?: Record<string, unknown>,
  ): Promise<void> {
    await ErrorLoggingService.logCritical(
      `ALERT: ${title} - ${message}`,
      new Error(message),
      context,
    );

    // In production, send alerts via:
    // - Email to admin team
    // - SMS for critical alerts
    // - Slack/Discord webhook
    // - PagerDuty or similar on-call service

    if (process.env.NODE_ENV === "production") {
      // Example: await sendEmailAlert(title, message, context);
      // Example: await sendSlackAlert(title, message, context);
    }
  }

  /**
   * Health check endpoint data
   */
  static getHealthStatus(): {
    status: "healthy" | "degraded" | "unhealthy";
    stats: ReturnType<typeof MonitoringService.getPerformanceStats>;
    timestamp: Date;
  } {
    const stats = this.getPerformanceStats(5);

    let status: "healthy" | "degraded" | "unhealthy" = "healthy";

    if (stats.errorRate > 0.1 || stats.averageResponseTime > 3000) {
      status = "degraded";
    }

    if (stats.errorRate > 0.3 || stats.averageResponseTime > 10000) {
      status = "unhealthy";
    }

    return {
      status,
      stats,
      timestamp: new Date(),
    };
  }

  /**
   * Clear metrics (useful for testing)
   */
  static clearMetrics(): void {
    metricsStore.clear();
  }
}
