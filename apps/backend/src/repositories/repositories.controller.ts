import { Body, Controller, Get, Post, UseGuards, ConflictException, InternalServerErrorException } from '@nestjs/common';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateRepositoryDto } from './create-repository.dto';

@Controller('repositories')
@UseGuards(SupabaseAuthGuard)
export class RepositoriesController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get()
  async list(@CurrentUser() user: { id: string }) {
    const { data, error } = await this.supabase.admin
      .from('repositories')
      .select('id,name,full_name,provider,default_branch,created_at')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw new InternalServerErrorException(error.message);
    return data ?? [];
  }

  @Post()
  async create(@CurrentUser() user: { id: string }, @Body() dto: CreateRepositoryDto) {
    const fullName = dto.full_name.trim();
    const { data: existing } = await this.supabase.admin
      .from('repositories').select('id').eq('owner_id', user.id).eq('full_name', fullName).maybeSingle();
    if (existing) throw new ConflictException('This repository is already in your workspace');
    const { data, error } = await this.supabase.admin.from('repositories').insert({
      owner_id: user.id,
      name: fullName.split('/').pop(),
      full_name: fullName,
      provider: dto.provider ?? 'github',
      default_branch: dto.default_branch ?? 'main'
    }).select('id,name,full_name,provider,default_branch,created_at').single();
    if (error) throw new InternalServerErrorException(error.message);
    return data;
  }
}
