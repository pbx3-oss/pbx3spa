export function splitEmergencyNumbers(value) {
  return [
    ...new Set(
      String(value ?? '')
        .split(/[\s,]+/)
        .filter(Boolean)
    )
  ]
}

export function emergencyNumbersError(value) {
  const numbers = splitEmergencyNumbers(value)
  if (!numbers.length) return 'Enter at least one emergency number.'
  if (numbers.join(' ').length > 120) return 'Emergency numbers can use up to 120 characters.'
  if (numbers.some((n) => !/^[0-9]{2,6}$/.test(n)))
    return 'Emergency numbers must be 2 to 6 digits, separated by spaces.'
  return ''
}
