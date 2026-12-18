export type FinancingStatusKey = 'in_progress' | 'rejected' | 'approved'

export interface StatusConfigEntry {
  label: string
  badgeClass: string
  iconClass: string
  iconPath: string
  defaultCta: string
}

export const statusConfig: Record<FinancingStatusKey, StatusConfigEntry> = {
  in_progress: {
    label: 'Under review',
    badgeClass: 'border-warning bg-warning-surface text-warning',
    iconClass: 'text-icon-warning',
    iconPath: '/icons/ui-actions/browse-gallery.svg',
    defaultCta: 'View status',
  },
  rejected: {
    label: 'Action needed',
    badgeClass: 'border-error bg-error-surface text-error',
    iconClass: 'text-icon-error',
    iconPath: '/icons/common-actions/error.svg',
    defaultCta: 'Re-upload documents',
  },
  approved: {
    label: 'Active',
    badgeClass: 'border-success bg-success-surface text-success',
    iconClass: 'text-icon-success',
    iconPath: '/icons/ui-actions/check-circle.svg',
    defaultCta: 'Continue',
  },
}
