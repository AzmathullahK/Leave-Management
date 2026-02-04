import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private API = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}

  // --- EMPLOYEE / PERSONAL ---
  getEmployeeDashboard(): Observable<any> {
    return this.http.get<any>(`${this.API}/leaves/dashboard`);
  }

  // Use this for fetching personal balance even for Managers
  getDashboardData(): Observable<any> {
    return this.http.get<any>(`${this.API}/leaves/dashboard`); 
  }

  applyLeave(leaveData: any): Observable<any> {
    return this.http.post<any>(`${this.API}/leaves/apply`, leaveData);
  }

  /**
   * Withdraw Leave Request
   * Updates a pending leave status to 'withdrawn'
   */
  withdrawLeave(id: number): Observable<any> {
    // Using PATCH as it's a partial update to the status field
    return this.http.patch<any>(`${this.API}/leaves/withdraw/${id}`, {});
  }

  // --- MANAGER ---
  getManagerPending(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API}/leaves/pending`);
  }

  getManagerHistory(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API}/leaves/all`);
  }

  processLeave(id: number, status: string, remarks: string = '') {
    const payload = { 
      id: id,      
      status: status, 
      remarks: remarks 
    };
    return this.http.post(`${this.API}/leaves/action`, payload);
  }

  // --- HR SECTION ---
  getAllUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API}/auth/users`);
  }

  getHRStats(): Observable<any> {
    return this.http.get<any>(`${this.API}/leaves/hr-stats`);
  }

  registerUser(userData: any): Observable<any> {
    return this.http.post<any>(`${this.API}/auth/register`, userData);
  }

  updateUserHierarchy(userId: number, managerId: number | null): Observable<any> {
    return this.http.put<any>(`${this.API}/auth/users/${userId}/hierarchy`, { managerId });
  }

  updateGlobalPolicy(policyData: any): Observable<any> {
    return this.http.put<any>(`${this.API}/leaves/policy`, policyData);
  }
}

