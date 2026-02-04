import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private apiUrl = 'http://localhost:3000/api/auth';

  constructor(private http: HttpClient, private router: Router) {}

  login(credentials: { username: string, password: string }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/login`, credentials).pipe(
      tap(res => {
        if (res.token) {
          this.setAuth(res.token, res.role, credentials.username);
        }
      })
    );
  }
  setAuth(token: string, role: string, username: string): void {
    localStorage.setItem('token', token);
    localStorage.setItem('role', role.toLowerCase());
    localStorage.setItem('username', username); 
  }

  getUsername(): string {
    return localStorage.getItem('username') || 'User';
  }
  getUserId(): number | null {
    const token = localStorage.getItem('token');
    if (!token) return null;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.id; 
    } catch (e) {
      return null;
    }
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  getRole(): string | null {
    return localStorage.getItem('role');
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  logout(): void {
    localStorage.clear();
    this.router.navigate(['/login']);
  }

  // Helper to redirect users based on their role
  redirectByRole(role: string): void {
    if (role === 'hr') this.router.navigate(['/hr-dashboard']);
    else if (role === 'manager') this.router.navigate(['/manager-dashboard']);
    else this.router.navigate(['/employee-dashboard']);
  }
}