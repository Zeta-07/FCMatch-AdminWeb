import type { AdminBadgeTone } from './admin-status-badge';

export const CASE_STATUS_LABELS: Record<string, string> = {
  received: 'Recibida',
  in_review: 'En revisión',
  closed: 'Cerrada',
};

export const CASE_STATUS_TONES: Record<string, AdminBadgeTone> = {
  received: 'warning',
  in_review: 'info',
  closed: 'success',
};

export const CASE_CATEGORY_LABELS: Record<string, string> = {
  harassment_discrimination_threats: 'Acoso, discriminación o amenazas',
  sexual_or_child_safety: 'Contenido sexual o riesgo para menores',
  impersonation_or_privacy: 'Suplantación o vulneración de privacidad',
  violence_or_offensive: 'Contenido violento u ofensivo',
  spam_or_other: 'Spam u otros motivos',
};

export const CASE_TARGET_LABELS: Record<string, string> = {
  user: 'Usuario',
  profile: 'Perfil',
  avatar: 'Avatar',
  tournament_name: 'Nombre de torneo',
  tournament_description: 'Descripción de torneo',
  match_evidence: 'Evidencia de partido',
};

export const CASE_OUTCOME_LABELS: Record<string, string> = {
  no_action: 'Sin intervención',
  insufficient_evidence: 'Evidencia insuficiente',
  measure_applied: 'Medida aplicada',
};

export const CASE_EVENT_LABELS: Record<string, string> = {
  created: 'Expediente registrado',
  review_started: 'Revisión iniciada',
  closed: 'Expediente cerrado',
  reopened: 'Expediente reabierto',
};

export const TOURNAMENT_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  open: 'Abierto',
  in_progress: 'En curso',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
};

export const TOURNAMENT_STATUS_TONES: Record<string, AdminBadgeTone> = {
  draft: 'locked',
  open: 'info',
  in_progress: 'success',
  finished: 'neutral',
  cancelled: 'danger',
};

export const TOURNAMENT_FORMAT_LABELS: Record<string, string> = {
  league: 'Liga',
  knockout: 'Eliminación directa',
  groups: 'Grupos + eliminación',
};

export const PARTICIPATION_STATUS_LABELS: Record<string, string> = {
  active: 'Activo',
  withdrawn: 'Retirado',
  expelled: 'Expulsado',
  disqualified: 'Descalificado',
  none: 'Solo organización',
  unknown: 'Sin historial',
};

export const MATCH_STATUS_LABELS: Record<string, string> = {
  blocked: 'Bloqueado',
  pending: 'Pendiente',
  reported: 'Reportado',
  confirmed: 'Confirmado',
  disputed: 'En disputa',
  cancelled: 'Cancelado',
  wo: 'W.O.',
};

export const MATCH_STATUS_TONES: Record<string, AdminBadgeTone> = {
  blocked: 'locked',
  pending: 'warning',
  reported: 'info',
  confirmed: 'success',
  disputed: 'danger',
  cancelled: 'danger',
  wo: 'warning',
};

export const AUDIT_OUTCOME_LABELS: Record<string, string> = {
  success: 'Correcto',
  failure: 'Fallido',
  denied: 'Denegado',
};

export const AUDIT_OUTCOME_TONES: Record<string, AdminBadgeTone> = {
  success: 'success',
  failure: 'warning',
  denied: 'danger',
};

export const ACTOR_TYPE_LABELS: Record<string, string> = {
  owner: 'Propietario',
  operator_cli: 'Consola local (CLI)',
  system: 'Sistema',
  user: 'Usuario',
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  safety_case_review_started: 'Revisión de expediente iniciada',
  safety_case_closed: 'Expediente cerrado',
  safety_case_reopened: 'Expediente reabierto',
  account_suspension_applied: 'Suspensión de cuenta aplicada',
  account_suspension_lifted: 'Suspensión de cuenta levantada',
  content_hidden: 'Contenido ocultado por moderación',
  content_restored: 'Contenido restaurado por moderación',
  admin_evidence_access_granted: 'Acceso a evidencia retenida concedido',
  admin_login_succeeded: 'Inicio de sesión administrativo',
  admin_login_failed: 'Intento de acceso fallido',
  admin_login_locked: 'Acceso bloqueado por intentos',
  admin_login_challenge_issued: 'Desafío de verificación emitido',
  admin_mfa_failed: 'Código de verificación incorrecto',
  admin_mfa_locked: 'Verificación MFA bloqueada',
  admin_recovery_code_used: 'Acceso con código de recuperación',
  admin_recovery_failed: 'Código de recuperación incorrecto',
  admin_recovery_locked: 'Recuperación MFA bloqueada',
  admin_session_replaced: 'Sesión anterior reemplazada',
  admin_session_replay_detected: 'Reuso de sesión detectado',
  admin_reauthenticated: 'Reautenticación confirmada',
  admin_reauth_failed: 'Reautenticación fallida',
  admin_reauth_locked: 'Reautenticación bloqueada',
  admin_password_changed: 'Contraseña actualizada',
  admin_password_change_failed: 'Cambio de contraseña fallido',
  admin_totp_rotation_started: 'Rotación TOTP iniciada',
  admin_totp_rotated: 'Clave TOTP actualizada',
  admin_totp_rotation_failed: 'Rotación TOTP fallida',
  admin_totp_rotation_expired: 'Rotación TOTP caducada',
  admin_totp_rotation_canceled: 'Rotación TOTP cancelada',
  admin_recovery_codes_regenerated: 'Códigos de recuperación regenerados',
  admin_logout: 'Cierre de sesión',
  admin_logout_all: 'Cierre global de sesión',
  admin_account_provisioned: 'Cuenta del propietario aprovisionada',
  admin_exceptional_recovery: 'Recuperación excepcional ejecutada',
  admin_auth_rate_limited: 'Límite de solicitudes alcanzado',
};

export const AUDIT_RESOURCE_LABELS: Record<string, string> = {
  safety_case: 'Expediente de denuncia',
  account_measure: 'Medida de cuenta',
  content_moderation: 'Moderación de contenido',
  retained_evidence: 'Evidencia retenida',
  admin_account: 'Cuenta administrativa',
  admin_session: 'Sesión administrativa',
  admin_auth_challenge: 'Desafío MFA',
  admin_totp_factor: 'Factor TOTP',
  admin_recovery_codes: 'Códigos de recuperación',
  admin_auth: 'Autenticación administrativa',
};

export const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  active: 'Activa',
  email_unverified: 'Correo pendiente',
  restricted: 'Restringida',
  full_block: 'Bloqueo total',
};

export const ACCOUNT_STATUS_TONES: Record<string, AdminBadgeTone> = {
  active: 'success',
  email_unverified: 'warning',
  restricted: 'warning',
  full_block: 'danger',
};

export const MEASURE_MODE_LABELS: Record<string, string> = {
  restricted: 'Acceso restringido',
  full_block: 'Bloqueo total',
};

export const MEASURE_STATUS_LABELS: Record<string, string> = {
  active: 'Vigente',
  lifted: 'Levantada',
  expired: 'Vencida',
  hidden: 'Oculto',
  restored: 'Restaurado',
};

export const MEASURE_STATUS_TONES: Record<string, AdminBadgeTone> = {
  active: 'danger',
  lifted: 'info',
  expired: 'neutral',
  hidden: 'warning',
  restored: 'success',
};

export const DURATION_PRESET_LABELS: Record<string, string> = {
  '24h': '24 horas',
  '3d': '3 días',
  '7d': '7 días',
  '14d': '14 días',
  '30d': '30 días',
  custom: 'Personalizada',
};

export const CONTENT_SCOPE_LABELS: Record<string, string> = {
  user_avatar: 'Avatar del perfil',
  user_league_name: 'Nombre de liga',
  tournament_name: 'Nombre del torneo',
  tournament_description: 'Descripción del torneo',
};

export const EVIDENCE_KIND_LABELS: Record<string, string> = {
  avatar: 'Avatar denunciado',
  match_evidence: 'Evidencia de partido denunciada',
};

export const EVIDENCE_STATE_LABELS: Record<string, string> = {
  pending: 'Conservación pendiente',
  available: 'Disponible',
  not_retained: 'No se pudo conservar',
  purge_pending: 'Eliminación pendiente',
  purged: 'Eliminada',
  unavailable: 'No disponible temporalmente',
};

export const EVIDENCE_STATE_TONES: Record<string, AdminBadgeTone> = {
  pending: 'warning',
  available: 'success',
  not_retained: 'locked',
  purge_pending: 'warning',
  purged: 'neutral',
  unavailable: 'danger',
};

export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  safety_report_received: 'Nueva denuncia recibida',
  admin_security_event: 'Evento de seguridad administrativa',
  system_job_failed: 'Incidencia en tarea programada',
};

export const SERVICE_STATUS_LABELS: Record<string, string> = {
  operational: 'Operativo',
  not_configured: 'No configurado',
  configured_unverified: 'No verificado',
  unavailable: 'No disponible',
};

export const SERVICE_STATUS_TONES: Record<string, AdminBadgeTone> = {
  operational: 'success',
  not_configured: 'locked',
  configured_unverified: 'warning',
  unavailable: 'danger',
};

export const JOB_LABELS: Record<string, string> = {
  groups_advancement: 'Transición automática de grupos',
  auto_confirm: 'Auto-confirmación de reportes (24 h)',
  evidence_cleanup: 'Limpieza de evidencias finalizadas',
};

export function matchStageLabel(
  phase: 'regular' | 'knockout' | null | undefined,
  roundNumber: number | null | undefined,
  groupNumber: number | null | undefined,
  tournamentFormat: string | null | undefined,
): string {
  if (phase === 'regular') {
    const parts: string[] = [];
    if (groupNumber) parts.push(`Grupo ${groupNumber}`);
    if (roundNumber) parts.push(`Jornada ${roundNumber}`);
    return parts.length > 0 ? parts.join(' · ') : 'Fase regular';
  }
  if (phase === 'knockout') {
    const prefix = tournamentFormat === 'knockout' ? 'Ronda' : 'Eliminatorias · Ronda';
    return roundNumber ? `${prefix} ${roundNumber}` : 'Eliminatorias';
  }
  return '—';
}

export function matchLegLabel(
  leg: number | null | undefined,
  phase: 'regular' | 'knockout' | null | undefined,
): string {
  if (!leg || leg < 1) return '—';
  if (phase === 'regular') return 'Partido único';
  if (leg === 1) return 'Ida';
  if (leg === 2) return 'Vuelta';
  return leg === 3 ? 'Desempate' : `Desempate ${leg - 2}`;
}

export function formatLocalDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
