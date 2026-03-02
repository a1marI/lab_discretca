// Модуль логирования ошибок
import * as fs from 'fs';
import * as path from 'path';
import { ErrorLogEntry } from '../types-rabbitmq';

const LOG_DIR = path.join(process.cwd(), 'logs');
const ERROR_LOG_FILE = path.join(LOG_DIR, 'errors.log');

// Обеспечение существования директории для логов
function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

// Запись ошибки в лог
export function logError(entry: ErrorLogEntry): void {
  ensureLogDir();
  
  const logLine = JSON.stringify({
    timestamp: entry.timestamp,
    level: 'ERROR',
    requestId: entry.requestId,
    action: entry.action,
    error: entry.error,
    stack: entry.stack,
    retryCount: entry.retryCount
  }) + '\n';
  
  fs.appendFileSync(ERROR_LOG_FILE, logLine);
  
  // Также выводим в консоль
  console.error(`[ERROR] ${entry.timestamp} - ${entry.action}: ${entry.error}`);
}

// Запись информационного сообщения
export function logInfo(message: string, data?: any): void {
  ensureLogDir();
  
  const logLine = JSON.stringify({
    timestamp: new Date().toISOString(),
    level: 'INFO',
    message,
    data
  }) + '\n';
  
  const infoLogFile = path.join(LOG_DIR, 'info.log');
  fs.appendFileSync(infoLogFile, logLine);
  
  console.log(`[INFO] ${message}`, data || '');
}

// Запись предупреждения
export function logWarning(message: string, data?: any): void {
  ensureLogDir();
  
  const logLine = JSON.stringify({
    timestamp: new Date().toISOString(),
    level: 'WARN',
    message,
    data
  }) + '\n';
  
  const warnLogFile = path.join(LOG_DIR, 'warnings.log');
  fs.appendFileSync(warnLogFile, logLine);
  
  console.warn(`[WARN] ${message}`, data || '');
}

// Чтение последних N записей об ошибках
export function getRecentErrors(count: number = 50): ErrorLogEntry[] {
  if (!fs.existsSync(ERROR_LOG_FILE)) {
    return [];
  }
  
  const content = fs.readFileSync(ERROR_LOG_FILE, 'utf-8');
  const lines = content.trim().split('\n');
  
  return lines
    .slice(-count)
    .map(line => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((entry): entry is ErrorLogEntry => entry !== null);
}

// Очистка старых логов (старше 7 дней)
export function cleanupOldLogs(): void {
  const maxAge = 7 * 24 * 60 * 60 * 1000;
  const now = Date.now();
  
  const logFiles = [
    { path: ERROR_LOG_FILE, name: 'errors.log' },
    { path: path.join(LOG_DIR, 'info.log'), name: 'info.log' },
    { path: path.join(LOG_DIR, 'warnings.log'), name: 'warnings.log' }
  ];
  
  for (const file of logFiles) {
    if (fs.existsSync(file.path)) {
      const stats = fs.statSync(file.path);
      const age = now - stats.mtimeMs;
      
      if (age > maxAge) {
        fs.unlinkSync(file.path);
        console.log(`Удалён старый лог: ${file.name}`);
      }
    }
  }
}
