const emptyOffers = { total: 0, accepted: 0, declined: 0, expired: 0, pending: 0, withdrawn: 0, unavailable: 0 }

export const emptyWaitlistPerformance = {
  openings: { tracked: 0, booked: 0, completed: 0, upcoming: 0, cancelled: 0, noShow: 0, awaitingOutcome: 0 },
  reception: emptyOffers,
  automatic: emptyOffers,
}
