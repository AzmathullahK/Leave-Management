import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule
  ],
  templateUrl: './forgot-password.html',
  styleUrls: ['./forgot-password.css']
})
export class ForgotPasswordComponent {

  forgotPasswordForm: FormGroup;
  successMessage = '';
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private http: HttpClient
  ) {
    this.forgotPasswordForm = this.fb.group({
      usernameOrEmail: ['', Validators.required]
    });
  }

  onSubmit(): void {
    if (this.forgotPasswordForm.invalid) {
      this.forgotPasswordForm.markAllAsTouched();
      return;
    }

    const username = this.forgotPasswordForm.value.usernameOrEmail;

    this.http.post<any>(
      'http://localhost:3000/api/auth/forgot-password',
      { username }
    ).subscribe({
      next: (res) => {
        this.successMessage = res.message;
        this.errorMessage = '';
        console.log('Reset link generated');
      },
      error: (err) => {
        this.errorMessage = err.error?.error || 'Something went wrong';
        this.successMessage = '';
      }
    });
  }
}
