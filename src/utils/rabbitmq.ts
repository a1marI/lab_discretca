// Утилиты для работы с RabbitMQ
import amqp from 'amqplib';
import { rabbitConfig } from '../config/rabbitmq';

let connection: amqp.ChannelModel | null = null;
let channel: amqp.Channel | null = null;

// Подключение к RabbitMQ
export async function connectToRabbitMQ(): Promise<amqp.Channel> {
  if (channel) {
    return channel;
  }

  try {
    console.log('Подключение к RabbitMQ...');
    connection = await amqp.connect(rabbitConfig.url);
    channel = await connection.createChannel();
    
    // Настройка обработки закрытия соединения
    connection.on('close', () => {
      console.log('Соединение с RabbitMQ закрыто');
      channel = null;
      connection = null;
    });
    
    connection.on('error', (err: Error) => {
      console.error('Ошибка соединения RabbitMQ:', err);
    });

    if (channel) {
      await setupQueuesAndExchanges(channel);
    }
    
    console.log('✓ Подключение к RabbitMQ установлено');
    return channel!;
  } catch (error) {
    console.error('Не удалось подключиться к RabbitMQ:', error);
    throw error;
  }
}

// Настройка очередей и обменников
async function setupQueuesAndExchanges(ch: amqp.Channel): Promise<void> {
  // Создаём direct exchange для маршрутизации
  await ch.assertExchange(rabbitConfig.exchanges.direct, 'direct', { durable: true });
  
  // Создаём topic exchange для гибкой маршрутизации
  await ch.assertExchange(rabbitConfig.exchanges.topic, 'topic', { durable: true });

  // Настраиваем Dead Letter Queue (DLQ)
  await ch.assertQueue(rabbitConfig.queues.deadLetter, {
    durable: true,
    arguments: {
      'x-message-ttl': 604800000 // 7 дней
    }
  });
  
  // Основная очередь запросов с DLQ
  await ch.assertQueue(rabbitConfig.queues.requests, {
    durable: true,
    arguments: {
      'x-dead-letter-exchange': '',
      'x-dead-letter-routing-key': rabbitConfig.queues.deadLetter
    }
  });

  // Очередь ответов
  await ch.assertQueue(rabbitConfig.queues.responses, {
    durable: true,
    arguments: {
      'x-message-ttl': rabbitConfig.message.ttl
    }
  });

  // Очередь для reply-to (динамические очереди клиентов)
  await ch.assertQueue(rabbitConfig.queues.replies, {
    durable: false, // Временная очередь
    autoDelete: true,
    arguments: {
      'x-message-ttl': rabbitConfig.message.responseTimeout
    }
  });

  // Привязываем очереди к exchange
  await ch.bindQueue(
    rabbitConfig.queues.requests,
    rabbitConfig.exchanges.direct,
    'api.request'
  );

  console.log('✓ Очереди и exchange настроены');
}

// Получение канала
export function getChannel(): amqp.Channel | null {
  return channel;
}

// Закрытие соединения
export async function closeRabbitMQ(): Promise<void> {
  try {
    if (channel) {
      await channel.close();
      channel = null;
    }
    if (connection) {
      await connection.close();
      connection = null;
    }
    console.log('Соединение с RabbitMQ закрыто');
  } catch (error: any) {
    console.error('Ошибка при закрытии RabbitMQ:', error);
    throw error;
  }
}

// Публикация сообщения в очередь
export async function publishMessage(
  queue: string,
  message: object,
  options?: {
    correlationId?: string;
    replyTo?: string;
    headers?: Record<string, any>;
    persistent?: boolean;
  }
): Promise<boolean> {
  const ch = await connectToRabbitMQ();
  
  const messageBuffer = Buffer.from(JSON.stringify(message));
  
  return ch.sendToQueue(queue, messageBuffer, {
    persistent: options?.persistent ?? true,
    correlationId: options?.correlationId,
    replyTo: options?.replyTo,
    headers: options?.headers,
    contentType: 'application/json'
  });
}

// Публикация в exchange
export async function publishToExchange(
  exchange: string,
  routingKey: string,
  message: object,
  options?: {
    correlationId?: string;
    replyTo?: string;
    headers?: Record<string, any>;
    persistent?: boolean;
  }
): Promise<boolean> {
  const ch = await connectToRabbitMQ();
  
  const messageBuffer = Buffer.from(JSON.stringify(message));
  
  return ch.publish(exchange, routingKey, messageBuffer, {
    persistent: options?.persistent ?? true,
    correlationId: options?.correlationId,
    replyTo: options?.replyTo,
    headers: options?.headers,
    contentType: 'application/json'
  });
}

// Обработка сообщения с подтверждением
export async function consumeMessages(
  queue: string,
  handler: (msg: amqp.ConsumeMessage | null) => Promise<void>,
  options?: {
    prefetch?: number;
    noAck?: boolean;
  }
): Promise<void> {
  const ch = await connectToRabbitMQ();
  
  if (options?.prefetch) {
    await ch.prefetch(options.prefetch);
  }
  
  await ch.consume(queue, async (msg) => {
    if (msg) {
      try {
        await handler(msg);
        if (!options?.noAck) {
          ch.ack(msg);
        }
      } catch (error) {
        // NACK с повторной отправкой в DLQ
        console.error('Ошибка при обработке сообщения:', error);
        if (!options?.noAck) {
          ch.nack(msg, false, false); // Отправляем в DLQ
        }
      }
    }
  });
  
  console.log(`Ожидание сообщений из очереди: ${queue}`);
}

// Создание временной очереди для ответа
export async function createReplyQueue(): Promise<{ queue: string; queueName: string }> {
  const ch = await connectToRabbitMQ();
  
  const queueName = `reply.${Date.now()}.${Math.random().toString(36).substr(2, 9)}`;
  
  await ch.assertQueue(queueName, {
    durable: false,
    autoDelete: true,
    exclusive: true,
    arguments: {
      'x-message-ttl': rabbitConfig.message.responseTimeout
    }
  });
  
  return { queue: queueName, queueName };
}

// Получение количества сообщений в очереди
export async function getQueueInfo(queue: string): Promise<{ messageCount: number; consumerCount: number }> {
  const ch = await connectToRabbitMQ();
  const queueInfo = await ch.checkQueue(queue);
  
  return {
    messageCount: queueInfo.messageCount,
    consumerCount: queueInfo.consumerCount
  };
}
