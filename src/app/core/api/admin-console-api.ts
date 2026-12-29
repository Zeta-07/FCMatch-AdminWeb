import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from './api-base-url';
import { ADMIN_PROTECTED } from './admin-auth-api';
import type {
  AdminAccountMeasureItem,
  AdminEvidenceAccessResponse,
  AdminRetainedEvidencePage,
  AdminAccountMeasurePage,
  AdminApplySuspensionRequest,
  AdminAuditEventItem,
  AdminAuditPage,
  AdminCaseCloseRequest,
  AdminCaseMeasurePage,
  AdminCaseReopenRequest,
  AdminCaseStartReviewRequest,
  AdminContentModerationItem,
  AdminDashboardResponse,
  AdminHideContentRequest,
  AdminLiftSuspensionRequest,
  AdminMarkAllReadResponse,
  AdminMatchDetail,
  AdminMatchPage,
  AdminNotificationReadResponse,
  AdminNotificationsPage,
  AdminNotificationUnreadCountResponse,
  AdminRestoreContentRequest,
  AdminRestoreContentResponse,
  AdminSafetyCaseDetail,
  AdminSafetyCaseHistoryPage,
  AdminSafetyCasePage,
  AdminSystemStatusResponse,
  AdminTournamentDetail,
  AdminTournamentMemberPage,
  AdminTournamentPage,
  AdminUserDetail,
  AdminUserPage,
  AdminUserSuspensionImpactResponse,
  AdminUserTournamentPage,
} from './types.gen';

type QueryValue = string | number | boolean | null | undefined;

@Injectable({ providedIn: 'root' })
export class AdminConsoleApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private params(record?: Record<string, QueryValue>): HttpParams {
    let params = new HttpParams();
    if (!record) return params;
    for (const [key, value] of Object.entries(record)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }

  private options(query?: Record<string, QueryValue>, headers?: Record<string, string>) {
    return {
      context: new HttpContext().set(ADMIN_PROTECTED, true),
      withCredentials: true,
      timeout: 15_000,
      cache: 'no-store' as const,
      params: this.params(query),
      ...(headers ? { headers: new HttpHeaders(headers) } : {}),
    };
  }

  getDashboard(): Promise<AdminDashboardResponse> {
    return firstValueFrom(
      this.http.get<AdminDashboardResponse>(`${this.baseUrl}/admin/dashboard`, this.options()),
    );
  }

  getSystemStatus(): Promise<AdminSystemStatusResponse> {
    return firstValueFrom(
      this.http.get<AdminSystemStatusResponse>(`${this.baseUrl}/admin/system`, this.options()),
    );
  }

  listCases(query: Record<string, QueryValue>): Promise<AdminSafetyCasePage> {
    return firstValueFrom(
      this.http.get<AdminSafetyCasePage>(`${this.baseUrl}/admin/reports`, this.options(query)),
    );
  }

  getCase(id: string): Promise<AdminSafetyCaseDetail> {
    return firstValueFrom(
      this.http.get<AdminSafetyCaseDetail>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}`,
        this.options(),
      ),
    );
  }

  listCaseHistory(
    id: string,
    query?: Record<string, QueryValue>,
  ): Promise<AdminSafetyCaseHistoryPage> {
    return firstValueFrom(
      this.http.get<AdminSafetyCaseHistoryPage>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}/history`,
        this.options(query),
      ),
    );
  }

  startCaseReview(id: string, body: AdminCaseStartReviewRequest): Promise<AdminSafetyCaseDetail> {
    return firstValueFrom(
      this.http.post<AdminSafetyCaseDetail>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}/start-review`,
        body,
        this.options(undefined, { 'If-Match': `"${body.expectedVersion}"` }),
      ),
    );
  }

  closeCase(id: string, body: AdminCaseCloseRequest): Promise<AdminSafetyCaseDetail> {
    return firstValueFrom(
      this.http.post<AdminSafetyCaseDetail>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}/close`,
        body,
        this.options(undefined, { 'If-Match': `"${body.expectedVersion}"` }),
      ),
    );
  }

  reopenCase(id: string, body: AdminCaseReopenRequest): Promise<AdminSafetyCaseDetail> {
    return firstValueFrom(
      this.http.post<AdminSafetyCaseDetail>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}/reopen`,
        body,
        this.options(undefined, { 'If-Match': `"${body.expectedVersion}"` }),
      ),
    );
  }

  listUsers(query: Record<string, QueryValue>): Promise<AdminUserPage> {
    return firstValueFrom(
      this.http.get<AdminUserPage>(`${this.baseUrl}/admin/users`, this.options(query)),
    );
  }

  getUser(id: string): Promise<AdminUserDetail> {
    return firstValueFrom(
      this.http.get<AdminUserDetail>(
        `${this.baseUrl}/admin/users/${encodeURIComponent(id)}`,
        this.options(),
      ),
    );
  }

  listUserReports(id: string, query: Record<string, QueryValue>): Promise<AdminSafetyCasePage> {
    return firstValueFrom(
      this.http.get<AdminSafetyCasePage>(
        `${this.baseUrl}/admin/users/${encodeURIComponent(id)}/reports`,
        this.options(query),
      ),
    );
  }

  listUserTournaments(
    id: string,
    query: Record<string, QueryValue>,
  ): Promise<AdminUserTournamentPage> {
    return firstValueFrom(
      this.http.get<AdminUserTournamentPage>(
        `${this.baseUrl}/admin/users/${encodeURIComponent(id)}/tournaments`,
        this.options(query),
      ),
    );
  }

  listTournaments(query: Record<string, QueryValue>): Promise<AdminTournamentPage> {
    return firstValueFrom(
      this.http.get<AdminTournamentPage>(`${this.baseUrl}/admin/tournaments`, this.options(query)),
    );
  }

  getTournament(id: string): Promise<AdminTournamentDetail> {
    return firstValueFrom(
      this.http.get<AdminTournamentDetail>(
        `${this.baseUrl}/admin/tournaments/${encodeURIComponent(id)}`,
        this.options(),
      ),
    );
  }

  listTournamentMembers(
    id: string,
    query: Record<string, QueryValue>,
  ): Promise<AdminTournamentMemberPage> {
    return firstValueFrom(
      this.http.get<AdminTournamentMemberPage>(
        `${this.baseUrl}/admin/tournaments/${encodeURIComponent(id)}/members`,
        this.options(query),
      ),
    );
  }

  listTournamentMatches(id: string, query: Record<string, QueryValue>): Promise<AdminMatchPage> {
    return firstValueFrom(
      this.http.get<AdminMatchPage>(
        `${this.baseUrl}/admin/tournaments/${encodeURIComponent(id)}/matches`,
        this.options(query),
      ),
    );
  }

  listTournamentReports(
    id: string,
    query: Record<string, QueryValue>,
  ): Promise<AdminSafetyCasePage> {
    return firstValueFrom(
      this.http.get<AdminSafetyCasePage>(
        `${this.baseUrl}/admin/tournaments/${encodeURIComponent(id)}/reports`,
        this.options(query),
      ),
    );
  }

  listMatches(query: Record<string, QueryValue>): Promise<AdminMatchPage> {
    return firstValueFrom(
      this.http.get<AdminMatchPage>(`${this.baseUrl}/admin/matches`, this.options(query)),
    );
  }

  getMatch(id: string): Promise<AdminMatchDetail> {
    return firstValueFrom(
      this.http.get<AdminMatchDetail>(
        `${this.baseUrl}/admin/matches/${encodeURIComponent(id)}`,
        this.options(),
      ),
    );
  }

  listAudit(query: Record<string, QueryValue>): Promise<AdminAuditPage> {
    return firstValueFrom(
      this.http.get<AdminAuditPage>(`${this.baseUrl}/admin/audit`, this.options(query)),
    );
  }

  getAudit(id: string): Promise<AdminAuditEventItem> {
    return firstValueFrom(
      this.http.get<AdminAuditEventItem>(
        `${this.baseUrl}/admin/audit/${encodeURIComponent(id)}`,
        this.options(),
      ),
    );
  }

  listNotifications(query: Record<string, QueryValue>): Promise<AdminNotificationsPage> {
    return firstValueFrom(
      this.http.get<AdminNotificationsPage>(
        `${this.baseUrl}/admin/notifications`,
        this.options(query),
      ),
    );
  }

  getUnreadCount(): Promise<AdminNotificationUnreadCountResponse> {
    return firstValueFrom(
      this.http.get<AdminNotificationUnreadCountResponse>(
        `${this.baseUrl}/admin/notifications/unread-count`,
        this.options(),
      ),
    );
  }

  markNotificationRead(id: string): Promise<AdminNotificationReadResponse> {
    return firstValueFrom(
      this.http.patch<AdminNotificationReadResponse>(
        `${this.baseUrl}/admin/notifications/${encodeURIComponent(id)}/read`,
        {},
        this.options(),
      ),
    );
  }

  markAllNotificationsRead(upToSeq: number): Promise<AdminMarkAllReadResponse> {
    return firstValueFrom(
      this.http.post<AdminMarkAllReadResponse>(
        `${this.baseUrl}/admin/notifications/read-all`,
        { upToSeq },
        this.options(),
      ),
    );
  }

  listUserMeasures(
    id: string,
    query?: Record<string, QueryValue>,
  ): Promise<AdminAccountMeasurePage> {
    return firstValueFrom(
      this.http.get<AdminAccountMeasurePage>(
        `${this.baseUrl}/admin/users/${encodeURIComponent(id)}/measures`,
        this.options(query),
      ),
    );
  }

  getUserSuspensionImpact(id: string): Promise<AdminUserSuspensionImpactResponse> {
    return firstValueFrom(
      this.http.get<AdminUserSuspensionImpactResponse>(
        `${this.baseUrl}/admin/users/${encodeURIComponent(id)}/suspension-impact`,
        this.options(),
      ),
    );
  }

  applyUserSuspension(
    id: string,
    body: AdminApplySuspensionRequest,
    idempotencyKey: string,
  ): Promise<AdminAccountMeasureItem> {
    return firstValueFrom(
      this.http.post<AdminAccountMeasureItem>(
        `${this.baseUrl}/admin/users/${encodeURIComponent(id)}/suspensions`,
        body,
        this.options(undefined, { 'Idempotency-Key': idempotencyKey }),
      ),
    );
  }

  liftUserSuspension(
    id: string,
    measureId: string,
    body: AdminLiftSuspensionRequest,
    idempotencyKey: string,
  ): Promise<AdminAccountMeasureItem> {
    return firstValueFrom(
      this.http.post<AdminAccountMeasureItem>(
        `${this.baseUrl}/admin/users/${encodeURIComponent(id)}/suspensions/${encodeURIComponent(measureId)}/lift`,
        body,
        this.options(undefined, { 'Idempotency-Key': idempotencyKey }),
      ),
    );
  }

  listCaseMeasures(id: string, query?: Record<string, QueryValue>): Promise<AdminCaseMeasurePage> {
    return firstValueFrom(
      this.http.get<AdminCaseMeasurePage>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}/measures`,
        this.options(query),
      ),
    );
  }

  listCaseEvidences(
    id: string,
    query?: Record<string, QueryValue>,
  ): Promise<AdminRetainedEvidencePage> {
    return firstValueFrom(
      this.http.get<AdminRetainedEvidencePage>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}/evidences`,
        this.options(query),
      ),
    );
  }

  grantEvidenceAccess(id: string, evidenceId: string): Promise<AdminEvidenceAccessResponse> {
    return firstValueFrom(
      this.http.post<AdminEvidenceAccessResponse>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}/evidences/${encodeURIComponent(evidenceId)}/access`,
        null,
        this.options(),
      ),
    );
  }

  hideCaseContent(
    id: string,
    body: AdminHideContentRequest,
    idempotencyKey: string,
  ): Promise<AdminContentModerationItem> {
    return firstValueFrom(
      this.http.post<AdminContentModerationItem>(
        `${this.baseUrl}/admin/reports/${encodeURIComponent(id)}/content-actions`,
        body,
        this.options(undefined, { 'Idempotency-Key': idempotencyKey }),
      ),
    );
  }

  restoreContentAction(
    measureId: string,
    body: AdminRestoreContentRequest,
    idempotencyKey: string,
  ): Promise<AdminRestoreContentResponse> {
    return firstValueFrom(
      this.http.post<AdminRestoreContentResponse>(
        `${this.baseUrl}/admin/content-actions/${encodeURIComponent(measureId)}/restore`,
        body,
        this.options(undefined, { 'Idempotency-Key': idempotencyKey }),
      ),
    );
  }
}
