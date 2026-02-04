import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../../auth/auth.service';
import { DashboardService } from '../services/dashboard.service';

@Component({
  selector: 'app-hr-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './hr-dashboard.html',
  styleUrls: ['./hr-dashboard.css']
})
export class HrDashboardComponent implements OnInit {
  activeTab: string = 'analytics';
  todayDate: Date = new Date();
  registerForm: FormGroup;
  employees: any[] = [];
  managers: any[] = []; 
  globalActivity: any[] = [];
  allPending: any[] = []; 
  displayUsername: string = '';

  // Toast System
  toasts: any[] = [];

  // Rejection State
  showRejectInput: number | null = null;
  rejectionRemarks: string = '';

  // Approval Modal State
  showApproveModal: boolean = false;
  selectedRequest: any = null;

  policy: { [key: string]: any } = { 
    annual: 22, 
    sick: 10, 
    casual: 7, 
    flexi: 5 
  };

  analytics = { approvedMonth: 0, pendingGlobal: 0, totalEmployees: 0, onLeaveToday: 0 };

  constructor(
    private fb: FormBuilder, 
    private authService: AuthService,
    private dashboardService: DashboardService,
    private cdr: ChangeDetectorRef 
  ) {
    this.registerForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(3)]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      role: ['employee', Validators.required],
      managerId: [null] 
    });
  }

  ngOnInit(): void {
    this.refreshHRData();
    this.displayUsername = this.authService.getUsername();
  }

  showToast(message: string, type: string = 'success') {
    const id = Date.now();
    this.toasts.push({ id, message, type });
    setTimeout(() => {
      this.toasts = this.toasts.filter(t => t.id !== id);
      this.cdr.detectChanges();
    }, 4000);
  }

  refreshHRData() {
    this.dashboardService.getHRStats().subscribe({
      next: (stats) => {
        if (stats) this.analytics.pendingGlobal = stats.pendingGlobal || 0;
        this.cdr.detectChanges();
      }
    });

    this.dashboardService.getManagerPending().subscribe({
      next: (pending) => {
        this.allPending = pending; 
        this.analytics.pendingGlobal = this.allPending.length;
        this.cdr.detectChanges();
      }
    });

    this.dashboardService.getManagerHistory().subscribe({
      next: (data) => {
        this.globalActivity = data;
        const now = new Date();
        const todayStr = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        
        let outToday = 0;
        let approvedThisMonth = 0;

        data.forEach((l: any) => {
          if (l.status === 'approved') {
            const start = new Date(l.startDate).getTime();
            const end = new Date(l.endDate).getTime();
            if (todayStr >= start && todayStr <= end) outToday++;
            if (new Date(l.startDate).getMonth() === now.getMonth()) approvedThisMonth++;
          }
        });

        this.analytics.onLeaveToday = outToday;
        this.analytics.approvedMonth = approvedThisMonth;
        this.cdr.detectChanges();
      }
    });

    this.dashboardService.getAllUsers().subscribe({
      next: (users) => {
        this.employees = users.map(u => ({
          ...u,
          email: `${u.username.toLowerCase()}@company.com`
        }));
        this.managers = this.employees.filter(e => e.role === 'manager' || e.role === 'hr');
        this.analytics.totalEmployees = users.filter(u => u.role === 'employee').length;
        this.cdr.detectChanges();
      }
    });
  }

  // --- NEW: Approval Modal Logic ---
  openApproveModal(req: any) {
    this.selectedRequest = req;
    this.showApproveModal = true;
  }

  closeApproveModal() {
    this.showApproveModal = false;
    this.selectedRequest = null;
  }

  confirmApprove() {
    if (!this.selectedRequest) return;
    this.dashboardService.processLeave(this.selectedRequest.id, 'approved', 'Approved by HR').subscribe({
      next: () => {
        this.showToast('Leave request approved successfully.', 'success');
        this.closeApproveModal();
        this.refreshHRData();
      },
      error: (err) => this.showToast(err.error?.error || 'Action failed.', 'danger')
    });
  }

  // --- Rejection Logic ---
  openRejectModal(request: any) {
    this.showRejectInput = request.id;
    this.rejectionRemarks = '';
  }

  confirmReject(id: number) {
    if (!this.rejectionRemarks.trim()) {
      this.showToast('Please enter a rejection reason.', 'warning');
      return;
    }
    this.dashboardService.processLeave(id, 'rejected', this.rejectionRemarks).subscribe({
      next: () => {
        this.showToast('Leave request rejected.', 'danger');
        this.showRejectInput = null;
        this.refreshHRData();
      },
      error: (err) => this.showToast(err.error?.error || 'Rejection failed.', 'danger')
    });
  }

  // --- Existing Logic Kept ---
  onRegister() {
    if (this.registerForm.invalid) return;
    this.dashboardService.registerUser(this.registerForm.value).subscribe({
      next: (res) => {
        this.showToast(`Success: ${res.user.username} registered.`, 'success');
        this.registerForm.reset({ role: 'employee', managerId: null });
        this.refreshHRData();
      },
      error: (err) => this.showToast(err.error?.error || 'Registration failed', 'danger')
    });
  }

  updateMapping(emp: any) {
    this.dashboardService.updateUserHierarchy(emp.id, emp.managerId).subscribe({
      next: () => this.showToast(`Hierarchy updated for ${emp.username}`, 'success'),
      error: () => this.showToast('Update failed', 'danger')
    });
  }

  savePolicy() { 
    this.dashboardService.updateGlobalPolicy(this.policy).subscribe({
      next: () => this.showToast('Global Policy Updated!', 'success'),
      error: () => this.showToast('Failed to update policy', 'danger')
    });
  }

  logout() { this.authService.logout(); }
}