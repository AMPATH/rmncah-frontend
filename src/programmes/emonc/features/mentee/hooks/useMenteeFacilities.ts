import { useAuth } from '../../../../../app/auth/hooks/useAuth'

export interface MenteeFacility {
  id: string
  name: string
}

function useMenteePlaces() {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  return (user?.places ?? []).filter((place) =>
    place.roles.some((role) => role.module === 'EMONC' && role.code === 'MENTEE'),
  )
}

export function useMenteePlaceId(): string | null {
  return useMenteePlaces()[0]?.organizationAssignmentId ?? null
}

export function useMenteeFacilities(): MenteeFacility[] {
  const facilities = new Map<string, MenteeFacility>()

  for (const place of useMenteePlaces()) {
    if (place.level === 'FACILITY' && place.place) {
      facilities.set(place.place.id, { id: place.place.id, name: place.place.name })
    }
  }

  return [...facilities.values()]
}
