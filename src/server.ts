// Сервер RabbitMQ API - обработка сообщений
import { v4 as uuidv4 } from 'uuid';
import { connectToRabbitMQ, consumeMessages, publishMessage, closeRabbitMQ } from './utils/rabbitmq';
import { handleRequest } from './handlers/api-handler';
import { rabbitConfig } from './config/rabbitmq';
import { ApiRequest, ApiResponse } from './types-rabbitmq';
import { logInfo, logError, logWarning } from './utils/logger';

let isShuttingDown = false;

// Обработка входящих сообщений
async function processMessage(msg: any): Promise<void> {
  if (!msg) return;
  
  try {
    const content = JSON.parse(msg.content.toString()) as ApiRequest;
    const { correlationId, properties } = msg.fields;
    
    logInfo('Получен запрос', { 
      action: content.action, 
      version: content.version,
      requestId: content.id,
      correlationId 
    });

    // Обрабатываем запрос
    const response = await handleRequest(content);
    
    // Отправляем ответ
    // Используем replyTo очередь если указано, иначе общую очередь ответов
    if (properties.replyTo) {
      await publishMessage(properties.replyTo, response, {
        correlationId: content.id
      });
    } else {
      // Публикуем в очередь ответов с correlationId
      await publishMessage(rabbitConfig.queues.responses, response, {
        correlationId: content.id
      });
    }
    
    logInfo('Ответ отправлен', { 
      requestId: content.id, 
      status: response.status 
    });
    
  } catch (error: any) {
    logError({
      timestamp: new Date().toISOString(),
      requestId: 'unknown',
      action: 'unknown',
      error: error.message,
      stack: error.stack
    });
    
    // Сообщение будет отправлено в DLQ при nack
    throw error;
  }
}

// Основная функция запуска сервера
async function startServer(): Promise<void> {
  console.log('===========================================');
  console.log('  Task Management API - RabbitMQ Server');
  console.log('===========================================\n');
  
  try {
    // Подключаемся к RabbitMQ
    await connectToRabbitMQ();
    
    logInfo('Сервер запущен', { 
      queues: [
        rabbitConfig.queues.requests,
        rabbitConfig.queues.responses,
        rabbitConfig.queues.deadLetter
      ]
    });
    
    // Начинаем обрабатывать сообщения из очереди запросов
    await consumeMessages(rabbitConfig.queues.requests, processMessage, {
      prefetch: 10 // Обрабатываем до 10 сообщений одновременно
    });
    
    console.log('\n✓ Сервер готов к обработке запросов');
    console.log(`  Очередь запросов: ${rabbitConfig.queues.requests}`);
    console.log(`  Очередь ответов: ${rabbitConfig.queues.responses}`);
    console.log(`  DLQ: ${rabbitConfig.queues.deadLetter}\n`);
    
  } catch (error: any) {
    logError({
      timestamp: new Date().toISOString(),
      requestId: 'startup',
      action: 'start',
      error: error.message,
      stack: error.stack
    });
    process.exit(1);
  }
}

// Обработка сигналов завершения
process.on('SIGINT', async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  
  console.log('\n\nПолучен сигнал SIGINT, завершение работы...');
  
  try {
    await closeRabbitMQ();
    logInfo('Сервер остановлен');
  } catch (error: any) {
    logError({
      timestamp: new Date().toISOString(),
      requestId: 'shutdown',
      action: 'shutdown',
      error: error.message
    });
  }
  
  process.exit(0);
});

process.on('SIGTERM', async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  
  console.log('\n\nПолучен сигнал SIGTERM, завершение работы...');
  
  try {
    await closeRabbitMQ();
    logInfo('Сервер остановлен');
  } catch (error: any) {
    logError({
      timestamp: new Date().toISOString(),
      requestId: 'shutdown',
      action: 'shutdown',
      error: error.message
    });
  }
  
  process.exit(0);
});

// Запуск сервера
startServer();
