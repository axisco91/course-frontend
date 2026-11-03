import dayjs from 'dayjs'

export const calendarKinds = {
  start: { label: 'Inicio de formación / curso', color: '#2563eb', background: '#eff6ff', text: '#1e3a8a' },
  end: { label: 'Fin de formación / curso', color: '#c2410c', background: '#fff7ed', text: '#7c2d12' },
  contract_start: { label: 'Inicio de contrato', color: '#7c3aed', background: '#f5f3ff', text: '#4c1d95' },
  contract_end: { label: 'Fin de contrato', color: '#b91c1c', background: '#fef2f2', text: '#7f1d1d' },
  quarter: { label: 'Seguimiento 25 %', color: '#0f766e', background: '#f0fdfa', text: '#134e4a' },
  half: { label: 'Seguimiento 50 %', color: '#0f766e', background: '#f0fdfa', text: '#134e4a' },
  three_quarters: { label: 'Seguimiento 75 %', color: '#0f766e', background: '#f0fdfa', text: '#134e4a' },
  other: { label: 'Evento', color: '#475569', background: '#f8fafc', text: '#334155' }
}

export type CalendarKind = keyof typeof calendarKinds

const softenColor = (color: string, whiteRatio: number) => {
  const channels = color.slice(1).match(/.{2}/g) ?? []

  return `#${channels.map(channel => Math.round(parseInt(channel, 16) * (1 - whiteRatio) + 255 * whiteRatio)
    .toString(16).padStart(2, '0')).join('')}`
}

export const getCalendarPresentation = (event: any, today: string) => {
  const raw = event?.meta?.raw
  const tracing = event?.meta?.tracing
  const title = String(event?.title ?? '')
  let kind = String(raw?.event_kind ?? event?.meta?.dateKind ?? '')
  if (!kind) {
    const label = title.toLowerCase()
    kind = label.includes('inicio contrato') ? 'contract_start'
      : label.includes('fin contrato') ? 'contract_end'
      : label.includes('75%') ? 'three_quarters'
      : label.includes('50%') ? 'half'
      : label.includes('25%') ? 'quarter'
      : /\binicio\b/.test(label) ? 'start'
      : /\bfin\b/.test(label) ? 'end' : 'other'
  }
  if (event?.type === 'mainContract' && (kind === 'start' || kind === 'end')) kind = `contract_${kind}`
  const visual = calendarKinds[kind as CalendarKind] ?? calendarKinds.other
  const student = raw?.student ?? raw?.training_contract?.student
  const name = (tracing ? `${tracing.student_name ?? ''} ${tracing.student_surname ?? ''}`
    : student ? `${student.name ?? ''} ${student.surname ?? ''}`
    : `${raw?.student_name ?? ''} ${raw?.student_surname ?? ''}`).trim()
  const titleParts = title.split(/\s+-\s+/)
  const details = name || titleParts[0] || title
  const company = raw?.company_name ?? tracing?.company_name
  const hasRegisteredCourse = raw?.course_id != null || raw?.course?.id != null || raw?.courseId != null
  const hasKnownMessageState = event?.type === 'tracing' && typeof event?.meta?.messageSent === 'boolean'
  const emphasized = hasKnownMessageState ? event.meta.messageSent : event?.type !== 'tracing' && hasRegisteredCourse
  const statuses: Array<{ label: string; icon: string }> = []
  if (event?.type === 'tracing') {
    if (typeof event?.meta?.messageSent === 'boolean') {
      statuses.push(event.meta.messageSent
        ? { label: 'Mensaje enviado', icon: 'tabler:mail-check' }
        : { label: 'Mensaje pendiente', icon: 'tabler:mail' })
    }
  } else {
    if (hasRegisteredCourse) {
      statuses.push({ label: 'Con curso registrado', icon: 'tabler:book' })
    }
    const date = dayjs(event?.start)
    if (date.isValid() && date.format('YYYY-MM-DD') < today) {
      statuses.push({ label: 'Fecha pasada', icon: 'tabler:history' })
    }
  }

  return { ...visual, background: softenColor(visual.color, emphasized ? 0.8 : 0.96),
    details, company, statuses, label: kind === 'start'
    ? event?.type === 'tracing' ? 'Inicio de curso' : 'Inicio de formación'
    : kind === 'end' ? event?.type === 'tracing' ? 'Fin de curso' : 'Fin de formación' : visual.label }
}
