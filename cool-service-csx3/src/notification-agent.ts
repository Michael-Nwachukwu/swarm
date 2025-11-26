/**
 * Notification Agent - Multi-Channel Alert System
 * Sends real-time notifications via Telegram, Discord, Email
 * Handles alert prioritization and delivery confirmation
 */

import { DurableObject } from 'cloudflare:workers';
import type {
  LendingPosition,
  Chain,
  UserConfig,
} from '../shared/types';

interface NotificationEnv {
  NOTIFICATION: DurableObjectNamespace;
  SWARM_KV: KVNamespace;
  TELEGRAM_BOT_TOKEN?: string;
  DISCORD_WEBHOOK_URL?: string;
}

interface NotificationRequest {
  swarmId: string;
  type: 'risk-alert' | 'hedge-executed' | 'position-safe' | 'system-info' | 'error';
  urgency: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  data?: Record<string, any>;
  channels?: ('telegram' | 'discord' | 'email')[];
}

interface NotificationResult {
  success: boolean;
  channel: string;
  messageId?: string;
  error?: string;
  timestamp: number;
}

interface TelegramMessage {
  chat_id: string;
  text: string;
  parse_mode: 'Markdown' | 'HTML';
  disable_notification?: boolean;
}

/**
 * Notification Agent Durable Object
 * Handles multi-channel notifications with priority routing
 */
export class NotificationAgent extends DurableObject<NotificationEnv> {
  constructor(ctx: DurableObjectState, env: NotificationEnv) {
    super(ctx, env);
  }

  /**
   * Send notification to user
   */
  async sendNotification(request: NotificationRequest): Promise<NotificationResult[]> {
    console.log(`[Notification] Sending ${request.urgency} ${request.type}: ${request.title}`);

    // Get user config to determine notification preferences
    const userConfig = await this.getUserConfig(request.swarmId);

    if (!userConfig) {
      return [{
        success: false,
        channel: 'unknown',
        error: 'User config not found',
        timestamp: Date.now(),
      }];
    }

    // Determine which channels to use
    const channels = request.channels || userConfig.preferences.notificationChannels || ['telegram'];

    // Send to all configured channels in parallel
    const results = await Promise.all(
      channels.map(channel => this.sendToChannel(channel, request, userConfig))
    );

    // Log notification
    await this.logNotification(request, results);

    return results;
  }

  /**
   * Send to specific channel
   */
  private async sendToChannel(
    channel: 'telegram' | 'discord' | 'email',
    request: NotificationRequest,
    userConfig: UserConfig
  ): Promise<NotificationResult> {
    try {
      switch (channel) {
        case 'telegram':
          return await this.sendTelegram(request, userConfig);

        case 'discord':
          return await this.sendDiscord(request, userConfig);

        case 'email':
          return await this.sendEmail(request, userConfig);

        default:
          return {
            success: false,
            channel,
            error: `Unsupported channel: ${channel}`,
            timestamp: Date.now(),
          };
      }
    } catch (error) {
      console.error(`[Notification] Error sending to ${channel}:`, error);
      return {
        success: false,
        channel,
        error: (error as Error).message,
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Send Telegram notification
   */
  private async sendTelegram(
    request: NotificationRequest,
    userConfig: UserConfig
  ): Promise<NotificationResult> {
    if (!this.env.TELEGRAM_BOT_TOKEN) {
      console.warn('[Notification] Telegram bot token not configured, using simulation mode');

      // Simulation mode for demo
      return {
        success: true,
        channel: 'telegram',
        messageId: `sim-${Date.now()}`,
        timestamp: Date.now(),
      };
    }

    // Get user's Telegram chat ID from KV (user would set this during onboarding)
    const chatId = await this.env.SWARM_KV.get(`telegram:${userConfig.walletAddress}`);

    if (!chatId) {
      return {
        success: false,
        channel: 'telegram',
        error: 'Telegram chat ID not configured. User needs to start bot.',
        timestamp: Date.now(),
      };
    }

    // Format message with emojis based on urgency
    const emoji = this.getUrgencyEmoji(request.urgency);
    const formattedMessage = this.formatTelegramMessage(request, emoji);

    // Send via Telegram Bot API
    const telegramMessage: TelegramMessage = {
      chat_id: chatId,
      text: formattedMessage,
      parse_mode: 'Markdown',
      disable_notification: request.urgency === 'low',
    };

    const response = await fetch(
      `https://api.telegram.org/bot${this.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(telegramMessage),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Telegram API error: ${error}`);
    }

    const result = await response.json() as any;

    return {
      success: true,
      channel: 'telegram',
      messageId: result.result?.message_id?.toString(),
      timestamp: Date.now(),
    };
  }

  /**
   * Format Telegram message with Markdown
   */
  private formatTelegramMessage(request: NotificationRequest, emoji: string): string {
    let message = `${emoji} *${request.title}*\n\n`;
    message += `${request.message}\n`;

    // Add data details if present
    if (request.data) {
      message += '\n*Details:*\n';

      if (request.data.healthFactor) {
        message += `• Health Factor: \`${request.data.healthFactor.toFixed(2)}\`\n`;
      }
      if (request.data.liquidationProb) {
        message += `• Liquidation Risk: \`${(request.data.liquidationProb * 100).toFixed(1)}%\`\n`;
      }
      if (request.data.hedgeAmount) {
        message += `• Hedge Amount: \`$${request.data.hedgeAmount.toLocaleString()}\`\n`;
      }
      if (request.data.protocol) {
        message += `• Protocol: \`${request.data.protocol}\`\n`;
      }
      if (request.data.chain) {
        message += `• Chain: \`${request.data.chain}\`\n`;
      }
      if (request.data.txHash) {
        message += `• TX: \`${request.data.txHash.slice(0, 10)}...${request.data.txHash.slice(-8)}\`\n`;
      }
    }

    message += `\n_Sentinel Swarm • ${new Date().toLocaleTimeString()}_`;

    return message;
  }

  /**
   * Get emoji based on urgency
   */
  private getUrgencyEmoji(urgency: string): string {
    const emojis = {
      critical: '🚨',
      high: '⚠️',
      medium: '⚡',
      low: 'ℹ️',
    };
    return emojis[urgency as keyof typeof emojis] || 'ℹ️';
  }

  /**
   * Send Discord notification
   */
  private async sendDiscord(
    request: NotificationRequest,
    userConfig: UserConfig
  ): Promise<NotificationResult> {
    // For hackathon MVP: Simulation mode
    console.log('[Notification] Discord simulation mode');

    return {
      success: true,
      channel: 'discord',
      messageId: `discord-sim-${Date.now()}`,
      timestamp: Date.now(),
    };

    /* Production Discord implementation:
    const webhookUrl = this.env.DISCORD_WEBHOOK_URL ||
                       await this.env.SWARM_KV.get(`discord:${userConfig.walletAddress}`);

    if (!webhookUrl) {
      throw new Error('Discord webhook not configured');
    }

    const embed = {
      title: request.title,
      description: request.message,
      color: this.getUrgencyColor(request.urgency),
      timestamp: new Date().toISOString(),
      fields: request.data ? Object.entries(request.data).map(([key, value]) => ({
        name: key,
        value: String(value),
        inline: true,
      })) : [],
    };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed] }),
    });

    if (!response.ok) {
      throw new Error(`Discord webhook error: ${response.statusText}`);
    }

    return {
      success: true,
      channel: 'discord',
      messageId: 'discord-message',
      timestamp: Date.now(),
    };
    */
  }

  /**
   * Send Email notification
   */
  private async sendEmail(
    request: NotificationRequest,
    userConfig: UserConfig
  ): Promise<NotificationResult> {
    // For hackathon MVP: Simulation mode
    console.log('[Notification] Email simulation mode');

    return {
      success: true,
      channel: 'email',
      messageId: `email-sim-${Date.now()}`,
      timestamp: Date.now(),
    };

    /* Production Email implementation (using Cloudflare Email Workers):
    const emailAddress = await this.env.SWARM_KV.get(`email:${userConfig.walletAddress}`);

    if (!emailAddress) {
      throw new Error('Email address not configured');
    }

    const emailBody = {
      from: 'alerts@sentinelswarm.com',
      to: emailAddress,
      subject: `${this.getUrgencyEmoji(request.urgency)} ${request.title}`,
      html: this.formatEmailHTML(request),
    };

    // Would use Cloudflare Email Workers or SendGrid API here

    return {
      success: true,
      channel: 'email',
      messageId: 'email-message',
      timestamp: Date.now(),
    };
    */
  }

  /**
   * Get user config from KV
   */
  private async getUserConfig(swarmId: string): Promise<UserConfig | null> {
    const configStr = await this.env.SWARM_KV.get(`swarm:${swarmId}`);
    return configStr ? JSON.parse(configStr) as UserConfig : null;
  }

  /**
   * Log notification to KV
   */
  private async logNotification(
    request: NotificationRequest,
    results: NotificationResult[]
  ): Promise<void> {
    const logKey = `notification:${request.swarmId}:${Date.now()}`;
    await this.env.SWARM_KV.put(logKey, JSON.stringify({
      request,
      results,
      timestamp: Date.now(),
    }), {
      expirationTtl: 60 * 60 * 24 * 7, // 7 days
    });

    console.log(`[Notification] Logged: ${logKey}`);
  }

  /**
   * Get notification history for a swarm
   */
  async getNotificationHistory(swarmId: string, limit: number = 50): Promise<any[]> {
    const list = await this.env.SWARM_KV.list({
      prefix: `notification:${swarmId}:`,
      limit,
    });

    const notifications = await Promise.all(
      list.keys.map(async (key) => {
        const data = await this.env.SWARM_KV.get(key.name);
        return data ? JSON.parse(data) : null;
      })
    );

    return notifications.filter(n => n !== null).reverse(); // Most recent first
  }

  /**
   * Send batch notifications (for summary/digest)
   */
  async sendBatchNotifications(swarmId: string, notifications: NotificationRequest[]): Promise<void> {
    console.log(`[Notification] Sending batch of ${notifications.length} notifications`);

    // Group by urgency
    const criticalAlerts = notifications.filter(n => n.urgency === 'critical');
    const highAlerts = notifications.filter(n => n.urgency === 'high');
    const others = notifications.filter(n => n.urgency !== 'critical' && n.urgency !== 'high');

    // Send critical/high immediately
    for (const alert of [...criticalAlerts, ...highAlerts]) {
      await this.sendNotification(alert);
    }

    // Batch others into summary
    if (others.length > 0) {
      const summary: NotificationRequest = {
        swarmId,
        type: 'system-info',
        urgency: 'low',
        title: `Daily Summary (${others.length} updates)`,
        message: `You have ${others.length} low-priority updates from your Sentinel Swarm.`,
        data: {
          count: others.length,
        },
      };

      await this.sendNotification(summary);
    }
  }

  /**
   * HTTP fetch handler
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    switch (url.pathname) {
      case '/send': {
        // POST /send with body: NotificationRequest
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }

        try {
          const body = await request.json() as NotificationRequest;
          const results = await this.sendNotification(body);
          return Response.json({ results });
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      case '/history': {
        // GET /history?swarmId=...&limit=50
        const swarmId = url.searchParams.get('swarmId');
        const limit = parseInt(url.searchParams.get('limit') || '50');

        if (!swarmId) {
          return Response.json({ error: 'Missing swarmId parameter' }, { status: 400 });
        }

        try {
          const history = await this.getNotificationHistory(swarmId, limit);
          return Response.json({ notifications: history });
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      case '/batch': {
        // POST /batch with body: { swarmId, notifications[] }
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }

        try {
          const body = await request.json() as { swarmId: string; notifications: NotificationRequest[] };
          await this.sendBatchNotifications(body.swarmId, body.notifications);
          return Response.json({ success: true });
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      default:
        return new Response('Not Found', { status: 404 });
    }
  }
}
