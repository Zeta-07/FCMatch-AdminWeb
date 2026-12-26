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
  in_progress: 'warning',
  finished: 'success',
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
  reported: 'warning',
  confirmed: 'success',
  disputed: 'danger',
  cancelled: 'neutral',
  wo: 'neutral',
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
  system: 'Sistema',
  user: 'Usuario',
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

export function formatLocalDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
