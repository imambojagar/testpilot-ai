import { Global, Module } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';

function loadEnvFile(): void {
  const candidates = [path.resolve(process.cwd(), 'apps/backend/.env'), path.resolve(process.cwd(), '.env')];
  const envFile = candidates.find(file => fs.existsSync(file));
  if (!envFile) return;
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\\r?\\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index < 0) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = value;
  }
}
loadEnvFile();

@Global()
@Module({})
export class ConfigModule {}
