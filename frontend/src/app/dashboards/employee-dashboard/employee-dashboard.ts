import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors, FormsModule } from '@angular/forms';
import { AuthService } from '../../auth/auth.service';
import { DashboardService } from '../services/dashboard.service';

@Component({
  selector: 'app-employee-dashboard',
  standalone: true,
  imports: [CommonModule, HttpClientModule, ReactiveFormsModule, FormsModule],
  templateUrl: './employee-dashboard.html',
  styleUrls: ['./employee-dashboard.css']
})
export class EmployeeDashboardComponent implements OnInit {
  displayUsername: string = '';
  activeTab: string = 'balance';
  todayDate: Date = new Date();
  minDate: string = '';
  balance: any = { annual: 0, sick: 0, casual: 0 };
  leaves: any[] = [];
  isLoading = true;
  requestedDays = 0;
  leaveForm: FormGroup;
  isOverlapping = false;
  isPastDate = false;
  pendingCommittedDays = 0;

  // UI State
  showWithdrawModal = false;
  selectedLeaveId: number | null = null;
  
  // Strongly typed toast to prevent 'undefined' errors
  toast: { show: boolean, message: string, type: 'success' | 'error' } = {
    show: false,
    message: '',
    type: 'success'
  };

  publicHolidays = [
    { date: '2026-01-01', name: "New Year's Day" },
    { date: '2026-01-26', name: 'Republic Day' },
    { date: '2026-03-14', name: 'Holi' },
    { date: '2026-03-20', name: 'Eid al-Fitr' },
    { date: '2026-04-10', name: 'Good Friday' },
    { date: '2026-05-01', name: 'May Day' },
    { date: '2026-08-15', name: 'Independence Day' },
    { date: '2026-08-27', name: 'Raksha Bandhan' },
    { date: '2026-10-02', name: 'Gandhi Jayanti' },
    { date: '2026-10-21', name: 'Dussehra' },
    { date: '2026-11-08', name: 'Diwali' },
    { date: '2026-12-25', name: 'Christmas' }
  ];

  constructor(
    private authService: AuthService,
    private dashboardService: DashboardService,
    private cdr: ChangeDetectorRef,
    private fb: FormBuilder
  ) {
    this.minDate = this.todayDate.toISOString().split('T')[0];
    this.leaveForm = this.fb.group({
      type: ['annual', Validators.required],
      startDate: ['', Validators.required],
      endDate: ['', Validators.required],
      reason: ['', [Validators.required, Validators.minLength(5), this.noWhitespaceValidator]]
    });
    this.leaveForm.valueChanges.subscribe(() => this.calculateDays());
  }

  ngOnInit(): void {
    this.displayUsername = this.authService.getUsername();
    this.fetchDashboard();
  }

  // --- UI HELPER METHODS ---
  showNotification(msg: string, type: 'success' | 'error' = 'success') {
    this.toast = { show: true, message: msg, type };
    this.cdr.detectChanges();
    
    setTimeout(() => {
      this.toast.show = false;
      this.cdr.detectChanges();
    }, 4000);
  }

  onWithdraw(leaveId: number): void {
    this.selectedLeaveId = leaveId;
    this.showWithdrawModal = true;
  }

  confirmWithdraw(): void {
    if (this.selectedLeaveId) {
      this.dashboardService.withdrawLeave(this.selectedLeaveId).subscribe({
        next: (res: any) => {
          this.showNotification(res.message || 'Request withdrawn successfully');
          this.showWithdrawModal = false;
          this.selectedLeaveId = null;
          this.fetchDashboard(); 
        },
        error: (err) => {
          this.showNotification(err.error?.error || 'Failed to withdraw', 'error');
          this.showWithdrawModal = false;
        }
      });
    }
  }

  // --- LOGIC METHODS ---
  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    const isWhitespace = (control.value || '').trim().length < 5;
    return !isWhitespace ? null : { 'whitespace': true };
  }

  private normalizeDate(dateInput: any): number {
    const d = new Date(dateInput);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  hasOverlappingLeave(start: string, end: string): boolean {
    if (!start || !end || this.leaves.length === 0) return false;
    const newStart = this.normalizeDate(start);
    const newEnd = this.normalizeDate(end);
    return this.leaves.some(leave => {
      const status = leave.status?.toLowerCase();
      if (status === 'withdrawn' || status === 'rejected') return false;
      const existStart = this.normalizeDate(leave.startDate);
      const existEnd = this.normalizeDate(leave.endDate);
      return (newStart <= existEnd && newEnd >= existStart);
    });
  }

  getPendingCommittedDays(type: string): number {
    if (!this.leaves) return 0;
    return this.leaves
      .filter(leave => {
        const isSameType = leave.type.toLowerCase() === type.toLowerCase();
        const isPending = leave.status.toLowerCase() === 'pending';
        return isSameType && isPending;
      })
      .reduce((sum, leave) => sum + this.calculateBusinessDays(leave.startDate, leave.endDate), 0);
  }

  calculateBusinessDays(start: string, end: string): number {
    if (!start || !end) return 0;
    let startDate = new Date(start);
    let endDate = new Date(end);
    let count = 0;
    let current = new Date(startDate);
    while (current <= endDate) {
      const dayOfWeek = current.getDay();
      const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
      const isHoliday = this.publicHolidays.some(h => h.date === current.toISOString().split('T')[0]);
      if (!isWeekend && !isHoliday) count++;
      current.setDate(current.getDate() + 1);
    }
    return count;
  }

  calculateDays(): void {
    const { startDate, endDate, type } = this.leaveForm.value;
    if (startDate) {
      const selected = this.normalizeDate(startDate);
      const today = this.normalizeDate(new Date());
      this.isPastDate = selected < today;
    } else {
      this.isPastDate = false;
    }
    this.requestedDays = this.calculateBusinessDays(startDate, endDate);
    this.isOverlapping = this.hasOverlappingLeave(startDate, endDate);
    this.pendingCommittedDays = this.getPendingCommittedDays(type);
  }

  fetchDashboard(): void {
    this.isLoading = true;
    this.dashboardService.getEmployeeDashboard().subscribe({
      next: (res) => {
        if (res.balance) this.balance = res.balance;
        if (res.leaves) {
          this.leaves = res.leaves;
          this.calculateDays();
        }
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  onSubmitLeave(): void {
    const { startDate, endDate, type, reason } = this.leaveForm.value;
    if (this.leaveForm.invalid || this.requestedDays === 0) return;

    if (this.isPastDate) {
      this.showNotification('Error: You cannot apply for leave on past dates.', 'error');
      return;
    }

    if (this.hasOverlappingLeave(startDate, endDate)) {
      this.showNotification('Error: You already have a leave request for these dates.', 'error');
      return;
    }

    const totalBalance = this.balance[type] || 0;
    const alreadyPending = this.getPendingCommittedDays(type);
    const effectiveAvailableBalance = totalBalance - alreadyPending;

    if (this.requestedDays > effectiveAvailableBalance) {
      this.showNotification('Insufficient leave balance!', 'error');
      return;
    }

    const finalData = { ...this.leaveForm.value, reason: reason.trim() };
    this.dashboardService.applyLeave(finalData).subscribe({
      next: (res: any) => {
        this.showNotification(res.message || 'Leave applied successfully');
        this.leaveForm.reset({ type: 'annual' });
        this.requestedDays = 0;
        this.activeTab = 'history'; 
        this.fetchDashboard();
      },
      error: (err) => this.showNotification(err.error?.error || 'Failed to apply', 'error')
    });
  }

  logout(): void { this.authService.logout(); }
}