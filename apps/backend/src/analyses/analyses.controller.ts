import { Controller, Get, UseGuards, InternalServerErrorException } from '@nestjs/common';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { SupabaseService } from '../supabase/supabase.service';

@Controller('analyses')
@UseGuards(SupabaseAuthGuard)
export class AnalysesController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get()
  async list(@CurrentUser() user: { id: string }) {
    const { data, error } = await this.supabase.admin
      .from('analyses')
      .select('id,status,risk_score,created_at,repository_id,pr_number')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) throw new InternalServerErrorException(error.message);
    return data ?? [];
  }
}
