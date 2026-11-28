/**
 * The GPS fix a traveller granted for this plan. Coordinates live in the planner
 * draft for this tab only, never in the saved profile preferences.
 */
export interface PlannerLocation {
  lat: number
  lng: number
  label: string
  district?: string
  accuracyMeters?: number
}
