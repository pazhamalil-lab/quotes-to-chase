import { describe, expect, it } from 'vitest'
import { formatMinor, parseAmountToMinor, pluralDays } from './money'
import { isOld, lastContactLabel, quoteAgeLabel } from './age'

describe('money in minor units', () => {
  it('formats a whole-dollar total without cents', () => {
    expect(formatMinor(5623000)).toBe('$56,230')
  })

  it('formats a total with cents when the cents are real', () => {
    expect(formatMinor(125050)).toBe('$1,250.50')
  })

  it('parses plain and formatted dollar amounts', () => {
    expect(parseAmountToMinor('4850')).toBe(485000)
    expect(parseAmountToMinor('$4,850')).toBe(485000)
    expect(parseAmountToMinor(' 1250.50 ')).toBe(125050)
  })

  it('refuses empty, zero, negative and over-precise amounts', () => {
    expect(parseAmountToMinor('')).toBeNull()
    expect(parseAmountToMinor('0')).toBeNull()
    expect(parseAmountToMinor('-40')).toBeNull()
    expect(parseAmountToMinor('12.345')).toBeNull()
    expect(parseAmountToMinor('four thousand')).toBeNull()
  })

  it('adds minor units without floating point drift', () => {
    const rows = [485000, 1240000, 798000, 325000, 215000, 1890000, 670000]
    const total = rows.reduce((sum, value) => sum + value, 0)
    expect(total).toBe(5623000)
    expect(formatMinor(total)).toBe('$56,230')
  })

  it('pluralises days', () => {
    expect(pluralDays(1)).toBe('1 day')
    expect(pluralDays(10)).toBe('10 days')
  })
})

describe('the ten-day band', () => {
  it('puts a quote exactly at ten days in the old band', () => {
    expect(isOld(10)).toBe(true)
    expect(isOld(11)).toBe(true)
    expect(isOld(9)).toBe(false)
  })

  it('writes the age and last contact honestly', () => {
    expect(quoteAgeLabel(0)).toBe('Sent today')
    expect(lastContactLabel(null)).toBe('No chase logged yet')
    expect(lastContactLabel(0)).toBe('Last chased today')
    expect(lastContactLabel(4)).toBe('Last chased 4d ago')
  })
})
