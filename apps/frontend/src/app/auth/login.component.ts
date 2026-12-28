import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { SupabaseService } from '../core/supabase.service';

@Component({
  standalone: true,
  selector: 'app-login',
  imports: [CommonModule, ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  template: `
  <main class="auth-shell">
    <section class="auth-brand">
      <div class="brand-mark"><mat-icon>bug_report</mat-icon></div>
      <div class="eyebrow">QUALITY ENGINEERING, REIMAGINED</div>
      <h1>Ship with<br><span>confidence.</span></h1>
      <p>Understand what changed. Know what to test. Release with confidence.</p>
      <div class="auth-foot">TESTPILOT AI · STAGE 1</div>
    </section>
    <mat-card class="auth-card">
      <div class="card-kicker">WELCOME TO TESTPILOT</div>
      <h2>{{ isSignup ? 'Create your account' : 'Welcome back' }}</h2>
      <p class="muted">Sign in to your workspace or create a free account.</p>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field appearance="outline" class="full">
          <mat-label>Email address</mat-label><input matInput type="email" formControlName="email" autocomplete="email">
          <mat-icon matSuffix>mail_outline</mat-icon>
          <mat-error>Enter a valid email address.</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Password</mat-label><input matInput type="password" formControlName="password" autocomplete="current-password">
          <mat-icon matSuffix>lock_outline</mat-icon>
          <mat-error>Password must contain at least 8 characters.</mat-error>
        </mat-form-field>
        <p class="error" *ngIf="error">{{ error }}</p>
        <p class="success" *ngIf="message">{{ message }}</p>
        <button mat-flat-button color="primary" class="full submit" [disabled]="form.invalid || loading">
          {{ loading ? 'Please wait…' : (isSignup ? 'Create account' : 'Sign in') }}
          <mat-icon>arrow_forward</mat-icon>
        </button>
      </form>
      <div class="switch">{{ isSignup ? 'Already have an account?' : 'New to TestPilot?' }}
        <button mat-button type="button" (click)="toggle()">{{ isSignup ? 'Sign in' : 'Create account' }}</button>
      </div>
      <div class="secure"><mat-icon>verified_user</mat-icon> Your code stays in your control.</div>
    </mat-card>
  </main>`,
  styles: [`
    .auth-shell{min-height:100vh;display:grid;grid-template-columns:1.05fr .95fr;background:#f6f8fc;padding:5vw;gap:5vw;align-items:center}
    .auth-brand{padding:4vw;color:#fff;background:radial-gradient(circle at 80% 15%,#334c8b,transparent 34%),linear-gradient(145deg,#111b35,#172b50);border-radius:28px;min-height:570px;display:flex;flex-direction:column;justify-content:center}
    .brand-mark{width:54px;height:54px;border-radius:16px;background:#7c8fff;display:grid;place-items:center;margin-bottom:55px}.brand-mark mat-icon{color:#fff}
    .eyebrow,.card-kicker{font-size:11px;font-weight:800;letter-spacing:2px;color:#a9b7ff}
    h1{font:800 clamp(42px,5vw,68px)/1.04 Manrope;margin:20px 0}h1 span{color:#91a4ff}
    .auth-brand p{color:#c3cce0;max-width:360px;line-height:1.7}.auth-foot{margin-top:65px;font-size:10px;letter-spacing:2px;color:#8293b8}
    .auth-card{padding:clamp(24px,4vw,52px);max-width:480px;width:100%;justify-self:center;border-radius:22px!important;box-shadow:0 18px 60px #24365b12!important}
    .card-kicker{color:#6578df}h2{font:800 29px Manrope;margin:16px 0 8px}.muted{color:#78839a;margin-bottom:30px}.full{width:100%}
    .submit{height:50px;border-radius:10px;margin-top:8px}.submit mat-icon{margin-left:12px}.switch{text-align:center;margin-top:24px;color:#6c778d}
    .secure{display:flex;align-items:center;justify-content:center;gap:7px;color:#8590a4;font-size:12px;margin-top:30px}.secure mat-icon{font-size:16px;width:16px;height:16px}
    .error{color:#c62828;font-size:13px}.success{color:#16845b;font-size:13px}
    @media(max-width:800px){.auth-shell{grid-template-columns:1fr;padding:18px;gap:18px}.auth-brand{min-height:240px;padding:28px}.brand-mark{margin-bottom:20px}.auth-foot{margin-top:20px}.auth-card{box-sizing:border-box}}
  `]
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(SupabaseService);
  private router = inject(Router);
  isSignup = false; loading = false; error = ''; message = '';
  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });
  toggle(): void { this.isSignup = !this.isSignup; this.error = ''; this.message = ''; }
  async submit(): Promise<void> {
    if (this.form.invalid) return;
    this.loading = true; this.error = ''; this.message = '';
    const { email, password } = this.form.getRawValue();
    try {
      if (this.isSignup) {
        await this.auth.signUp(email, password);
        this.message = 'Account created. Check your email if confirmation is enabled, then sign in.';
        this.isSignup = false;
      } else {
        await this.auth.signIn(email, password);
        await this.router.navigateByUrl('/');
      }
    } catch (e) { this.error = e instanceof Error ? e.message : 'Authentication failed.'; }
    finally { this.loading = false; }
  }
}
