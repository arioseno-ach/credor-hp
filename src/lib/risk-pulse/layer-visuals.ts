export type LayerIconTone = 'blue' | 'purple' | 'teal' | 'orange' | 'green'

export interface LayerVisual {
  icon: string
  tone: LayerIconTone
  subtitle: string
}

/** Distinct icon badge and subtitle per RiskPulse scoring layer (keys match layer IDs). */
export const layerVisuals: Record<string, LayerVisual> = {
  portfolio: {
    icon: '/icons/maps/factory.svg',
    tone: 'blue',
    subtitle: 'Payment & tax track record',
  },
  'value-chain': {
    icon: '/icons/business-payments/schema.svg',
    tone: 'purple',
    subtitle: 'Industry & market position',
  },
  'trade-network': {
    icon: '/icons/communications/hub.svg',
    tone: 'teal',
    subtitle: 'Customers & suppliers',
  },
  borrower: {
    icon: '/icons/business-payments/corporate-fare.svg',
    tone: 'orange',
    subtitle: 'Company profile',
  },
  transaction: {
    icon: '/icons/business-payments/receipt-long.svg',
    tone: 'green',
    subtitle: 'Sales & invoicing',
  },
}

/** Resolves a layer's visual metadata from either its ID (`value-chain`) or uppercase name (`VALUE CHAIN`). */
export function getLayerVisual(layerIdOrName: string): LayerVisual | undefined {
  const key = layerIdOrName.trim().toLowerCase().replace(/\s+/g, '-')
  return layerVisuals[key]
}
