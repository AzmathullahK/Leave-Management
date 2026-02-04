import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors, FormsModule } from '@angular/forms';
import { DashboardService } from '../services/dashboard.service';
import { AuthService } from '../../auth/auth.service';

@Component({
  selector: 'app-manager-dashboard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './manager-dashboard.html',
  styleUrls: ['./manager-dashboard.css']
})
export class ManagerDashboardComponent implements OnInit {
  activeTab: string = 'dashboard';
  todayDate: Date = new Date();
  minDate: string = ''; 
  pendingCount: number = 0;
  teamSize: number = 0;
  outTodayCount: number = 0;
  displayUsername: string = '';

  // Toast & Modal State
  toast = { show: false, message: '', type: 'success' };
  showWithdrawModal = false;
  showApproveModal = false; // New
  showRejectModal = false;  // New
  selectedLeaveId: number | null = null;
  selectedLeave: any = null; // New: Stores the full leave object for modal display
  rejectionReason: string = ''; // New: Bound to the rejection textarea

  balance: any = { annual: 0, sick: 0, casual: 0 }; 
  requestedDays: number = 0;

  pendingLeaves: any[] = [];
  teamHistory: any[] = [];
  personalHistory: any[] = []; 
  leaveForm: FormGroup;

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
    private dashboardService: DashboardService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef,
    private fb: FormBuilder
  ) {
    this.minDate = this.todayDate.toISOString().split('T')[0];

    this.leaveForm = this.fb.group({
      type: ['annual', Validators.required],
      startDate: ['', [Validators.required]],
      endDate: ['', [Validators.required]],
      reason: ['', [Validators.required, Validators.minLength(5), this.noWhitespaceValidator]]
    }, { 
      validators: [
        this.dateOrderValidator, 
        this.overlapValidator.bind(this),
        this.pastDateValidator.bind(this) 
      ] 
    });

    this.leaveForm.valueChanges.subscribe(val => {
      if (val.startDate && val.endDate && !this.leaveForm.errors?.['dateOrder']) {
        this.requestedDays = this.calculateBusinessDays(val.startDate, val.endDate);
      } else {
        this.requestedDays = 0;
      }
    });
  }

  // --- TOAST HELPER ---
  showToast(message: string, type: 'success' | 'error' = 'success') {
    this.toast = { show: true, message, type };
    this.cdr.detectChanges();
    setTimeout(() => {
      this.toast.show = false;
      this.cdr.detectChanges();
    }, 3000);
  }

  // --- VALIDATORS ---
  pastDateValidator(group: AbstractControl): ValidationErrors | null {
    const start = group.get('startDate')?.value;
    if (!start) return null;
    const selectedDate = new Date(start);
    selectedDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return selectedDate < today ? { 'pastDate': true } : null;
  }

  noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    const isWhitespace = (control.value || '').trim().length === 0;
    return !isWhitespace ? null : { 'whitespace': true };
  }

  dateOrderValidator(group: AbstractControl): ValidationErrors | null {
    const start = group.get('startDate')?.value;
    const end = group.get('endDate')?.value;
    return (start && end && new Date(start) > new Date(end)) ? { 'dateOrder': true } : null;
  }

  overlapValidator(group: AbstractControl): ValidationErrors | null {
    const start = group.get('startDate')?.value;
    const end = group.get('endDate')?.value;
    if (!start || !end || !this.personalHistory.length) return null;
    const newStart = new Date(start).getTime();
    const newEnd = new Date(end).getTime();
    const hasOverlap = this.personalHistory.some(leave => {
      if (leave.status === 'rejected' || leave.status === 'withdrawn') return false;
      const existStart = new Date(leave.startDate).getTime();
      const existEnd = new Date(leave.endDate).getTime();
      return (newStart <= existEnd && newEnd >= existStart);
    });
    return hasOverlap ? { 'overlap': true } : null;
  }

  ngOnInit(): void {
    this.displayUsername = this.authService.getUsername();
    this.loadManagerData();
    this.fetchPersonalBalance();
  }

  fetchPersonalBalance() {
    this.dashboardService.getDashboardData().subscribe({
      next: (data: any) => {
        if (data) {
          this.balance = data.leaveBalance || data.balance || { annual: 0, sick: 0, casual: 0 };
          this.cdr.detectChanges();
        }
      },
      error: (err) => console.error('Error fetching balance:', err)
    });
  }

  calculateBusinessDays(start: string, end: string): number {
    if (!start || !end) return 0;
    let startDate = new Date(start);
    let endDate = new Date(end);
    let count = 0;
    let current = new Date(startDate);
    while (current <= endDate) {
      const dayOfWeek = current.getDay();
      const dateString = current.toISOString().split('T')[0];
      if (dayOfWeek !== 0 && dayOfWeek !== 6 && !this.publicHolidays.some(h => h.date === dateString)) {
        count++;
      }
      current.setDate(current.getDate() + 1);
    }
    return count;
  }

  loadManagerData() {
    const currentUserId = Number(this.authService.getUserId());
    if (!currentUserId) return;

    this.dashboardService.getManagerPending().subscribe({
      next: (pending) => {
        this.pendingLeaves = pending.filter((l: any) =>
          l.User && Number(l.User.managerId) === currentUserId && Number(l.UserId) !== currentUserId
        );
        this.pendingCount = this.pendingLeaves.length;
        this.cdr.detectChanges();
      }
    });

    this.dashboardService.getManagerHistory().subscribe({
      next: (data) => {
        this.teamHistory = data.filter((l: any) =>
          l.User && Number(l.User.managerId) === currentUserId && Number(l.UserId) !== currentUserId
        );
        this.personalHistory = data.filter((l: any) => Number(l.UserId) === currentUserId);
        const uniqueEmployees = new Set(this.teamHistory.map((l: any) => l.User?.username));
        this.teamSize = uniqueEmployees.size;
        const now = new Date();
        const todayTimestamp = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        this.outTodayCount = this.teamHistory.filter((l: any) => {
          if (l.status !== 'approved') return false;
          const start = new Date(l.startDate).getTime();
          const end = new Date(l.endDate).getTime();
          return todayTimestamp >= start && todayTimestamp <= end;
        }).length;
        this.cdr.detectChanges();
      }
    });
  }

  onSubmitLeave(): void {
    if (this.leaveForm.invalid) return;
    const selectedType = this.leaveForm.value.type;
    if (this.requestedDays > (this.balance[selectedType] || 0)) {
      this.showToast(`Insufficient balance for ${selectedType} leave.`, 'error');
      return;
    }

    this.dashboardService.applyLeave(this.leaveForm.value).subscribe({
      next: () => {
        this.showToast('Personal leave request submitted successfully!');
        this.leaveForm.reset({ type: 'annual' });
        this.requestedDays = 0;
        this.activeTab = 'personalHistory'; 
        this.loadManagerData();
        this.fetchPersonalBalance();
      },
      error: (err) => this.showToast(err.error?.error || 'Failed to submit leave.', 'error')
    });
  }

  // --- IMPROVED APPROVAL LOGIC (WITH MODAL) ---
  openApproveModal(leave: any) {
    this.selectedLeave = leave;
    this.showApproveModal = true;
  }

  confirmApprove() {
    if (!this.selectedLeave) return;
    this.dashboardService.processLeave(this.selectedLeave.id, 'approved').subscribe({
      next: () => {
        this.showToast('Leave request approved successfully');
        this.showApproveModal = false;
        this.selectedLeave = null;
        this.loadManagerData();
      },
      error: (err) => {
        this.showToast(err.error?.error || 'Approval failed', 'error');
        this.showApproveModal = false;
      }
    });
  }

  // --- IMPROVED REJECTION LOGIC (WITH MODAL) ---
  openRejectModal(leave: any) {
    this.selectedLeave = leave;
    this.rejectionReason = ''; // Reset reason
    this.showRejectModal = true;
  }

  confirmReject() {
    if (!this.selectedLeave || !this.rejectionReason.trim()) {
      this.showToast("Rejection reason is required.", "error");
      return;
    }

    this.dashboardService.processLeave(this.selectedLeave.id, 'rejected', this.rejectionReason).subscribe({
      next: () => {
        this.showToast('Leave request rejected');
        this.showRejectModal = false;
        this.selectedLeave = null;
        this.loadManagerData();
      },
      error: (err) => {
        this.showToast(err.error?.error || 'Rejection failed', 'error');
        this.showRejectModal = false;
      }
    });
  }

  // --- WITHDRAW LOGIC ---
  onWithdraw(leaveId: number) {
    this.selectedLeaveId = leaveId;
    this.showWithdrawModal = true;
  }

  confirmWithdraw() {
    if (!this.selectedLeaveId) return;
    this.dashboardService.withdrawLeave(this.selectedLeaveId).subscribe({
      next: () => {
        this.showToast('Leave request withdrawn successfully');
        this.showWithdrawModal = false;
        this.loadManagerData();
        this.fetchPersonalBalance();
      },
      error: (err) => this.showToast(err.error?.error || 'Withdrawal failed', 'error')
    });
  }

  logout() { this.authService.logout(); }
}