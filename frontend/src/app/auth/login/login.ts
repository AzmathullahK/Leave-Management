import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule
  ],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  showPassword = false;
  errorMessage = '';
  loginForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService
  ) {
    this.loginForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(3)]],
      password: ['', [Validators.required]]
    });
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      // This highlights the fields when the user clicks login without entering data
      this.loginForm.markAllAsTouched();
      return;
    }

    this.errorMessage = ''; // Clear previous error messages

    this.authService.login(this.loginForm.value).subscribe({
      next: (res) => {
        this.authService.redirectByRole(res.role);
      },
      error: (err) => {
        this.errorMessage = err.error?.error || 'Invalid username or password';
      }
    });
  }
}