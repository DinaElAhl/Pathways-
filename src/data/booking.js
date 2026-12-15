// Bookable sessions — rendered by src/pages/Book.jsx (/book).
//
// The booking account itself lives in src/config/booking.js. An event with a
// `calendly` key that resolves there is live and books through Calendly; every
// other event shows as "coming soon" with an email request as its placeholder
// link, so no button on the live site is dead. To make one live: create the
// event type in Calendly, add its slug to EVENT_TYPES, and set `calendly` here.
import { calendlyUrl } from '../config/booking.js'

export const BOOKING_EMAIL = 'roots@pathwayslearn.com'

export const bookingEvents = [
  {
    key: 'class',
    title: 'Arabic & Qur’an class — Levels C, B, A',
    audience: 'Learners',
    description: 'A live Arabic and Qur’an class taught through the Roots tracks: Level C, Level B and Level A. Pick your level and a time that suits you.',
    calendly: 'class_cba',
    // Shown while Calendly is switched off (see src/config/booking.js).
    requestLabel: 'Ask for a class time on WhatsApp',
    // WhatsApp, because mail to the pathwayslearn.com mailbox may not arrive
    // while that Google Workspace account is suspended (Dec 2026).
    requestWhatsapp: '201120051228',
    requestSubject: 'Arabic & Qur’an class: asking for a time',
    requestBody:
      'Hello,\n\nI would like to book a live Arabic and Qur’an class.\n\n' +
      'Name:\nWho the class is for (age if a child):\nLevel (C, B, A or not sure):\n' +
      'Time zone:\nDays and times that suit:\n\nThank you.',
  },
  {
    key: 'discovery',
    title: 'Free discovery call',
    minutes: 15,
    price: 0,
    audience: 'Anyone',
    description: 'A short first conversation: tell us what you are looking for and we will point you to the right place in Roots.',
  },
  {
    key: 'learning-support',
    title: 'Arabic & Qur’an learning consultation',
    minutes: 30,
    price: 35,
    audience: 'Parents, teachers & educators',
    description: 'Bring one learning or teaching challenge. We will help you choose a practical starting point and a manageable next step.',
  },
  {
    key: 'curriculum-audit',
    title: 'School curriculum review',
    minutes: 60,
    price: 150,
    audience: 'Schools',
    description: 'A focused review of one existing Arabic and Qur’an program. Agree the scope first; choose a review conversation or a written review. Full curriculum development and licensing are separate.',
  },
]

export function getBookingEvent(key) {
  const aliases = { 'parent-consult': 'learning-support', strategy: 'learning-support', partnership: 'discovery' }
  return bookingEvents.find((e) => e.key === (aliases[key] || key))
}

export function formatPrice(price) {
  if (price == null) return ''
  return price === 0 ? 'Free' : `$${price}`
}

// The Calendly URL for a live event, or null while it is coming soon.
export function liveUrl(event) {
  return event.calendly ? calendlyUrl(event.calendly) : null
}

export const isLive = (event) => !!liveUrl(event)

// Placeholder link for a coming-soon event: an email asking to be told when it opens.
export function requestHref(event) {
  if (event.requestWhatsapp && event.requestBody) {
    return `https://wa.me/${event.requestWhatsapp}?text=${encodeURIComponent(event.requestBody)}`
  }
  if (event.requestBody) {
    return `mailto:${BOOKING_EMAIL}?subject=${encodeURIComponent(event.requestSubject || event.title)}&body=${encodeURIComponent(event.requestBody)}`
  }
  const subject = `When it opens: ${event.title}`
  const body =
    `Hello,\n\nPlease let me know when the ${event.title.toLowerCase()} opens for booking.\n\n` +
    `Name:\nTime zone:\nWhat I would like to talk about:\n\nThank you.`
  return `mailto:${BOOKING_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
