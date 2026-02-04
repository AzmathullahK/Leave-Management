import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './reset-password.html',
  styleUrls: ['./reset-password.css']
})
export class ResetPasswordComponent implements OnInit {

  token!: string;
  form!: FormGroup;

  successMessage = '';
  errorMessage = '';

  constructor(
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit(): void {
    //  Get token from URL
    this.token = this.route.snapshot.queryParamMap.get('token') || '';

    if (!this.token) {
      this.errorMessage = 'Invalid or expired reset link';
      return;
    }

    //  Initialize form AFTER fb is available
    this.form = this.fb.group({
      newPassword: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(/(?=(.*[^A-Za-z0-9]){3,})/)
        ]
      ],
      confirmPassword: ['', Validators.required]
    });
  }

  submit(): void {
    if (this.form.invalid) return;

    const { newPassword, confirmPassword } = this.form.value;

    if (newPassword !== confirmPassword) {
      this.errorMessage = 'Passwords do not match';
      return;
    }

    this.http.post('http://localhost:3000/api/auth/reset-password', {
      token: this.token,
      newPassword: this.form.value['newPassword']
    }).subscribe({
      next: (res: any) => {
        this.successMessage = res.message || 'Password reset successful';
        this.errorMessage = '';
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 2000);
      },
      error: (err) => {
        this.errorMessage = err.error?.error || 'Reset failed';
        this.successMessage = '';
      }
    });
  }
}
