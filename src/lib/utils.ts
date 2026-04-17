export function getBadgeColor(tier: string): string {
  switch (tier) {
    case 'bronze': return '#CD7F32'
    case 'silver': return '#C0C0C0'
    case 'gold': return '#FFD700'
    case 'platinum': return '#E5E4E2'
    default: return '#94a3b8'
  }
}

export function getBadgeEmoji(tier: string): string {
  switch (tier) {
    case 'bronze': return '\u{1F949}'
    case 'silver': return '\u{1F948}'
    case 'gold': return '\u{1F947}'
    case 'platinum': return '\u{1F48E}'
    default: return '\u{2B50}'
  }
}

export function getNextTier(tier: string): { name: string; pointsNeeded: number } | null {
  switch (tier) {
    case 'none': return { name: 'Bronze', pointsNeeded: 50 }
    case 'bronze': return { name: 'Silver', pointsNeeded: 200 }
    case 'silver': return { name: 'Gold', pointsNeeded: 500 }
    case 'gold': return { name: 'Platinum', pointsNeeded: 1000 }
    default: return null
  }
}

export function getCategoryIcon(icon: string): string {
  switch (icon) {
    case 'sparkles': return '\u{2728}'
    case 'wrench': return '\u{1F527}'
    case 'heart': return '\u{2764}\u{FE0F}'
    case 'book-open': return '\u{1F4D6}'
    case 'star': return '\u{2B50}'
    default: return '\u{1F4CB}'
  }
}

export function getRewardIcon(icon: string): string {
  switch (icon) {
    case 'utensils': return '\u{1F37D}\u{FE0F}'
    case 'sun': return '\u{2600}\u{FE0F}'
    case 'sparkles': return '\u{2728}'
    case 'credit-card': return '\u{1F4B3}'
    case 'car': return '\u{1F697}'
    case 'gift': return '\u{1F381}'
    default: return '\u{1F381}'
  }
}

export function timeAgo(date: string): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(date).toLocaleDateString()
}
